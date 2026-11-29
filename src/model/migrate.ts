import { SCHEMA_VERSION, type AppState, type Bubble, type Graph, type Marker, type Point, type Series } from "./types";
import { CHART_TYPES, MARKER_SHAPES, BUBBLE_SHAPES, BUBBLE_SIZES, RANGE_PRESETS } from "./types";
import type { BubbleShape, BubbleSize, ChartType, MarkerShape, RangePreset } from "./types";

let fallback = 0;

function id(prefix: string, existing: unknown): string {
  if (typeof existing === "string" && existing.trim()) return existing;
  fallback += 1;
  const rand = typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `n${fallback}`;
  return `${prefix}_${rand}`;
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallbackValue: T): T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value) ? (value as T) : fallbackValue;
}

function num(value: unknown, fallbackValue: number): number {
  const n = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(n) ? n : fallbackValue;
}

function str(value: unknown, fallbackValue = ""): string {
  return typeof value === "string" ? value : fallbackValue;
}

/**
 * Schema 0 stored one implicit series as `graphs[].points`.
 * Schema 1 is Graph -> Series[] -> Points, plus markers and bubbles.
 */
function migrateV0ToV1(input: Record<string, unknown>): Record<string, unknown> {
  const graphs = Array.isArray(input.graphs) ? input.graphs : [];
  const nextGraphs = graphs.map((raw) => {
    const graph = (raw ?? {}) as Record<string, unknown>;
    if (Array.isArray(graph.series)) {
      return { ...graph, schemaHint: 1 };
    }
    const points = Array.isArray(graph.points) ? graph.points : [];
    const seriesId = id("series", undefined);
    return {
      id: graph.id,
      name: graph.name,
      chartType: graph.chartType,
      themeId: graph.themeId,
      createdAt: graph.createdAt,
      updatedAt: graph.updatedAt,
      range: graph.range,
      series: [
        {
          id: seriesId,
          name: typeof graph.seriesName === "string" ? graph.seriesName : "Value",
          color: typeof graph.color === "string" ? graph.color : "#f0b14a",
          visible: true,
          points,
        },
      ],
      markers: [],
    };
  });
  return { schemaVersion: 1, graphs: nextGraphs };
}

const migrations: Record<number, (data: Record<string, unknown>) => Record<string, unknown>> = {
  0: migrateV0ToV1,
};

function normalizePoint(raw: unknown): Point | null {
  const point = (raw ?? {}) as Record<string, unknown>;
  const date = str(point.date);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const value = num(point.value, NaN);
  if (!Number.isFinite(value)) return null;
  const note = str(point.note);
  return { id: id("pt", point.id), date, value, ...(note ? { note } : {}) };
}

function normalizeBubble(raw: unknown): Bubble {
  const bubble = (raw ?? {}) as Record<string, unknown>;
  const photos = Array.isArray(bubble.photoIds) ? bubble.photoIds.filter((p): p is string => typeof p === "string") : [];
  return {
    title: str(bubble.title, "Moment"),
    body: str(bubble.body),
    photoIds: photos,
    shape: oneOf<BubbleShape>(bubble.shape, BUBBLE_SHAPES, "rounded"),
    size: oneOf<BubbleSize>(bubble.size, BUBBLE_SIZES, "m"),
    background: str(bubble.background, "#171c36"),
    border: str(bubble.border, "#e3b15a"),
    textColor: str(bubble.textColor, "#f4efe4"),
    opacity: clamp(num(bubble.opacity, 0.92), 0.45, 1),
    dx: num(bubble.dx, 0),
    dy: num(bubble.dy, 0),
  };
}

function normalizeMarker(raw: unknown): Marker | null {
  const marker = (raw ?? {}) as Record<string, unknown>;
  const seriesId = str(marker.seriesId);
  const pointId = str(marker.pointId);
  if (!seriesId || !pointId) return null;
  return {
    id: id("mk", marker.id),
    seriesId,
    pointId,
    shape: oneOf<MarkerShape>(marker.shape, MARKER_SHAPES, "dot"),
    color: str(marker.color, "#f0b14a"),
    size: clamp(num(marker.size, 14), 8, 36),
    bubble: normalizeBubble(marker.bubble),
  };
}

function normalizeSeries(raw: unknown, index: number): Series | null {
  const series = (raw ?? {}) as Record<string, unknown>;
  const points = (Array.isArray(series.points) ? series.points : [])
    .map(normalizePoint)
    .filter((p): p is Point => p !== null)
    .sort((a, b) => a.date.localeCompare(b.date));
  const seen = new Set<string>();
  const unique: Point[] = [];
  for (const point of points) {
    if (seen.has(point.date)) {
      unique[unique.length - 1] = point;
      continue;
    }
    seen.add(point.date);
    unique.push(point);
  }
  return {
    id: id("series", series.id),
    name: str(series.name, `Series ${index + 1}`),
    color: str(series.color, "#f0b14a"),
    ...(str(series.unit) ? { unit: str(series.unit) } : {}),
    visible: series.visible !== false,
    points: unique,
  };
}

function normalizeGraph(raw: unknown, index: number): Graph | null {
  if (!raw || typeof raw !== "object") return null;
  const graph = raw as Record<string, unknown>;
  const series = (Array.isArray(graph.series) ? graph.series : [])
    .map((item, i) => normalizeSeries(item, i))
    .filter((s): s is Series => s !== null);
  const seriesIds = new Set(series.map((s) => s.id));
  const pointIds = new Set(series.flatMap((s) => s.points.map((p) => p.id)));
  const markers = (Array.isArray(graph.markers) ? graph.markers : [])
    .map(normalizeMarker)
    .filter((m): m is Marker => m !== null && seriesIds.has(m.seriesId) && pointIds.has(m.pointId));
  const now = new Date().toISOString();
  return {
    id: id("graph", graph.id),
    name: str(graph.name, `Graph ${index + 1}`),
    chartType: oneOf<ChartType>(graph.chartType, CHART_TYPES, "line"),
    themeId: str(graph.themeId, "hearth"),
    createdAt: str(graph.createdAt, now),
    updatedAt: str(graph.updatedAt, now),
    series,
    markers,
    range: oneOf<RangePreset>(graph.range, RANGE_PRESETS, "ALL"),
    ...(str(graph.customFrom) ? { customFrom: str(graph.customFrom) } : {}),
    ...(str(graph.customTo) ? { customTo: str(graph.customTo) } : {}),
    ...(graph.example === true ? { example: true } : {}),
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function emptyState(): AppState {
  return { schemaVersion: SCHEMA_VERSION, graphs: [] };
}

export function normalizeState(input: unknown): AppState {
  const raw = (input ?? {}) as Record<string, unknown>;
  const graphs = (Array.isArray(raw.graphs) ? raw.graphs : [])
    .map((graph, index) => normalizeGraph(graph, index))
    .filter((graph): graph is Graph => graph !== null);
  return { schemaVersion: SCHEMA_VERSION, graphs };
}

/**
 * Run stored data forward to the current schema.
 * Unknown future versions throw so we never silently drop fields we don't understand.
 */
export function migrate(input: unknown): AppState {
  if (input == null || input === "") return emptyState();
  let data: unknown = input;
  if (typeof input === "string") {
    data = JSON.parse(input);
  }
  if (!data || typeof data !== "object") return emptyState();
  const record = data as Record<string, unknown>;

  let version = typeof record.schemaVersion === "number" ? record.schemaVersion : 0;
  if (record.schemaVersion == null && Array.isArray(record.graphs)) {
    const alreadySeries = record.graphs.every((graph) => {
      return graph && typeof graph === "object" && Array.isArray((graph as Record<string, unknown>).series);
    });
    if (alreadySeries) version = 1;
  }
  if (version > SCHEMA_VERSION) {
    throw new Error(`This file uses schema ${version}. This version of Moment Graph reads up to schema ${SCHEMA_VERSION}.`);
  }

  let current: Record<string, unknown> = record;
  while (version < SCHEMA_VERSION) {
    const step = migrations[version];
    if (!step) throw new Error(`Missing migration from schema ${version}.`);
    current = step(current);
    const next = current.schemaVersion;
    if (typeof next !== "number" || next <= version) {
      throw new Error(`Migration from schema ${version} did not advance.`);
    }
    version = next;
  }
  return normalizeState(current);
}
