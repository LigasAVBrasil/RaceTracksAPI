(function () {
	const THEME_KEY = "racetracks-theme";

	function getTheme() {
		return document.documentElement.dataset.theme === "light" ? "light" : "dark";
	}

	function initTheme() {
		let theme = "dark";
		try {
			const saved = localStorage.getItem(THEME_KEY);
			if (saved === "light" || saved === "dark") theme = saved;
		} catch {}
		document.documentElement.dataset.theme = theme;
	}

	function setupThemeToggle() {
		const toggleBtn = document.getElementById("theme-toggle");
		if (!toggleBtn) return;

		const syncButton = (theme) => {
			const isLight = theme === "light";
			const label = isLight ? "Switch to dark mode" : "Switch to light mode";
			toggleBtn.setAttribute("aria-label", label);
			toggleBtn.setAttribute("title", label);
			toggleBtn.setAttribute("aria-pressed", String(isLight));
		};

		syncButton(getTheme());

		toggleBtn.addEventListener("click", () => {
			const nextTheme = getTheme() === "light" ? "dark" : "light";
			document.documentElement.dataset.theme = nextTheme;
			syncButton(nextTheme);
			try {
				localStorage.setItem(THEME_KEY, nextTheme);
			} catch {}
		});
	}

	function normalizeText(value) {
		if (!value) return "";
		return String(value)
			.normalize("NFD")
			.replace(/[\u0300-\u036f]/g, "")
			.toLowerCase();
	}

	function bindSearchSlashShortcut(inputId = "search-input") {
		document.addEventListener("keydown", (event) => {
			if (event.key !== "/") return;
			const activeEl = document.activeElement;
			const tag = activeEl ? activeEl.tagName.toLowerCase() : "";
			const role = activeEl ? activeEl.getAttribute("role") : "";
			if (
				tag === "input" ||
				tag === "textarea" ||
				tag === "select" ||
				role === "combobox" ||
				role === "listbox"
			) {
				return;
			}
			const target = document.getElementById(inputId);
			if (!target) return;
			event.preventDefault();
			target.focus();
		});
	}

	initTheme();

	window.RaceTracksShared = {
		getTheme,
		setupThemeToggle,
		normalizeText,
		bindSearchSlashShortcut,
	};

	document.addEventListener("DOMContentLoaded", () => {
		setupThemeToggle();
		bindSearchSlashShortcut();
	});
})();
