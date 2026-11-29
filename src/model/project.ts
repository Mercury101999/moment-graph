import { migrate } from "./migrate";
import type { Graph } from "./types";
import { SCHEMA_VERSION } from "./types";

export interface ProjectPhoto {
  id: string;
  mime: string;
  width: number;
  height: number;
  dataUrl: string;
}

export interface ProjectFile {
  format: "moment-graph";
  schemaVersion: number;
  exportedAt: string;
  graphs: Graph[];
  photos: ProjectPhoto[];
}

const MAX_DATA_URL = 2_500_000;

export function serializeProject(graphs: Graph[], photos: ProjectPhoto[], exportedAt: string): string {
  const file: ProjectFile = {
    format: "moment-graph",
    schemaVersion: SCHEMA_VERSION,
    exportedAt,
    graphs,
    photos,
  };
  return JSON.stringify(file);
}

function isImageDataUrl(value: string, mime: string): boolean {
  if (!mime.startsWith("image/")) return false;
  if (!value.startsWith(`data:${mime};base64,`) && !value.startsWith("data:image/")) return false;
  return value.length <= MAX_DATA_URL;
}

export function parseProject(text: string): ProjectFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("That file is not valid JSON.");
  }
  if (!raw || typeof raw !== "object") throw new Error("That file is not a Moment Graph backup.");
  const record = raw as Record<string, unknown>;
  if (record.format !== "moment-graph") throw new Error("That file is not a Moment Graph backup.");
  const state = migrate({ schemaVersion: record.schemaVersion, graphs: record.graphs ?? [] });
  const photosRaw = Array.isArray(record.photos) ? record.photos : [];
  const photos: ProjectPhoto[] = [];
  for (const item of photosRaw) {
    if (!item || typeof item !== "object") continue;
    const photo = item as Record<string, unknown>;
    const id = typeof photo.id === "string" ? photo.id : "";
    const mime = typeof photo.mime === "string" ? photo.mime : "";
    const dataUrl = typeof photo.dataUrl === "string" ? photo.dataUrl : "";
    const width = typeof photo.width === "number" ? photo.width : 0;
    const height = typeof photo.height === "number" ? photo.height : 0;
    if (!id || !isImageDataUrl(dataUrl, mime)) {
      throw new Error("A photo in this backup is missing or is not an image.");
    }
    photos.push({ id, mime, dataUrl, width, height });
  }
  const known = new Set(photos.map((photo) => photo.id));
  const graphs = state.graphs.map((graph) => ({
    ...graph,
    markers: graph.markers.map((marker) => ({
      ...marker,
      bubble: {
        ...marker.bubble,
        photoIds: marker.bubble.photoIds.filter((id) => known.has(id)),
      },
    })),
  }));
  return {
    format: "moment-graph",
    schemaVersion: state.schemaVersion,
    exportedAt: typeof record.exportedAt === "string" ? record.exportedAt : "",
    graphs,
    photos,
  };
}

export function mergeGraphs(existing: Graph[], incoming: Graph[]): Graph[] {
  const map = new Map(existing.map((graph) => [graph.id, graph]));
  for (const graph of incoming) map.set(graph.id, graph);
  return [...map.values()];
}
