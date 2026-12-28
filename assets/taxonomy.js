(function () {
	const { normalizeText } = window.RaceTracksShared;
	const SVG_NS = "http://www.w3.org/2000/svg";

	const byId = new Map();
	const parentsOf = new Map();
	const childrenOf = new Map();
	const parentColorSlot = new Map();
	const trackCountByCat = new Map();
	const expandedKeys = new Set();

	let allCategories = [];
	let roots = [];
	let selectedId = null;
	let typeFilter = "ALL";
	let searchQuery = "";
	let tracksLoaded = false;

	function isFilteringActive() {
		return Boolean(searchQuery.trim()) || typeFilter !== "ALL";
	}

	function matchesFilter(cat) {
		if (typeFilter !== "ALL" && cat.type !== typeFilter) return false;
		const q = normalizeText(searchQuery.trim());
		if (!q) return true;
		return normalizeText(cat.name).includes(q) || String(cat.id) === q;
	}

	function subtreeMatches(id, seen = new Set()) {
		if (seen.has(id)) return false;
		const nextSeen = new Set(seen);
		nextSeen.add(id);
		if (matchesFilter(byId.get(id))) return true;
		return (childrenOf.get(id) || []).some((cid) => subtreeMatches(cid, nextSeen));
	}

	function expandMatchingPaths() {
		if (!isFilteringActive()) return;
		function walk(id, pathKey, seen) {
			if (seen.has(id)) return false;
			const nextSeen = new Set(seen);
			nextSeen.add(id);
			const direct = matchesFilter(byId.get(id));
			let childMatched = false;
			for (const cid of childrenOf.get(id) || []) {
				if (walk(cid, `${pathKey}/${cid}`, nextSeen)) {
					childMatched = true;
				}
			}
			if (childMatched) {
				expandedKeys.add(pathKey);
			}
			return direct || childMatched;
		}
		for (const r of roots) walk(r, String(r), new Set());
	}

	function findCanonicalPathTo(targetId) {
		const queue = roots.map((r) => [r]);
		const visited = new Set(roots);
		while (queue.length > 0) {
			const path = queue.shift();
			const last = path[path.length - 1];
			if (last === targetId) return path;
			for (const cid of childrenOf.get(last) || []) {
				if (!visited.has(cid)) {
					visited.add(cid);
					queue.push([...path, cid]);
				}
			}
		}
		return null;
	}

	function expandPathToCategory(targetId) {
		const path = findCanonicalPathTo(targetId);
		if (!path) return null;
		let key = "";
		for (let i = 0; i < path.length - 1; i++) {
			key = i === 0 ? String(path[i]) : `${key}/${path[i]}`;
			expandedKeys.add(key);
		}
		return path.join("/");
	}

	function focusTreeRowByPath(pathKey) {
		const container = document.getElementById("tree-container");
		const rows = container.querySelectorAll(".tree-row");
		for (const row of rows) {
			if (row.dataset.pathKey === pathKey) {
				row.focus();
				return;
			}
		}
	}

	function renderTree() {
		const container = document.getElementById("tree-container");
		container.textContent = "";
		const isFiltering = isFilteringActive();

		let matchCount = 0;
		for (const cat of allCategories) {
			if (matchesFilter(cat)) matchCount++;
		}
		document.getElementById("tree-match-count").textContent = isFiltering
			? `${matchCount} matching`
			: `${allCategories.length} total`;

		function buildNode(id, pathKey, seen) {
			if (seen.has(id)) return null;
			if (isFiltering && !subtreeMatches(id)) return null;
			const nextSeen = new Set(seen);
			nextSeen.add(id);

			const cat = byId.get(id);
			const kids = (childrenOf.get(id) || []).filter(
				(cid) => !isFiltering || subtreeMatches(cid, nextSeen)
			);
			const hasKids = kids.length > 0;
			const isExpanded = expandedKeys.has(pathKey);
			const isAncestorOnly = isFiltering && !matchesFilter(cat);

			const wrap = document.createElement("div");
			wrap.className = "tree-node";

			const row = document.createElement("div");
			row.className = "tree-row";
			if (selectedId === id) row.classList.add("selected");
			if (isAncestorOnly) row.classList.add("is-ancestor-only");
			row.setAttribute("role", "treeitem");
			row.setAttribute("tabindex", "0");
			row.setAttribute("aria-selected", selectedId === id ? "true" : "false");
			if (hasKids) {
				row.setAttribute("aria-expanded", isExpanded ? "true" : "false");
			}
			row.dataset.catId = String(id);
			row.dataset.pathKey = pathKey;

			row.addEventListener("click", () =>
				selectCategory(id, { scrollTree: false, expandPath: false })
			);
			row.addEventListener("keydown", (e) => {
				if (e.key === "Enter" || e.key === " ") {
					e.preventDefault();
					selectCategory(id, {
						scrollTree: false,
						expandPath: false,
						restoreFocusKey: pathKey,
					});
					return;
				}
				if (e.key === "ArrowRight") {
					e.preventDefault();
					if (hasKids && !isExpanded) {
						expandedKeys.add(pathKey);
						renderTree();
						focusTreeRowByPath(pathKey);
					} else if (hasKids && isExpanded) {
						focusTreeRowByPath(`${pathKey}/${kids[0]}`);
					}
					return;
				}
				if (e.key === "ArrowLeft") {
					e.preventDefault();
					if (hasKids && isExpanded) {
						expandedKeys.delete(pathKey);
						renderTree();
						focusTreeRowByPath(pathKey);
					} else if (pathKey.includes("/")) {
						const parentKey = pathKey.slice(0, pathKey.lastIndexOf("/"));
						focusTreeRowByPath(parentKey);
					}
					return;
				}
				if (e.key === "ArrowDown" || e.key === "ArrowUp") {
					e.preventDefault();
					const visibleRows = Array.from(container.querySelectorAll(".tree-row"));
					const idx = visibleRows.indexOf(row);
					if (idx < 0) return;
					const nextIdx = e.key === "ArrowDown" ? idx + 1 : idx - 1;
					if (nextIdx >= 0 && nextIdx < visibleRows.length) {
						visibleRows[nextIdx].focus();
					}
				}
			});

			const toggle = document.createElement("button");
			toggle.type = "button";
			toggle.tabIndex = -1;
			toggle.className = hasKids ? "tree-toggle" : "tree-toggle empty";
			toggle.textContent = isExpanded ? "▾" : "▸";
			toggle.setAttribute("aria-label", isExpanded ? "Collapse" : "Expand");
			if (hasKids) {
				toggle.addEventListener("click", (e) => {
					e.stopPropagation();
					if (expandedKeys.has(pathKey)) expandedKeys.delete(pathKey);
					else expandedKeys.add(pathKey);
					renderTree();
				});
			}

			const dot = document.createElement("span");
			dot.className = `type-dot ${cat.type}`;

			const label = document.createElement("span");
			label.className = "tree-label";
			label.textContent = cat.name;
			label.title = `${cat.name} (${cat.id})`;

			const idSpan = document.createElement("span");
			idSpan.className = "tree-id";
			idSpan.textContent = `#${cat.id}`;

			row.append(toggle, dot, label, idSpan);
			const totalKids = (childrenOf.get(id) || []).length;
			if (totalKids > 0) {
				const cnt = document.createElement("span");
				cnt.className = "tree-count";
				cnt.textContent = String(totalKids);
				row.appendChild(cnt);
			}
			wrap.appendChild(row);

			if (hasKids && isExpanded) {
				const childBox = document.createElement("div");
				childBox.className = "tree-children";
				for (const cid of kids) {
					const childEl = buildNode(cid, `${pathKey}/${cid}`, nextSeen);
					if (childEl) childBox.appendChild(childEl);
				}
				wrap.appendChild(childBox);
			}
			return wrap;
		}

		for (const r of roots) {
			const el = buildNode(r, String(r), new Set());
			if (el) container.appendChild(el);
		}
	}

	function wrapNodeLabel(name, id, maxChars = 22) {
		const full = `${name} (${id})`;
		if (full.length <= maxChars) return [full];
		const lines = [];
		let cur = "";
		for (const word of full.split(" ")) {
			if (!cur) cur = word;
			else if (cur.length + 1 + word.length <= maxChars) cur += ` ${word}`;
			else {
				lines.push(cur);
				cur = word;
			}
		}
		if (cur) lines.push(cur);
		return lines;
	}

	function measureNodeBox(cat, showChildSub) {
		const lines = wrapNodeLabel(cat.name, cat.id);
		const subCount = showChildSub ? (childrenOf.get(cat.id) || []).length : 0;
		let maxLen = Math.max(...lines.map((l) => l.length));
		if (subCount > 0) maxLen = Math.max(maxLen, `+${subCount} sub`.length);
		const w = Math.max(96, maxLen * 7.1 + 24 + (cat.type === "SERIES" ? 10 : 0));
		const h = Math.max(36, lines.length * 15.5 + (subCount > 0 ? 14 : 0) + 14);
		return { cat, lines, subCount, w, h };
	}

	function svgEl(tag, attrs = {}) {
		const el = document.createElementNS(SVG_NS, tag);
		for (const [k, v] of Object.entries(attrs)) {
			el.setAttribute(k, String(v));
		}
		return el;
	}

	function buildLocalGraphSvg(cat) {
		const parents = (parentsOf.get(cat.id) || []).map((id) => byId.get(id));
		const kids = (childrenOf.get(cat.id) || []).map((id) => byId.get(id));

		const padX = 24;
		const padY = 20;
		const gapX = 18;
		const trackSpacing = 12;
		const arrowLen = 7.5;
		const arrowHalfW = 3.8;

		const parentBoxes = parents.map((p) => measureNodeBox(p, false));
		const centerBox = measureNodeBox(cat, false);

		const kidRows = [];
		for (let i = 0; i < kids.length; i += 4) {
			kidRows.push(kids.slice(i, i + 4).map((k) => measureNodeBox(k, true)));
		}

		const rowWidth = (boxes) =>
			boxes.length ? boxes.reduce((acc, b) => acc + b.w, 0) + gapX * (boxes.length - 1) : 0;

		const pRowW = rowWidth(parentBoxes);
		const kMaxW = kidRows.reduce((m, r) => Math.max(m, rowWidth(r)), 0);
		const spineExtra = kidRows.length > 1 ? 26 : 0;
		const svgW = Math.ceil(Math.max(460, pRowW, centerBox.w, kMaxW) + padX * 2 + spineExtra);
		const midX = svgW / 2;

		let curY = padY;
		const pRowH = parentBoxes.length ? Math.max(...parentBoxes.map((b) => b.h)) : 0;
		const pCy = parentBoxes.length ? curY + pRowH / 2 : 0;
		if (parentBoxes.length) {
			curY += pRowH + 22 + Math.max(0, parentBoxes.length - 1) * trackSpacing + 26;
		}

		const centerCy = curY + centerBox.h / 2;
		curY += centerBox.h;

		const kidRowMeta = [];
		if (kidRows.length) {
			curY += 46;
			kidRows.forEach((row, rIdx) => {
				const rh = Math.max(...row.map((b) => b.h));
				kidRowMeta.push({ row, rh, rCy: curY + rh / 2, busY: curY - 22 });
				curY += rh + (rIdx < kidRows.length - 1 ? 42 : 0);
			});
		}

		const svgH = Math.ceil(curY + padY);
		const svg = svgEl("svg", { viewBox: `0 0 ${svgW} ${svgH}`, width: svgW, height: svgH });
		const edgesG = svgEl("g");
		const nodesG = svgEl("g");
		svg.append(edgesG, nodesG);

		const addPath = (slot, d) =>
			edgesG.appendChild(svgEl("path", { class: `edge-path ec-${slot}`, d }));
		const addDot = (slot, cx, cy) =>
			edgesG.appendChild(
				svgEl("circle", {
					class: `edge-arrow ea-${slot}`,
					cx: cx.toFixed(2),
					cy: cy.toFixed(2),
					r: "2.6",
				})
			);
		const addArrow = (slot, tipX, tipY) => {
			const baseY = tipY - arrowLen;
			edgesG.appendChild(
				svgEl("polygon", {
					class: `edge-arrow ea-${slot}`,
					points: `${tipX.toFixed(2)},${tipY.toFixed(2)} ${(tipX - arrowHalfW).toFixed(2)},${baseY.toFixed(2)} ${(tipX + arrowHalfW).toFixed(2)},${baseY.toFixed(2)}`,
				})
			);
		};

		function drawNode(box, cx, cy, isCenter) {
			const isSeries = box.cat.type === "SERIES";
			const g = svgEl("g", {
				class: `graph-node ${isSeries ? "node-series" : "node-class"}${isCenter ? " node-selected" : ""}`,
				tabindex: "0",
				role: "button",
				"aria-label": `${box.cat.name} (#${box.cat.id}, ${box.cat.type})`,
			});
			g.addEventListener("click", () => selectCategory(box.cat.id));
			g.addEventListener("keydown", (e) => {
				if (e.key === "Enter" || e.key === " ") {
					e.preventDefault();
					selectCategory(box.cat.id);
				}
			});

			const rx = (isSeries ? box.h / 2 : 6).toFixed(2);
			g.appendChild(
				svgEl("rect", {
					x: (cx - box.w / 2).toFixed(2),
					y: (cy - box.h / 2).toFixed(2),
					width: box.w.toFixed(2),
					height: box.h.toFixed(2),
					rx,
					ry: rx,
				})
			);

			const totalTextH = (box.lines.length - 1) * 15.5 + (box.subCount > 0 ? 14 : 0);
			const text = svgEl("text", {
				x: cx.toFixed(2),
				y: (cy - totalTextH / 2).toFixed(2),
				"text-anchor": "middle",
				"dominant-baseline": "central",
			});

			box.lines.forEach((line, idx) => {
				const ts = svgEl("tspan", { x: cx.toFixed(2), dy: idx === 0 ? "0" : "15.5" });
				ts.textContent = line;
				text.appendChild(ts);
			});
			if (box.subCount > 0) {
				const sub = svgEl("tspan", { class: "node-sub", x: cx.toFixed(2), dy: "14.0" });
				sub.textContent = `+${box.subCount} sub`;
				text.appendChild(sub);
			}

			g.appendChild(text);
			nodesG.appendChild(g);
		}

		if (parentBoxes.length) {
			let px = midX - pRowW / 2;
			const pPositions = parentBoxes.map((b) => {
				const cx = px + b.w / 2;
				px += b.w + gapX;
				return { box: b, cx };
			});

			const k = pPositions.length;
			const usable = k === 1 ? 0 : Math.min(centerBox.w - 22, (k - 1) * 12);
			const portStart = midX - usable / 2;
			const portStep = k > 1 ? usable / (k - 1) : 0;
			const centerTop = centerCy - centerBox.h / 2;
			const pBandTop = pCy + pRowH / 2 + 22;

			pPositions.forEach((p, idx) => {
				const slot = parentColorSlot.get(p.box.cat.id) ?? idx % 20;
				const portX = k === 1 ? midX : portStart + idx * portStep;
				const busY = pBandTop + idx * trackSpacing;
				const pBottom = pCy + p.box.h / 2;
				addPath(
					slot,
					`M ${p.cx.toFixed(2)} ${pBottom.toFixed(2)} L ${p.cx.toFixed(2)} ${busY.toFixed(2)} L ${portX.toFixed(2)} ${busY.toFixed(2)} L ${portX.toFixed(2)} ${(centerTop - arrowLen + 1.5).toFixed(2)}`
				);
				addArrow(slot, portX, centerTop);
				drawNode(p.box, p.cx, pCy, false);
			});
		}

		drawNode(centerBox, midX, centerCy, true);

		if (kidRowMeta.length) {
			const cSlot = parentColorSlot.get(cat.id) ?? 0;
			const centerBottom = centerCy + centerBox.h / 2;
			const firstBusY = kidRowMeta[0].busY;
			const spineX = padX + 6;

			addPath(
				cSlot,
				`M ${midX.toFixed(2)} ${centerBottom.toFixed(2)} L ${midX.toFixed(2)} ${firstBusY.toFixed(2)}`
			);

			if (kidRowMeta.length > 1) {
				const lastBusY = kidRowMeta[kidRowMeta.length - 1].busY;
				addPath(
					cSlot,
					`M ${spineX.toFixed(2)} ${firstBusY.toFixed(2)} L ${spineX.toFixed(2)} ${lastBusY.toFixed(2)}`
				);
			}

			kidRowMeta.forEach((meta, rIdx) => {
				const rw = rowWidth(meta.row);
				let kx = (kidRowMeta.length > 1 ? midX + spineExtra / 2 : midX) - rw / 2;
				const kPositions = meta.row.map((b) => {
					const cx = kx + b.w / 2;
					kx += b.w + gapX;
					return { box: b, cx };
				});

				const allXs = kPositions.map((p) => p.cx);
				if (rIdx === 0) allXs.push(midX);
				if (kidRowMeta.length > 1) allXs.push(spineX);

				const minX = Math.min(...allXs);
				const maxX = Math.max(...allXs);
				if (maxX - minX > 0.5) {
					addPath(
						cSlot,
						`M ${minX.toFixed(2)} ${meta.busY.toFixed(2)} L ${maxX.toFixed(2)} ${meta.busY.toFixed(2)}`
					);
					const uniqXs = [...new Set(allXs.map((v) => Math.round(v * 100) / 100))];
					for (const xPt of uniqXs) {
						if (xPt > minX + 0.5 && xPt < maxX - 0.5) addDot(cSlot, xPt, meta.busY);
					}
				}
				if (kidRowMeta.length > 1 && rIdx > 0 && rIdx < kidRowMeta.length - 1) {
					addDot(cSlot, spineX, meta.busY);
				}

				kPositions.forEach((k) => {
					const kTop = meta.rCy - k.box.h / 2;
					addPath(
						cSlot,
						`M ${k.cx.toFixed(2)} ${meta.busY.toFixed(2)} L ${k.cx.toFixed(2)} ${(kTop - arrowLen + 1.5).toFixed(2)}`
					);
					addArrow(cSlot, k.cx, kTop);
					drawNode(k.box, k.cx, meta.rCy, false);
				});
			});
		}

		return svg;
	}

	function makeChip(cat) {
		const btn = document.createElement("button");
		btn.type = "button";
		btn.className = `cat-chip ${cat.type}`;
		btn.textContent = `${cat.name} (${cat.id})`;
		btn.addEventListener("click", () => selectCategory(cat.id));
		return btn;
	}

	function renderRelationSection(title, items, emptyText) {
		const sec = document.createElement("div");
		sec.className = "rel-section";
		const heading = document.createElement("h3");
		heading.textContent = `${title} (${items.length})`;
		sec.appendChild(heading);

		if (!items.length) {
			const em = document.createElement("p");
			em.className = "muted-empty";
			em.textContent = emptyText;
			sec.appendChild(em);
			return sec;
		}

		const list = document.createElement("div");
		list.className = "chip-list";
		items.forEach((item) => list.appendChild(makeChip(item)));
		sec.appendChild(list);
		return sec;
	}

	function selectCategory(
		id,
		{ scrollTree = true, updateHash = true, expandPath = true, restoreFocusKey = null } = {}
	) {
		if (!byId.has(id)) return;
		selectedId = id;
		if (updateHash) {
			history.replaceState(null, "", `#id=${id}`);
		}
		const canonicalPathKey = expandPath ? expandPathToCategory(id) : null;
		renderTree();

		if (restoreFocusKey) {
			focusTreeRowByPath(restoreFocusKey);
		} else if (scrollTree) {
			const container = document.getElementById("tree-container");
			let targetRow = null;
			if (canonicalPathKey) {
				for (const row of container.querySelectorAll(".tree-row.selected")) {
					if (row.dataset.pathKey === canonicalPathKey) {
						targetRow = row;
						break;
					}
				}
			}
			if (!targetRow) {
				targetRow = container.querySelector(".tree-row.selected");
			}
			if (targetRow) {
				targetRow.scrollIntoView({ block: "nearest" });
			}
		}

		const cat = byId.get(id);
		document.getElementById("inspector-id").textContent = `ID #${cat.id}`;

		const body = document.getElementById("inspector-body");
		body.textContent = "";

		const titleRow = document.createElement("div");
		titleRow.className = "inspector-title-row";
		const h2 = document.createElement("h2");
		h2.textContent = cat.name;
		const tag = document.createElement("span");
		tag.className = `type-tag ${cat.type}`;
		tag.textContent = cat.type;
		titleRow.append(h2, tag);

		const parents = (parentsOf.get(id) || []).map((pid) => byId.get(pid));
		const kids = (childrenOf.get(id) || []).map((cid) => byId.get(cid));

		const metaParts = [
			`${parents.length} ${parents.length === 1 ? "parent" : "parents"}`,
			`${kids.length} ${kids.length === 1 ? "subcategory" : "subcategories"}`,
		];
		if (tracksLoaded) {
			const trackCount = trackCountByCat.get(id) ?? 0;
			metaParts.push(`${trackCount} ${trackCount === 1 ? "track" : "tracks"} in dataset`);
		}
		const meta = document.createElement("p");
		meta.className = "inspector-meta";
		meta.textContent = metaParts.join(" · ");

		const graphBox = document.createElement("div");
		graphBox.className = "graph-box";
		graphBox.appendChild(buildLocalGraphSvg(cat));

		body.append(
			titleRow,
			meta,
			graphBox,
			renderRelationSection("Direct Parents", parents, "Top-level root category"),
			renderRelationSection("Direct Subcategories", kids, "Leaf category (no subcategories)")
		);
	}

	function expandAll() {
		function walk(id, key, seen) {
			if (seen.has(id)) return;
			const next = new Set(seen);
			next.add(id);
			expandedKeys.add(key);
			for (const cid of childrenOf.get(id) || []) {
				walk(cid, `${key}/${cid}`, next);
			}
		}
		for (const r of roots) walk(r, String(r), new Set());
		renderTree();
	}

	function collapseAll() {
		expandedKeys.clear();
		renderTree();
	}

	async function init() {
		document.getElementById("search-input").addEventListener("input", (e) => {
			searchQuery = e.target.value;
			expandMatchingPaths();
			renderTree();
		});

		document.querySelectorAll("[data-type-filter]").forEach((btn) => {
			btn.addEventListener("click", () => {
				typeFilter = btn.dataset.typeFilter;
				document.querySelectorAll("[data-type-filter]").forEach((b) => {
					const isActive = b === btn;
					b.classList.toggle("active", isActive);
					b.setAttribute("aria-pressed", isActive ? "true" : "false");
				});
				expandMatchingPaths();
				renderTree();
			});
		});

		window.addEventListener("hashchange", () => {
			const match = window.location.hash.match(/id=(\d+)/);
			if (!match) return;
			const nextId = Number(match[1]);
			if (byId.has(nextId) && nextId !== selectedId) {
				selectCategory(nextId, { updateHash: false });
			}
		});

		document.getElementById("btn-expand-all").addEventListener("click", expandAll);
		document.getElementById("btn-collapse-all").addEventListener("click", collapseAll);

		try {
			const res = await fetch("./categories.json");
			if (!res.ok) throw new Error(`HTTP ${res.status}`);
			allCategories = (await res.json()).sort((a, b) => a.id - b.id);

			for (const c of allCategories) {
				byId.set(c.id, c);
				parentsOf.set(c.id, []);
				childrenOf.set(c.id, []);
			}

			let edgeCount = 0;
			for (const c of allCategories) {
				const seen = new Set();
				for (const pid of (c.parent_ids || []).slice().sort((a, b) => a - b)) {
					if (!byId.has(pid) || pid === c.id || seen.has(pid)) continue;
					seen.add(pid);
					parentsOf.get(c.id).push(pid);
					childrenOf.get(pid).push(c.id);
					edgeCount++;
				}
			}

			roots = allCategories.filter((c) => parentsOf.get(c.id).length === 0).map((c) => c.id);

			const parentsWithKids = allCategories
				.map((c) => c.id)
				.filter((id) => (childrenOf.get(id) || []).length > 0)
				.sort((a, b) => childrenOf.get(b).length - childrenOf.get(a).length || a - b);
			parentsWithKids.forEach((id, idx) => parentColorSlot.set(id, idx % 20));

			for (const r of roots) expandedKeys.add(String(r));

			const classCnt = allCategories.filter((c) => c.type === "CLASS").length;
			const seriesCnt = allCategories.filter((c) => c.type === "SERIES").length;
			document.getElementById("stats-bar").textContent =
				`${allCategories.length} categories (${classCnt} CLASS · ${seriesCnt} SERIES) · ${edgeCount} links`;

			fetch("./tracks.json")
				.then((r) => (r.ok ? r.json() : null))
				.then((tracks) => {
					if (!Array.isArray(tracks)) return;
					const collectIds = (catObj, set) => {
						if (!catObj || typeof catObj.id !== "number") return;
						set.add(catObj.id);
						if (Array.isArray(catObj.subcategories)) {
							catObj.subcategories.forEach((sub) => collectIds(sub, set));
						}
					};
					for (const track of tracks) {
						const seenTrackCats = new Set();
						(track.categories || []).forEach((c) => collectIds(c, seenTrackCats));
						seenTrackCats.forEach((cid) => {
							trackCountByCat.set(cid, (trackCountByCat.get(cid) || 0) + 1);
						});
					}
					tracksLoaded = true;
					if (selectedId !== null) {
						selectCategory(selectedId, {
							scrollTree: false,
							updateHash: false,
							expandPath: false,
						});
					}
				})
				.catch(() => {});

			const hashMatch = window.location.hash.match(/id=(\d+)/);
			const initialId =
				hashMatch && byId.has(Number(hashMatch[1]))
					? Number(hashMatch[1])
					: roots[0] ?? allCategories[0]?.id;
			if (initialId != null) selectCategory(initialId);
			else renderTree();
		} catch (err) {
			document.getElementById("stats-bar").textContent = "Failed to load categories.json";
			const treeEl = document.getElementById("tree-container");
			const msg = document.createElement("p");
			msg.className = "muted-empty";
			msg.style.padding = "1rem";
			msg.textContent = `Could not load categories.json (${err.message}).`;
			treeEl.replaceChildren(msg);
		}
	}

	document.addEventListener("DOMContentLoaded", init);
})();
