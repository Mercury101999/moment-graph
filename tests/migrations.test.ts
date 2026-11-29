import { describe, expect, it } from "vitest";
import { buildExample } from "../src/model/example";
import { migrate } from "../src/model/migrate";
import { isProjectionDate } from "../src/model/projection";

describe("migrations", () => {
  it("turns an empty library into schema 1", () => {
    expect(migrate(null)).toEqual({ schemaVersion: 1, graphs: [] });
    expect(migrate(undefined).graphs).toEqual([]);
  });

  it("upgrades a v0 single-series graph", () => {
    const state = migrate({
      graphs: [
        {
          id: "g1",
          name: "Legacy",
          points: [
            { id: "p1", date: "1999-05-01", value: 3, note: "start" },
            { id: "p2", date: "2030-01-01", value: 9 },
          ],
        },
      ],
    });
    expect(state.schemaVersion).toBe(1);
    expect(state.graphs[0]?.name).toBe("Legacy");
    expect(state.graphs[0]?.chartType).toBe("line");
    expect(state.graphs[0]?.series).toHaveLength(1);
    expect(state.graphs[0]?.series[0]?.name).toBe("Value");
    expect(state.graphs[0]?.series[0]?.points.map((point) => point.date)).toEqual(["1999-05-01", "2030-01-01"]);
    expect(state.graphs[0]?.series[0]?.points[0]?.note).toBe("start");
    expect(state.graphs[0]?.markers).toEqual([]);
  });

  it("passes a v1 graph through and fills missing bubble fields", () => {
    const example = buildExample();
    const state = migrate({ schemaVersion: 1, graphs: [example] });
    expect(state.graphs[0]).toEqual(example);

    const sparse = migrate({
      schemaVersion: 1,
      graphs: [
        {
          id: "g2",
          name: "Sparse",
          series: [{ id: "s1", name: "Ore", color: "#f0b14a", points: [{ id: "p1", date: "2020-01-01", value: 1 }] }],
          markers: [{ id: "m1", seriesId: "s1", pointId: "p1", bubble: { title: "Hi" } }],
        },
      ],
    });
    expect(sparse.graphs[0]?.markers[0]?.bubble.dx).toBe(0);
    expect(sparse.graphs[0]?.markers[0]?.bubble.shape).toBe("rounded");
    expect(sparse.graphs[0]?.markers[0]?.shape).toBe("dot");
    expect(sparse.graphs[0]?.themeId).toBe("hearth");
  });

  it("refuses a newer schema instead of dropping fields", () => {
    expect(() => migrate({ schemaVersion: 99, graphs: [] })).toThrow(/schema 99/);
  });

  it("labels the bundled sample as fiction and includes a forecast date", () => {
    const example = buildExample("2026-11-29");
    expect(example.name).toMatch(/fictional/i);
    expect(example.example).toBe(true);
    const future = example.series[0]?.points.filter((point) => isProjectionDate(point.date, "2026-11-29")) ?? [];
    expect(future.length).toBeGreaterThan(0);
    expect(example.markers.some((marker) => marker.shape === "star")).toBe(true);
  });
});
