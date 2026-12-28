(function () {
	let allTracksData = [];
	const customSelects = [];
	let regionSelect = null;
	let countrySelect = null;
	let categorySelect = null;

	const regionDisplayNames =
		typeof Intl !== "undefined" &&
		typeof Intl.DisplayNames === "function"
			? new Intl.DisplayNames(["en"], { type: "region" })
			: null;

	const { normalizeText } = window.RaceTracksShared;

	function getCountryName(code) {
		if (!code) return "";
		if (regionDisplayNames) {
			try {
				return regionDisplayNames.of(code) || code;
			} catch {
				return code;
			}
		}
		return code;
	}

	function getFlagUrl(code) {
		return `https://flagsapi.com/${encodeURIComponent(code)}/flat/64.png`;
	}

	function createFlagImg(code) {
		const img = document.createElement("img");
		img.src = getFlagUrl(code);
		img.alt = "";
		img.width = 22;
		img.height = 22;
		img.loading = "lazy";
		img.decoding = "async";
		img.className = "flag-icon";
		img.addEventListener("error", () => {
			img.hidden = true;
		});
		return img;
	}

	function getAvailableRegions(tracks) {
		const regions = new Set();
		tracks.forEach((track) => {
			if (track.region) regions.add(track.region);
		});
		return Array.from(regions).sort((a, b) => a.localeCompare(b));
	}

	function getAvailableCountries(tracks, regionValue = "All") {
		const countries = new Set();
		tracks.forEach((track) => {
			if (!track.country) return;
			if (regionValue === "All" || track.region === regionValue) {
				countries.add(track.country);
			}
		});
		return Array.from(countries).sort((a, b) => a.localeCompare(b));
	}

	function hasCategory(category, targetName) {
		if (category.name === targetName) return true;
		if (
			category.subcategories &&
			category.subcategories.length > 0
		) {
			return category.subcategories.some((sub) =>
				hasCategory(sub, targetName),
			);
		}
		return false;
	}

	function filterTracks(tracks, criteria) {
		const normalizedSearch = normalizeText(criteria.search).trim();
		const hasMinLength =
			criteria.minLength !== "" &&
			Number.isFinite(Number(criteria.minLength));
		const hasMaxLength =
			criteria.maxLength !== "" &&
			Number.isFinite(Number(criteria.maxLength));
		const minLength = hasMinLength
			? Number(criteria.minLength)
			: -Infinity;
		const maxLength = hasMaxLength
			? Number(criteria.maxLength)
			: Infinity;

		const hasMinYear =
			criteria.minYear !== "" &&
			Number.isFinite(Number(criteria.minYear));
		const hasMaxYear =
			criteria.maxYear !== "" &&
			Number.isFinite(Number(criteria.maxYear));
		const filterMinYear = hasMinYear
			? parseInt(criteria.minYear, 10)
			: -Infinity;
		const filterMaxYear = hasMaxYear
			? parseInt(criteria.maxYear, 10)
			: Infinity;

		return tracks
			.map((track) => {
				const matchesRegion =
					criteria.region === "All" ||
					track.region === criteria.region;
				const matchesCountry =
					criteria.country === "All" ||
					track.country === criteria.country;

				let matchesCategory = criteria.category === "All";
				if (!matchesCategory && track.categories) {
					matchesCategory = track.categories.some(
						(category) =>
							hasCategory(category, criteria.category),
					);
				}

				if (
					!matchesRegion ||
					!matchesCountry ||
					!matchesCategory
				) {
					return { ...track, layouts: [] };
				}

				let trackSearchMatch = normalizedSearch === "";
				if (!trackSearchMatch) {
					const trackName = normalizeText(track.name);
					const countryCode = normalizeText(track.country);
					const countryName = normalizeText(
						getCountryName(track.country),
					);

					trackSearchMatch =
						trackName.includes(normalizedSearch) ||
						countryCode === normalizedSearch ||
						countryName.includes(normalizedSearch);

					if (!trackSearchMatch && track.similarNames) {
						trackSearchMatch = track.similarNames.some(
							(alias) =>
								normalizeText(alias).includes(
									normalizedSearch,
								),
						);
					}
				}

				const filteredLayouts = (track.layouts || []).filter(
					(layout) => {
						if (
							criteria.mainOnly &&
							!/\.1$/.test(String(layout.image_id))
						) {
							return false;
						}

						const layoutNameMatch =
							normalizedSearch !== "" &&
							normalizeText(layout.name).includes(
								normalizedSearch,
							);
						const matchesSearch =
							trackSearchMatch || layoutNameMatch;

						const length = parseFloat(layout.length);
						const matchesLength =
							!Number.isNaN(length) &&
							length >= minLength &&
							length <= maxLength;

						let matchesYear = true;
						if (hasMinYear || hasMaxYear) {
							if (layout.start_year) {
								const lStart = parseInt(
									layout.start_year,
									10,
								);
								const lEnd = layout.end_year
									? parseInt(layout.end_year, 10)
									: Infinity;
								matchesYear =
									lStart <= filterMaxYear &&
									lEnd >= filterMinYear;
							} else {
								matchesYear = false;
							}
						}

						return (
							matchesSearch &&
							matchesLength &&
							matchesYear
						);
					},
				);

				return { ...track, layouts: filteredLayouts };
			})
			.filter((track) => track.layouts.length > 0);
	}

	function createTrackCard(track, layout) {
		const card = document.createElement("article");
		card.className = "card";

		const figure = document.createElement("figure");
		figure.className = "card-image";

		const mapImg = document.createElement("img");
		mapImg.src = `./images/track_${encodeURIComponent(layout.image_id)}.svg`;
		mapImg.alt = `Map of ${track.name} - ${layout.name}`;
		mapImg.loading = "lazy";
		mapImg.decoding = "async";
		mapImg.addEventListener("error", () => {
			mapImg.hidden = true;
		});
		figure.appendChild(mapImg);

		const content = document.createElement("div");
		content.className = "card-content";

		const isFictional = track.isFictional === true;
		const badge = document.createElement("span");
		badge.className = isFictional
			? "badge fictional"
			: "badge real";
		badge.textContent = isFictional
			? `Fictional (${track.fictionalSource})`
			: "Real World Circuit";

		const title = document.createElement("h3");
		title.className = "card-title";
		title.textContent = track.name;

		const meta = document.createElement("dl");
		meta.className = "card-meta";

		let yearString = "";
		if (layout.start_year) {
			const endYear = layout.end_year
				? layout.end_year
				: "Present";
			yearString = ` (${layout.start_year} – ${endYear})`;
		}

		const layoutRow = document.createElement("div");
		layoutRow.className = "card-meta-row";
		const layoutDt = document.createElement("dt");
		layoutDt.textContent = "Layout:";
		const layoutDd = document.createElement("dd");
		layoutDd.textContent = `${layout.name}${yearString}`;
		layoutRow.append(layoutDt, layoutDd);

		const lengthKm = parseFloat(layout.length);
		const lengthKmText = Number.isFinite(lengthKm)
			? lengthKm.toFixed(3)
			: layout.length;
		const lengthMiles = Number.isFinite(lengthKm)
			? (lengthKm * 0.621371).toFixed(3)
			: "0.000";
		const lengthRow = document.createElement("div");
		lengthRow.className = "card-meta-row";
		const lengthDt = document.createElement("dt");
		lengthDt.textContent = "Length:";
		const lengthDd = document.createElement("dd");
		lengthDd.textContent = `${lengthKmText} km / ${lengthMiles} miles`;
		lengthRow.append(lengthDt, lengthDd);

		meta.append(layoutRow, lengthRow);

		const footer = document.createElement("footer");
		footer.className = "card-footer";

		const location = document.createElement("div");
		location.className = "card-location";

		const countrySpan = document.createElement("span");
		countrySpan.className = "card-country";
		const fullCountryName = getCountryName(track.country);
		countrySpan.title = fullCountryName;
		countrySpan.setAttribute(
			"aria-label",
			`${fullCountryName} (${track.country})`,
		);
		countrySpan.append(createFlagImg(track.country), track.country);
		location.appendChild(countrySpan);

		if (track.latitude && track.longitude) {
			const mapsLink = document.createElement("a");
			mapsLink.className = "maps-link";
			mapsLink.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(track.latitude)},${encodeURIComponent(track.longitude)}`;
			mapsLink.target = "_blank";
			mapsLink.rel = "noopener noreferrer";
			mapsLink.title = "View on Google Maps";
			mapsLink.textContent = "📍 Maps";
			location.appendChild(mapsLink);
		}

		const idSpan = document.createElement("span");
		idSpan.textContent = `ID: ${layout.image_id}`;

		footer.append(location, idSpan);
		content.append(badge, title, meta, footer);
		card.append(figure, content);

		return card;
	}

	function renderTracks(tracksToRender) {
		const grid = document.getElementById("track-grid");
		const fragment = document.createDocumentFragment();
		let layoutCount = 0;

		tracksToRender.forEach((track) => {
			if (!track.layouts || track.layouts.length === 0) return;

			track.layouts.forEach((layout) => {
				layoutCount++;
				fragment.appendChild(createTrackCard(track, layout));
			});
		});

		grid.replaceChildren();
		if (layoutCount === 0) {
			const emptyMessage = document.createElement("p");
			emptyMessage.className = "empty-state";
			emptyMessage.textContent =
				"No tracks found matching your filters.";
			grid.appendChild(emptyMessage);
		} else {
			grid.appendChild(fragment);
		}

		const counterElement = document.getElementById("track-counter");
		if (counterElement) {
			const trackCount = tracksToRender.length;
			const layoutLabel =
				layoutCount === 1 ? "Layout" : "Layouts";
			const trackLabel = trackCount === 1 ? "Track" : "Tracks";
			counterElement.textContent =
				layoutCount > 0
					? `${layoutCount} ${layoutLabel} (${trackCount} ${trackLabel})`
					: "0 Layouts";
		}
	}

	function closeAllSelects(except = null) {
		customSelects.forEach((select) => {
			if (select !== except && select.isOpen()) {
				select.close();
			}
		});
	}

	function createCustomSelect({
		idPrefix,
		containerId,
		inputId,
		triggerId,
		valueId,
		listboxId,
		defaultLabel,
		onChange,
	}) {
		const container = document.getElementById(containerId);
		const hiddenInput = document.getElementById(inputId);
		const trigger = document.getElementById(triggerId);
		const valueContainer = document.getElementById(valueId);
		const listbox = document.getElementById(listboxId);

		let items = [];
		let activeIndex = -1;
		let typeaheadBuffer = "";
		let typeaheadTimer = null;

		function getOptionElements() {
			return Array.from(
				listbox.querySelectorAll('[role="option"]'),
			);
		}

		function renderTriggerValue(code) {
			valueContainer.replaceChildren();
			const item = items.find((it) => it.value === code);

			if (!item || code === "All") {
				valueContainer.textContent = defaultLabel;
				valueContainer.removeAttribute("title");
				return;
			}

			if (item.title) {
				valueContainer.title = item.title;
			} else {
				valueContainer.removeAttribute("title");
			}

			if (typeof item.renderTrigger === "function") {
				item.renderTrigger(valueContainer);
			} else {
				valueContainer.textContent = item.label;
			}
		}

		function setActiveOption(index) {
			const options = getOptionElements();
			options.forEach((opt) => opt.classList.remove("is-active"));

			if (index < 0 || index >= options.length) {
				activeIndex = -1;
				trigger.removeAttribute("aria-activedescendant");
				return;
			}

			activeIndex = index;
			const activeOption = options[index];
			activeOption.classList.add("is-active");
			trigger.setAttribute(
				"aria-activedescendant",
				activeOption.id,
			);
			activeOption.scrollIntoView({ block: "nearest" });
		}

		function isOpen() {
			return !listbox.hidden;
		}

		function open() {
			closeAllSelects(controller);
			listbox.hidden = false;
			trigger.setAttribute("aria-expanded", "true");

			const options = getOptionElements();
			const selectedIdx = options.findIndex(
				(opt) => opt.getAttribute("aria-selected") === "true",
			);
			setActiveOption(selectedIdx >= 0 ? selectedIdx : 0);
		}

		function close({ restoreFocus = false } = {}) {
			listbox.hidden = true;
			trigger.setAttribute("aria-expanded", "false");
			setActiveOption(-1);
			clearTimeout(typeaheadTimer);
			typeaheadBuffer = "";

			if (restoreFocus) {
				trigger.focus();
			}
		}

		function setValue(value, { triggerChange = true, selectedIdx = -1 } = {}) {
			hiddenInput.value = value;
			renderTriggerValue(value);

			const options = getOptionElements();
			let targetIndex =
				selectedIdx >= 0 &&
				selectedIdx < options.length &&
				options[selectedIdx].dataset.value === value
					? selectedIdx
					: options.findIndex((opt) => opt.dataset.value === value);

			options.forEach((opt, idx) => {
				opt.setAttribute(
					"aria-selected",
					idx === targetIndex ? "true" : "false",
				);
			});

			if (triggerChange && typeof onChange === "function") {
				onChange(value);
			}
		}

		function setOptions(nextItems, { preserveValue = true } = {}) {
			const previousValue = hiddenInput.value || "All";
			items = nextItems;

			const validValues = new Set(items.map((it) => it.value));
			const nextValue =
				preserveValue && validValues.has(previousValue)
					? previousValue
					: "All";
			const selectedOptionIndex = items.findIndex(
				(it) => it.value === nextValue,
			);

			const fragment = document.createDocumentFragment();
			items.forEach((item, index) => {
				const li = document.createElement("li");
				li.id = `${idPrefix}-opt-${index}`;
				li.className = "select-option";
				if (item.isRoot) {
					li.classList.add("is-group-root");
				}
				if (item.depth) {
					li.classList.add(
						`depth-${Math.min(item.depth, 4)}`,
					);
				}
				li.setAttribute("role", "option");
				li.dataset.value = item.value;
				li.dataset.search = normalizeText(
					item.search || item.label,
				);
				li.setAttribute(
					"aria-selected",
					index === selectedOptionIndex ? "true" : "false",
				);

				if (item.title) {
					li.title = item.title;
				}
				if (item.ariaLabel) {
					li.setAttribute("aria-label", item.ariaLabel);
				}

				if (typeof item.renderOption === "function") {
					item.renderOption(li);
				} else {
					li.textContent = item.label;
				}

				fragment.appendChild(li);
			});

			listbox.replaceChildren(fragment);
			setValue(nextValue, {
				triggerChange: false,
				selectedIdx: selectedOptionIndex,
			});
		}

		trigger.addEventListener("click", () => {
			if (isOpen()) {
				close();
			} else {
				open();
			}
		});

		listbox.addEventListener("click", (event) => {
			const option = event.target.closest('[role="option"]');
			if (!option) return;
			const options = getOptionElements();
			setValue(option.dataset.value, {
				triggerChange: true,
				selectedIdx: options.indexOf(option),
			});
			close({ restoreFocus: true });
		});

		trigger.addEventListener("keydown", (event) => {
			const options = getOptionElements();
			const opened = isOpen();

			if (event.key === "ArrowDown") {
				event.preventDefault();
				if (!opened) {
					open();
				} else if (options.length > 0) {
					setActiveOption((activeIndex + 1) % options.length);
				}
				return;
			}

			if (event.key === "ArrowUp") {
				event.preventDefault();
				if (!opened) {
					open();
				} else if (options.length > 0) {
					setActiveOption(
						(activeIndex - 1 + options.length) %
							options.length,
					);
				}
				return;
			}

			if (event.key === "Home" && opened) {
				event.preventDefault();
				setActiveOption(0);
				return;
			}

			if (event.key === "End" && opened) {
				event.preventDefault();
				setActiveOption(options.length - 1);
				return;
			}

			if (event.key === "Enter" || event.key === " ") {
				event.preventDefault();
				if (!opened) {
					open();
				} else if (activeIndex >= 0 && options[activeIndex]) {
					setValue(options[activeIndex].dataset.value, {
						triggerChange: true,
						selectedIdx: activeIndex,
					});
					close({ restoreFocus: true });
				}
				return;
			}

			if (event.key === "Escape" && opened) {
				event.preventDefault();
				close({ restoreFocus: true });
				return;
			}

			if (event.key === "Tab" && opened) {
				close();
				return;
			}

			if (
				event.key.length === 1 &&
				!event.ctrlKey &&
				!event.metaKey &&
				!event.altKey
			) {
				const char = normalizeText(event.key);
				if (!char.trim()) return;
				event.preventDefault();

				if (!opened) open();

				typeaheadBuffer += char;
				clearTimeout(typeaheadTimer);
				typeaheadTimer = setTimeout(() => {
					typeaheadBuffer = "";
				}, 600);

				const matchIndex = options.findIndex((opt) => {
					const val = normalizeText(opt.dataset.value);
					const search = opt.dataset.search || "";
					return (
						val.startsWith(typeaheadBuffer) ||
						search
							.split(" ")
							.some((word) =>
								word.startsWith(typeaheadBuffer),
							)
					);
				});
				if (matchIndex >= 0) {
					setActiveOption(matchIndex);
				}
			}
		});

		const controller = {
			container,
			isOpen,
			open,
			close,
			setOptions,
			setValue,
			getValue: () => hiddenInput.value || "All",
			clearTimers: () => clearTimeout(typeaheadTimer),
		};

		customSelects.push(controller);
		return controller;
	}

	function populateRegions(tracks) {
		const items = [
			{ value: "All", label: "All Regions" },
			...getAvailableRegions(tracks).map((region) => ({
				value: region,
				label: region,
			})),
		];
		regionSelect.setOptions(items);
	}

	function populateCountries(tracks, regionValue = "All") {
		const availableCodes = getAvailableCountries(
			tracks,
			regionValue,
		);
		const items = [
			{
				value: "All",
				label: "All Countries",
				search: "all countries",
			},
			...availableCodes.map((code) => {
				const fullName = getCountryName(code);
				return {
					value: code,
					label: code,
					title: fullName,
					ariaLabel: `${fullName} (${code})`,
					search: `${code} ${fullName}`,
					renderTrigger(target) {
						const codeSpan = document.createElement("span");
						codeSpan.textContent = code;
						target.append(createFlagImg(code), codeSpan);
					},
					renderOption(li) {
						const codeSpan = document.createElement("span");
						codeSpan.textContent = code;
						li.append(createFlagImg(code), codeSpan);
					},
				};
			}),
		];
		countrySelect.setOptions(items);
	}

	function populateCategories(tracks) {
		const categoryTree = {};

		function mergeIntoTree(treeNode, category) {
			if (!treeNode[category.name]) {
				treeNode[category.name] = { subcategories: {} };
			}
			if (
				category.subcategories &&
				category.subcategories.length > 0
			) {
				category.subcategories.forEach((sub) => {
					mergeIntoTree(
						treeNode[category.name].subcategories,
						sub,
					);
				});
			}
		}

		tracks.forEach((track) => {
			if (track.categories) {
				track.categories.forEach((cat) =>
					mergeIntoTree(categoryTree, cat),
				);
			}
		});

		const items = [{ value: "All", label: "All Categories" }];

		function collectTreeItems(treeNode, level = 0) {
			const sortedKeys = Object.keys(treeNode).sort((a, b) =>
				a.localeCompare(b),
			);

			sortedKeys.forEach((categoryName) => {
				items.push({
					value: categoryName,
					label: categoryName,
					depth: level,
					isRoot: level === 0,
					renderOption(li) {
						if (level > 0) {
							const branch =
								document.createElement("span");
							branch.className = "option-branch";
							branch.setAttribute("aria-hidden", "true");
							branch.textContent = "↳";
							li.appendChild(branch);
						}
						const labelSpan =
							document.createElement("span");
						labelSpan.textContent = categoryName;
						li.appendChild(labelSpan);
					},
				});
				collectTreeItems(
					treeNode[categoryName].subcategories,
					level + 1,
				);
			});
		}

		collectTreeItems(categoryTree);
		categorySelect.setOptions(items);
	}

	function getCurrentFilterCriteria() {
		return {
			region: document.getElementById("region-filter").value,
			country: document.getElementById("country-filter").value,
			category: document.getElementById("category-filter").value,
			search: document.getElementById("search-input").value,
			mainOnly:
				document.getElementById("main-layout-toggle").checked,
			minLength: document
				.getElementById("min-length")
				.value.trim(),
			maxLength: document
				.getElementById("max-length")
				.value.trim(),
			minYear: document.getElementById("min-year").value.trim(),
			maxYear: document.getElementById("max-year").value.trim(),
		};
	}

	function updateResetButtonVisibility(criteria) {
		const resetBtn = document.getElementById("reset-filters");
		const hasActiveFilter =
			criteria.region !== "All" ||
			criteria.country !== "All" ||
			criteria.category !== "All" ||
			criteria.search.trim() !== "" ||
			criteria.mainOnly ||
			criteria.minLength !== "" ||
			criteria.maxLength !== "" ||
			criteria.minYear !== "" ||
			criteria.maxYear !== "";
		resetBtn.hidden = !hasActiveFilter;
	}

	function applyFilters() {
		const criteria = getCurrentFilterCriteria();
		updateResetButtonVisibility(criteria);
		const filteredTracks = filterTracks(allTracksData, criteria);
		renderTracks(filteredTracks);
	}

	function setupDropdowns() {
		regionSelect = createCustomSelect({
			idPrefix: "region",
			containerId: "region-select",
			inputId: "region-filter",
			triggerId: "region-filter-trigger",
			valueId: "region-filter-value",
			listboxId: "region-filter-listbox",
			defaultLabel: "All Regions",
			onChange(regionValue) {
				populateCountries(allTracksData, regionValue);
				applyFilters();
			},
		});

		countrySelect = createCustomSelect({
			idPrefix: "country",
			containerId: "country-select",
			inputId: "country-filter",
			triggerId: "country-filter-trigger",
			valueId: "country-filter-value",
			listboxId: "country-filter-listbox",
			defaultLabel: "All Countries",
			onChange() {
				applyFilters();
			},
		});

		categorySelect = createCustomSelect({
			idPrefix: "category",
			containerId: "category-select",
			inputId: "category-filter",
			triggerId: "category-filter-trigger",
			valueId: "category-filter-value",
			listboxId: "category-filter-listbox",
			defaultLabel: "All Categories",
			onChange() {
				applyFilters();
			},
		});

		document.addEventListener("click", (event) => {
			customSelects.forEach((select) => {
				if (
					select.isOpen() &&
					!select.container.contains(event.target)
				) {
					select.close();
				}
			});
		});
	}

	async function loadTracks() {
		const grid = document.getElementById("track-grid");
		try {
			const response = await fetch("./tracks.json");
			if (!response.ok) {
				throw new Error(`HTTP ${response.status}`);
			}
			allTracksData = await response.json();
			populateRegions(allTracksData);
			populateCountries(allTracksData, "All");
			populateCategories(allTracksData);
			applyFilters();
		} catch (error) {
			console.error("Error loading tracks:", error);
			const errorMessage = document.createElement("p");
			errorMessage.className = "error-state";
			errorMessage.textContent =
				"Failed to load track data. Make sure tracks.json exists.";
			grid.replaceChildren(errorMessage);
			const counterElement =
				document.getElementById("track-counter");
			if (counterElement)
				counterElement.textContent = "Error loading";
		}
	}


	function init() {
		document
			.getElementById("filter-form")
			.addEventListener("submit", (e) => {
				e.preventDefault();
			});

		document
			.getElementById("filter-form")
			.addEventListener("reset", () => {
				closeAllSelects();
				setTimeout(() => {
					regionSelect.setValue("All", { triggerChange: false });
					populateCountries(allTracksData, "All");
					countrySelect.setValue("All", { triggerChange: false });
					categorySelect.setValue("All", { triggerChange: false });
					applyFilters();
				}, 0);
			});

		document
			.getElementById("main-layout-toggle")
			.addEventListener("change", applyFilters);
		document
			.getElementById("search-input")
			.addEventListener("input", applyFilters);
		document
			.getElementById("min-length")
			.addEventListener("input", applyFilters);
		document
			.getElementById("max-length")
			.addEventListener("input", applyFilters);
		document
			.getElementById("min-year")
			.addEventListener("input", applyFilters);
		document
			.getElementById("max-year")
			.addEventListener("input", applyFilters);

		setupDropdowns();
		loadTracks();
	}

	document.addEventListener("DOMContentLoaded", init);
})();
