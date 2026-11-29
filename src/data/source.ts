import { parseCsv, csvPointsToDrafts } from "../model/csv";
import type { Graph, Series } from "../model/types";

/**
 * A data source turns some outside input into series drafts.
 * v1 ships local editing and CSV. Google Sheets and live feeds are seams only:
 * they refuse to load, and nothing in the app calls the network on their behalf.
 */
export interface SeriesDraft {
  name: string;
  unit?: string;
  points: { date: string; value: number; note?: string }[];
}

export type DataSourceKind = "local" | "csv" | "google-sheets" | "live";

export interface DataSource {
  readonly kind: DataSourceKind;
  readonly label: string;
  load(): Promise<SeriesDraft[]>;
}

export class DataSourceUnavailable extends Error {
  constructor(label: string) {
    super(`${label} is not available in this version.`);
    this.name = "DataSourceUnavailable";
  }
}

export class LocalTableSource implements DataSource {
  readonly kind = "local" as const;
  readonly label = "This device";
  constructor(private readonly graph: Graph) {}
  async load(): Promise<SeriesDraft[]> {
    return this.graph.series.map(seriesToDraft);
  }
}

export class CsvTextSource implements DataSource {
  readonly kind = "csv" as const;
  readonly label = "CSV file";
  constructor(private readonly text: string) {}
  async load(): Promise<SeriesDraft[]> {
    const table = parseCsv(this.text);
    return csvPointsToDrafts(table.points).map((draft) => ({
      name: draft.name,
      points: draft.points.map((point) => ({
        date: point.date,
        value: point.value,
        ...(point.note ? { note: point.note } : {}),
      })),
    }));
  }
}

/** Stub. A later version can fetch a published sheet through this same interface. */
export class GoogleSheetsSource implements DataSource {
  readonly kind = "google-sheets" as const;
  readonly label = "Google Sheets";
  constructor(readonly spreadsheetId = "") {}
  async load(): Promise<SeriesDraft[]> {
    throw new DataSourceUnavailable(this.label);
  }
}

/** Stub. A later version can subscribe to a live feed through this same interface. */
export class LiveFeedSource implements DataSource {
  readonly kind = "live" as const;
  readonly label = "Live feed";
  constructor(readonly url = "") {}
  async load(): Promise<SeriesDraft[]> {
    throw new DataSourceUnavailable(this.label);
  }
}

export function createDataSource(kind: DataSourceKind, opts?: { csv?: string; graph?: Graph; ref?: string }): DataSource {
  switch (kind) {
    case "local":
      if (!opts?.graph) throw new Error("A local source needs a graph.");
      return new LocalTableSource(opts.graph);
    case "csv":
      return new CsvTextSource(opts?.csv ?? "");
    case "google-sheets":
      return new GoogleSheetsSource(opts?.ref);
    case "live":
      return new LiveFeedSource(opts?.ref);
    default:
      throw new Error(`Unknown data source "${kind}".`);
  }
}

function seriesToDraft(series: Series): SeriesDraft {
  return {
    name: series.name,
    ...(series.unit ? { unit: series.unit } : {}),
    points: series.points.map((point) => ({
      date: point.date,
      value: point.value,
      ...(point.note ? { note: point.note } : {}),
    })),
  };
}
