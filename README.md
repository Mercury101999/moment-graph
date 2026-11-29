# Moment Graph

An offline-first PWA for graphing a series the way a stock chart does, then pinning a moment to a point on the line. The moment opens a glass story bubble. Drag the bubble and a thin connector follows it back to the marker.

The default theme, Hearth, is a deep navy room lit by warm string lights, with a stocking red for contrast. Daylight is the light alternate, stored the same way so more themes can be added.

**Live:** [mercury101999.github.io/moment-graph](https://mercury101999.github.io/moment-graph/)

![Story bubbles on a fictional mineral chart](docs/screenshots/graph-bubbles.png)

## What you can do

- **Charts.** Line (the main, stock-style view), area with a glow under the stroke, grouped bars, and a donut for the breakdown at one moment. A graph holds several series, each with its own color. The legend toggles them.
- **Time.** Range buttons for 1M, 1Y, 2Y, 5Y, All, and a custom window. The axis is happy with decades (the sample runs 2014–2030; the scale is the same one that would draw 1999–2030). A point dated after today is a projection and the stroke turns dashed as it enters the forecast.
- **Moments.** In creator mode, tap a point to drop a marker. Shape, color, and size are all interchangeable: dot, star, diamond, square, triangle, heart, ring, cross. The bubble has a title, scrollable text (`**bold**`, `*italic*`, line breaks), and optional photos. Photos are compressed in the browser and kept in IndexedDB. Bubble style is rounded, cloud, or square, plus size, colors, and glass strength.
- **Reading.** Bubbles open in the space above the graph. Each one is draggable, and the connector follows. Tap empty space to close them, or **Show all**. A details panel under the chart follows the selected range (“1 year ago”) or the moment you tapped, including its write-up and photos.
- **Data.** An editable table in creator mode. Import a CSV from Excel or Google Sheets, long or wide, and export the same long format back out.
- **Library.** A home list to create, rename, duplicate, and delete (with a confirm). Creator mode has undo and redo. The whole library exports as one JSON file with the photos embedded, and imports again on another device.
- **Offline.** After the first load a versioned service worker serves the app. IndexedDB is the source of truth. It installs as a PWA.

View mode hides the table and the editors. The chart, the bubbles, and the details panel stay.

![Home, with the fictional example](docs/screenshots/home.png)

## Try the fictional example

**Load example** adds a graph named **Example: Mineral output (fictional)**. Lumenite ore and amberglass are not real materials, and every figure was invented so the chart has something to show. The graph is labeled as fiction in the name, on the page, and inside the bubbles. Nothing in that sample is a statistic.

## CSV

Export writes a long file that Excel and Google Sheets both open:

```csv
date,series,value,note
2014-01-01,Lumenite ore,120,First reading
2014-01-01,Amberglass,40,
```

| Column | Required | Notes |
| --- | --- | --- |
| `date` | yes | `YYYY-MM-DD`, `YYYY/MM/DD`, `M/D/YYYY`, or an Excel serial. If the first number cannot be a month, the cell is read as `D/M/YYYY`. |
| `series` | for the long form | One name per series. A wide sheet skips this and uses the other column headers as series names. |
| `value` | yes | A number. Thousands separators in a quoted cell are fine. |
| `note` | no | Kept on the point. |

A wide sheet works too: a date column, then one column per series.

```csv
date,Lumenite ore,Amberglass,note
2014-01-01,120,40,First reading
```

Import matches series by name. A date that is already on that series keeps its id, so markers stay attached. Dates missing from the file are removed from that series, along with their markers. Series the file does not mention are left alone.

## How the data is shaped

Schema version 1:

```text
AppState
  Graph
    Series[]
      Point { date, value, note? }
    Marker { seriesId, pointId, shape, color, size, bubble }
      Bubble { title, body, photoIds, style, drag offset }
```

`src/model/migrate.ts` runs older saves forward. A file from a newer schema throws, rather than silently dropping fields it does not understand. Photos live in their own IndexedDB store; the graph only holds their ids.

## Left open on purpose

Two seams are in the code and unused by the network:

- **`DataSource`** (`src/data/source.ts`). The table and CSV go through it. `GoogleSheetsSource` and `LiveFeedSource` are stubs that refuse to load. A later version can implement them without changing the chart.
- **`cloudSync`** (`src/sync/cloud.ts`). Off by default. The local library is the source of truth. A future adapter (Supabase or anything else) can implement the same interface. This build has no project, no keys, and no sync calls.

Not in this version: a real-time feed, and bubble shapes beyond rounded, cloud, and square.

## Develop

Node 20 or newer.

```bash
npm install
npm run dev          # http://127.0.0.1:5173/moment-graph/
npm run typecheck
npm test
npm run build
npm run test:e2e     # Playwright against the production build
```

Vite’s `base` is `/moment-graph/`, the same path GitHub Pages uses.

## Tests

Unit tests cover schema migrations, CSV import and export (including wide sheets, quoted commas, semicolon files, and Excel serials), project export and import with embedded photos, undo/redo (including the history limit and snapshot aliasing), range windows, and projection flags.

Playwright, on desktop and on a phone-sized viewport, builds the bundle and then: creates a graph, adds two series, drops a star marker, edits its bubble, drags the bubble and checks that the connector moves with it, switches to view mode, opens Show all, checks that the details panel follows the range and the moment, reloads offline, and asserts there were no console errors.

## Deploy

Pages is built by `.github/workflows/pages.yml` on every push to `main`. CI (`.github/workflows/ci.yml`) typechecks, runs the unit tests, builds, and runs Playwright on pull requests and on `main`.

![Creator mode, editing the table](docs/screenshots/graph-creator.png)

![The same chart on a phone](docs/screenshots/graph-mobile.png)

## License

[MIT](LICENSE). Copyright (c) 2026 Jack Powell.
