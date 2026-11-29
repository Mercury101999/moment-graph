import { describe, expect, it } from "vitest";
import { buildExample } from "../src/model/example";
import { mergeGraphs, parseProject, serializeProject } from "../src/model/project";

describe("project export and import", () => {
  it("round-trips graphs and embedded photos", () => {
    const graph = buildExample();
    graph.markers[0]?.bubble.photoIds.push("p1");
    const photos = [
      { id: "p1", mime: "image/jpeg", width: 2, height: 2, dataUrl: "data:image/jpeg;base64,/9j/4AAQ" },
    ];
    const text = serializeProject([graph], photos, "2026-11-29T00:00:00.000Z");
    const parsed = parseProject(text);
    expect(parsed.format).toBe("moment-graph");
    expect(parsed.graphs[0]?.name).toBe(graph.name);
    expect(parsed.graphs[0]?.markers[0]?.bubble.photoIds).toEqual(["p1"]);
    expect(parsed.photos).toEqual(photos);
    expect(parsed.exportedAt).toBe("2026-11-29T00:00:00.000Z");
  });

  it("drops photo ids that are not in the file and rejects a foreign format", () => {
    const graph = buildExample();
    graph.markers[0]?.bubble.photoIds.push("missing");
    const text = serializeProject([graph], [], "2026-01-01T00:00:00.000Z");
    const parsed = parseProject(text);
    expect(parsed.graphs[0]?.markers[0]?.bubble.photoIds).toEqual([]);
    expect(() => parseProject(JSON.stringify({ format: "other", graphs: [] }))).toThrow(/not a Moment Graph/);
    expect(() => parseProject("{")).toThrow(/not valid JSON/);
  });

  it("merges by graph id", () => {
    const example = buildExample();
    const other = { ...example, id: "other", name: "Other" };
    const replacement = { ...example, name: "Replaced" };
    const merged = mergeGraphs([example, other], [replacement]);
    expect(merged.map((graph) => graph.name).sort()).toEqual(["Other", "Replaced"]);
  });
});
