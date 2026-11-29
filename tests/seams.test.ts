import { describe, expect, it } from "vitest";
import { createDataSource, DataSourceUnavailable } from "../src/data/source";
import { blankGraph } from "../src/model/edit";
import { cloudSync } from "../src/sync/cloud";

describe("extension seams", () => {
  it("keeps sheets and live feeds unloaded", async () => {
    const sheets = createDataSource("google-sheets", { ref: "sheet" });
    const live = createDataSource("live", { ref: "wss://example.test" });
    expect(sheets.kind).toBe("google-sheets");
    expect(live.kind).toBe("live");
    await expect(sheets.load()).rejects.toBeInstanceOf(DataSourceUnavailable);
    await expect(live.load()).rejects.toBeInstanceOf(DataSourceUnavailable);
    const local = createDataSource("local", { graph: blankGraph() });
    await expect(local.load()).resolves.toEqual([]);
  });

  it("leaves cloud sync off and silent", async () => {
    expect(cloudSync.enabled).toBe(false);
    expect(cloudSync.provider).toBe("none");
    await expect(cloudSync.onLocalChange({ schemaVersion: 1, graphs: [] })).resolves.toBeUndefined();
    await expect(cloudSync.pull()).resolves.toBeNull();
  });
});
