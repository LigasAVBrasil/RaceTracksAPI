# RaceTracksAPI

A free, non-commercial JSON API providing structured data and SVG maps for racing circuits around the world. This project includes both real-world and fictional tracks.

> 🚧 **Work in Progress:** This API is under active development. All track maps now use the adaptive SVG style; circuits with overpasses still need 3D bridge updates, and main layouts (plus exceptions like Daytona, which has two main layouts) will still get pit lane updates. Our current roadmap prioritizes real-world circuits in this order: **1. Turismo Carretera**, **2. A1GP/EuroBOSS**, **3. SMP F4 Championship**, and **4. GT World Challenge**. See [MISSING_TRACKS.md](./MISSING_TRACKS.md) for missing circuits from existing categories, and [MISSING_LAYOUTS.md](./MISSING_LAYOUTS.md) for missing layouts and pending overpass updates.

## 📌 Features

- **Accurate Data:** Coordinates (latitude/longitude), country codes, and alternative names for real-world circuits.
- **Fictional Tracks:** Entries for circuits from racing games, clearly separated from real-world data.
- **Custom SVG Maps:** Vector layout maps for each track variation.
- **Predictable Structure:** Every entry includes all schema keys for clean use in typed languages.
- **Lightweight:** Completely static, serverless JSON hosted directly on GitHub Pages.

---

## 🚀 How to Use

### 📥 Fetching the JSON Data

You can fetch the main `tracks.json` file directly from our GitHub Pages environment. This is the recommended URL for production use:

> `https://ligasavbrasil.github.io/RaceTracksAPI/tracks.json`

### 🖼️ Fetching Track Images (SVG)

The API provides an `image_id` inside each layout object. To get the corresponding SVG map, replace `${image_id}` in the following URL structure:

> `https://ligasavbrasil.github.io/RaceTracksAPI/images/track_${image_id}.svg`

**Example:**
If the layout for _Autódromo José Carlos Pace (Interlagos)_ has `"image_id": "1.1"`, the image URL will be:
`https://ligasavbrasil.github.io/RaceTracksAPI/images/track_1.1.svg`

### 🕰️ Handling Historical Layouts

Some circuits have changed physically over the years without changing their layout name. For example, a track can have multiple layouts named `"Full Circuit"`.

To properly differentiate between classic and modern configurations, you must evaluate the `start_year` and `end_year` properties within the layout objects. An `end_year` of `null` indicates that the layout is the current, active version.

### 🏎️ Matching Categories to Historical Layouts

You can cross-reference the `years` a racing category visited a track against that track's historical `layouts`.

**A circuit can have multiple active layouts at the same time** (for example, a "Full Circuit", a "Short Circuit", or alternative configurations sharing the same active years), so a single `find` call might not return the configuration you need.

If you want to find the layouts that were active during **1991** at Interlagos, you should use `filter` to get all available options for that year, and then you can filter by the specific layout name:

```javascript
// Example: Finding the active layouts for a specific racing year
const targetYear = 1991;

const activeLayouts = track.layouts.filter(layout => {
    const isAfterStart = layout.start_year <= targetYear;
    const isBeforeEnd = layout.end_year === null || layout.end_year >= targetYear;
    
    return isAfterStart && isBeforeEnd;
});

if (activeLayouts.length > 0) {
    console.log(`Active layouts in ${targetYear}:`, activeLayouts.map(l => l.name));
    
    // From the active layouts, find the specific configuration you want
    const correctLayout = activeLayouts.find(l => l.name === "Full Circuit");
    
    if (correctLayout) {
        console.log(`The correct image ID for ${targetYear} is: ${correctLayout.image_id}`);
        // Output: The correct image ID for 1991 is: 1.1
    }
}
```

---

### 🗂️ Category Taxonomy Hierarchy

To help visualize how racing categories and subcategories are structured in our schema (separating regulatory `CLASS` nodes from active championship `SERIES` organizers), the overview diagram below shows the core `CLASS` hierarchy and multi-class organizers, with leaf regional series (such as the 20 TCR and 13 Porsche Cup series) summarized as `+N series`:

![RaceTracksAPI Category Hierarchy](./api_showcase.svg)

> 🔍 **Full Interactive Taxonomy:** Browse and search all 117+ categories (including every regional series and multi-parent link) in the **[Interactive Category Taxonomy Explorer](https://ligasavbrasil.github.io/RaceTracksAPI/taxonomy.html)** (backed by [`categories.json`](./categories.json)).

---

## 📄 Data Structure Example

We use a strict data contract. This means fields like `isFictional`, `fictionalSource`, and `categories` will **always** be present, even if empty or null. Fictional tracks use the geographic center coordinates of their lore-based country.

> 💡 **Note:** The "Dragon Trail" track in the example below is currently for demonstration purposes only. It illustrates how fictional circuits are structured in our schema and will be officially added to the database in a future update.

```json
[
	{
		"id": 1,
		"name": "Autódromo José Carlos Pace",
		"similarNames": [
			"Autódromo de Interlagos",
			"São Paulo Grand Prix",
			"Interlagos Circuit"
		],
		"categories": [
			{
				"id": 3,
				"name": "Prototype",
				"type": "CLASS",
				"subcategories": [
					{ "id": 16, "name": "Hypercar", "type": "CLASS", "years": [2024, 2025, 2026] }
				]
			},
			{
				"id": 4,
				"name": "Touring Car",
				"type": "CLASS",
				"subcategories": [
					{ "id": 23, "name": "Stock Car Pro Series", "type": "SERIES", "years": [2023, 2024, 2025] },
					{ "id": 24, "name": "NASCAR Brasil Series", "type": "SERIES", "years": null }
				]
			},
			{ "id": 6, "name": "Motorcycle Racing", "type": "CLASS", "subcategories": [] },
			{ "id": 7, "name": "Truck Racing", "type": "CLASS", "subcategories": [] },
			{
				"id": 1,
				"name": "Open Wheel",
				"type": "CLASS",
				"subcategories": [
					{ "id": 8, "name": "Formula 1", "type": "SERIES", "years": null },
					{ "id": 26, "name": "F4 Brazilian Championship", "type": "SERIES", "years": [2022, 2023, 2024] }
				]
			},
			{
				"id": 2,
				"name": "GT",
				"type": "CLASS",
				"subcategories": [{ "id": 17, "name": "LMGT3", "type": "CLASS", "years": [2024, 2025, 2026] }]
			}
		],
		"country": "BR",
		"region": "South America",
		"latitude": "-23.702098578231480",
		"longitude": "-46.697717823023980",
		"isFictional": false,
		"fictionalSource": null,
		"layouts": [
			{
				"layout_id": 1,
				"name": "Full Circuit",
				"start_year": 1990,
				"end_year": null,
				"length": 4.309,
				"image_id": "1.1"
			},
			{
				"layout_id": 2,
				"name": "Full Circuit",
				"start_year": 1940,
				"end_year": 1989,
				"length": 7.874,
				"image_id": "1.2"
			}
		]
	},
	{
		"id": 999,
		"name": "Dragon Trail",
		"similarNames": null,
		"categories": [],
		"country": "HR",
		"region": "Europe",
		"latitude": "45.1000000",
		"longitude": "15.2000000",
		"isFictional": true,
		"fictionalSource": "Gran Turismo",
		"layouts": [
			{
				"layout_id": 1,
				"name": "Seaside",
				"start_year": 2017,
				"end_year": null,
				"length": 5.209,
				"image_id": "999.1"
			}
		]
	}
]
```

---

## 💻 TypeScript Models

If you are consuming this API in a TypeScript environment, you can use the following interfaces to strictly type your data responses:

```typescript
export interface Subcategory {
	id: number;
	name: string;
	type: 'CLASS' | 'SERIES'; // Differentiates vehicle regulatory taxonomy from active championships
	years?: number[] | null; // Array of years the category raced here. Can be optional/null if nested subcategories exist.
	subcategories?: Subcategory[]; // Nested subcategories (e.g., Formula 4 -> F1 Academy)
}

export interface TrackCategory {
	id: number;
	name: string;
	type: 'CLASS' | 'SERIES'; // Root categories use the same CLASS | SERIES taxonomy type
	subcategories: Subcategory[];
}

export interface TrackLayout {
	layout_id: number;
	name: string;
	length: number; // Track length in kilometers (km). To get miles, multiply by 0.621371
	start_year: number;
	end_year: number | null;
	image_id: string;
}

export interface Track {
	id: number;
	name: string;
	similarNames: string[] | null; // Null if no alternative names exist
	categories: TrackCategory[];
	country: string;
	region: string | null;
	latitude: string | null; // Null if no coordinates are provided
	longitude: string | null; // Null if no coordinates are provided
	isFictional: boolean;
	fictionalSource: string | null;
	layouts: TrackLayout[];
}
```

---

## 📜 License

This repository is dual-licensed (see [LICENSE](./LICENSE)):

- **Data, SVG Maps & Documentation** (`tracks.json`, `categories.json`, `images/*.svg`, `api_showcase.svg`, `*.md`, `llms.txt`): [CC BY-NC 4.0](./LICENSE-DATA) (Creative Commons Attribution-NonCommercial 4.0 International — free to share and adapt for non-commercial use with attribution).
- **Source Code** (`index.html`, `taxonomy.html`, `assets/*`, and documentation code examples): [MIT License](./LICENSE-CODE).

These licenses apply only to original work in this repository and do not grant any rights to third-party trademarks, circuit names, or game IP.

---

## ⚖️ Legal & Copyright Notice

**RaceTracksAPI is a non-commercial, fan-made project.**

- **Fictional Tracks:** All fictional track layouts, names, and concepts are the intellectual property and trademarks of their respective owners.
- **Original Assets:** This project **does not** distribute any ripped, extracted, or original 3D assets/textures from any commercial game. All SVG maps provided in this repository are 100% original vector representations created from scratch solely for informational, educational, and fan-use purposes.
- **Real Tracks:** Real-world track names and event titles are trademarks of their respective organizing bodies.

If you are a copyright holder and believe your content is being infringed, please open an issue or contact us, and the specific data/map will be promptly removed.

---

## 🤝 Contributing

Contributions are welcome! Open a Pull Request to add a track or fix a layout, and match the style guidelines of existing SVG files. Check [MISSING_TRACKS.md](./MISSING_TRACKS.md) for missing venues by category and [MISSING_LAYOUTS.md](./MISSING_LAYOUTS.md) for missing layouts and pending overpass updates.
