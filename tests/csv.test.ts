import { describe, expect, it } from "vitest";
import { CsvTextSource } from "../src/data/source";
import { addSeries, applyDraftSeries, blankGraph, createMarker, renameGraph, updateSeries, upsertPoint } from "../src/model/edit";
import { excelSerialToISO, parseCsv, seriesToCsv } from "../src/model/csv";

describe("csv import and export", () => {
  it("reads a long file, including quotes, a BOM, and an Excel-style date", () => {
    const epoch = Date.UTC(1899, 11, 30);
    const serial = Math.round((Date.UTC(2020, 0, 1) - epoch) / 86_400_000);
    expect(excelSerialToISO(serial)).toBe("2020-01-01");
    const text = `\uFEFFdate,series,value,note
${serial},Lumenite,12,"a ""bright"" note"
03/15/2020,"Ore, north",4,
`;
    const table = parseCsv(text);
    expect(table.layout).toBe("long");
    expect(table.points).toEqual([
      { date: "2020-01-01", series: "Lumenite", value: 12, note: 'a "bright" note' },
      { date: "2020-03-15", series: "Ore, north", value: 4 },
    ]);
  });

  it("reads a wide sheet and European semicolon dates", () => {
    const wide = parseCsv("date,Lumenite,Amberglass,note\n2014-01-01,120,40,start\n2016-01-01,180,,\n");
    expect(wide.layout).toBe("wide");
    expect(wide.points.map((point) => `${point.date}:${point.series}:${point.value}`)).toEqual([
      "2014-01-01:Lumenite:120",
      "2014-01-01:Amberglass:40",
      "2016-01-01:Lumenite:180",
    ]);
    const euro = parseCsv("date;series;value\n15/03/2020;Grade;88\n");
    expect(euro.points[0]).toMatchObject({ date: "2020-03-15", series: "Grade", value: 88 });
  });

  it("round-trips series through the long format", () => {
    const text = seriesToCsv([
      {
        id: "s",
        name: "Ore, north",
        color: "#fff",
        visible: true,
        points: [
          { id: "a", date: "2020-01-01", value: 1, note: "line\nbreak" },
          { id: "b", date: "2021-06-01", value: 2 },
        ],
      },
    ]);
    const again = parseCsv(text);
    expect(again.points[0]).toMatchObject({ series: "Ore, north", note: "line\nbreak", value: 1 });
    expect(again.points[1]?.date).toBe("2021-06-01");
  });

  it("keeps markers when a re-import matches the date", async () => {
    let graph = renameGraph(addSeries(blankGraph(new Date("2026-01-01T00:00:00Z")), ["#f0b14a"]), "North");
    const series = graph.series[0];
    if (!series) throw new Error("missing series");
    graph = updateSeries(graph, series.id, { name: "Alpha" });
    graph = upsertPoint(graph, series.id, { date: "2020-01-01", value: 1, note: "old" });
    graph = upsertPoint(graph, series.id, { date: "2019-01-01", value: 4 });
    const kept = graph.series[0]?.points.find((point) => point.date === "2020-01-01");
    const dropped = graph.series[0]?.points.find((point) => point.date === "2019-01-01");
    if (!kept || !dropped) throw new Error("missing points");
    graph = applyDraftSeries(
      graph,
      [],
      ["#f0b14a"],
    );
    const withMarkers = {
      ...graph,
      markers: [createMarker(series.id, kept.id, "#f0b14a"), createMarker(series.id, dropped.id, "#f0b14a")],
    };
    const source = new CsvTextSource("date,series,value,note\n2020-01-01,Alpha,5,fresh\n2021-01-01,Alpha,6,\n");
    const drafts = await source.load();
    const next = applyDraftSeries(withMarkers, drafts, ["#f0b14a"]);
    expect(next.series[0]?.points.find((point) => point.date === "2020-01-01")).toMatchObject({ id: kept.id, value: 5, note: "fresh" });
    expect(next.markers).toHaveLength(1);
    expect(next.markers[0]?.pointId).toBe(kept.id);
    expect(next.series[0]?.points.some((point) => point.date === "2019-01-01")).toBe(false);
  });

  it("rejects a file with no date column", () => {
    expect(() => parseCsv("name,value\nA,1\n")).toThrow(/date column/);
  });
});
