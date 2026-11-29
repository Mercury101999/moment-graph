import type { Graph } from "./types";
import { defaultBubble } from "./edit";

/**
 * A clearly fictional sample. Lumenite and amberglass are not real commodities,
 * and the figures are invented so the chart has something to show.
 * `today` is accepted so callers can document the clock the sample was designed against;
 * projection status is always derived from the viewer's current date, not stored here.
 */
export function buildExample(today = "2026-11-29"): Graph {
  void today;
  const created = "2026-01-01T00:00:00.000Z";
  return {
    id: "example-mineral-output",
    name: "Example: Mineral output (fictional)",
    chartType: "line",
    themeId: "hearth",
    createdAt: created,
    updatedAt: created,
    example: true,
    range: "ALL",
    series: [
      {
        id: "ex-lumenite",
        name: "Lumenite ore",
        color: "#f0b14a",
        unit: "t",
        visible: true,
        points: [
          { id: "ex-l-2014", date: "2014-01-01", value: 120 },
          { id: "ex-l-2016", date: "2016-01-01", value: 180 },
          { id: "ex-l-2018", date: "2018-01-01", value: 260 },
          { id: "ex-l-2020", date: "2020-01-01", value: 240 },
          { id: "ex-l-2022", date: "2022-01-01", value: 310 },
          { id: "ex-l-2024", date: "2024-01-01", value: 360 },
          { id: "ex-l-2026", date: "2026-01-01", value: 390 },
          { id: "ex-l-2028", date: "2028-01-01", value: 420 },
          { id: "ex-l-2030", date: "2030-01-01", value: 450 },
        ],
      },
      {
        id: "ex-amber",
        name: "Amberglass",
        color: "#d4536a",
        unit: "t",
        visible: true,
        points: [
          { id: "ex-a-2014", date: "2014-01-01", value: 40 },
          { id: "ex-a-2016", date: "2016-01-01", value: 70 },
          { id: "ex-a-2018", date: "2018-01-01", value: 90 },
          { id: "ex-a-2020", date: "2020-01-01", value: 140 },
          { id: "ex-a-2022", date: "2022-01-01", value: 130 },
          { id: "ex-a-2024", date: "2024-01-01", value: 180 },
          { id: "ex-a-2026", date: "2026-01-01", value: 210 },
          { id: "ex-a-2028", date: "2028-01-01", value: 190 },
          { id: "ex-a-2030", date: "2030-01-01", value: 240 },
        ],
      },
    ],
    markers: [
      {
        id: "ex-mk-seam",
        seriesId: "ex-lumenite",
        pointId: "ex-l-2018",
        shape: "star",
        color: "#f0b14a",
        size: 20,
        bubble: defaultBubble({
          title: "The bright seam",
          body: "A **fictional** strike of lumenite under a northern ridge that does not exist. Every figure in this graph was invented for the sample.",
          shape: "rounded",
          size: "m",
        }),
      },
      {
        id: "ex-mk-pause",
        seriesId: "ex-amber",
        pointId: "ex-a-2022",
        shape: "diamond",
        color: "#d4536a",
        size: 16,
        bubble: defaultBubble({
          title: "The pause",
          body: "Amberglass dips in this made-up history after an invented kiln rebuild. *Not a real statistic.*",
          shape: "cloud",
          size: "m",
          border: "#d4536a",
        }),
      },
      {
        id: "ex-mk-glow",
        seriesId: "ex-lumenite",
        pointId: "ex-l-2028",
        shape: "ring",
        color: "#f2d7a2",
        size: 18,
        bubble: defaultBubble({
          title: "Projected glow",
          body: "Dates after today draw as a dashed forecast. This 2028 reading is part of the fiction, not an estimate of anything real.",
          shape: "square",
          size: "m",
        }),
      },
    ],
  };
}
