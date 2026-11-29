export const SCHEMA_VERSION = 1;

export const CHART_TYPES = ["line", "area", "bar", "donut"] as const;
export type ChartType = (typeof CHART_TYPES)[number];

export const MARKER_SHAPES = ["dot", "star", "diamond", "square", "triangle", "heart", "ring", "cross"] as const;
export type MarkerShape = (typeof MARKER_SHAPES)[number];

export const BUBBLE_SHAPES = ["rounded", "cloud", "square"] as const;
export type BubbleShape = (typeof BUBBLE_SHAPES)[number];

export const BUBBLE_SIZES = ["s", "m", "l"] as const;
export type BubbleSize = (typeof BUBBLE_SIZES)[number];

export const RANGE_PRESETS = ["1M", "1Y", "2Y", "5Y", "ALL", "CUSTOM"] as const;
export type RangePreset = (typeof RANGE_PRESETS)[number];

export interface Point {
  id: string;
  /** Calendar date, YYYY-MM-DD. Compared lexicographically. */
  date: string;
  value: number;
  note?: string;
}

export interface Series {
  id: string;
  name: string;
  color: string;
  unit?: string;
  visible: boolean;
  points: Point[];
}

export interface Bubble {
  title: string;
  /** Plain text with a small markup subset: **bold**, *italic*, and newlines. */
  body: string;
  photoIds: string[];
  shape: BubbleShape;
  size: BubbleSize;
  background: string;
  border: string;
  textColor: string;
  /** Strength of the glass fill, 0.45–1. Text stays solid. */
  opacity: number;
  /** Drag offset from the default slot above the chart, in pixels. */
  dx: number;
  dy: number;
}

export interface Marker {
  id: string;
  seriesId: string;
  pointId: string;
  shape: MarkerShape;
  color: string;
  /** Outer size in pixels. */
  size: number;
  bubble: Bubble;
}

export interface Graph {
  id: string;
  name: string;
  chartType: ChartType;
  themeId: string;
  createdAt: string;
  updatedAt: string;
  series: Series[];
  markers: Marker[];
  range: RangePreset;
  customFrom?: string;
  customTo?: string;
  /** True for the bundled fictional sample. Never set this on real data. */
  example?: boolean;
}

export interface AppState {
  schemaVersion: number;
  graphs: Graph[];
}

export interface PhotoRecord {
  id: string;
  mime: string;
  width: number;
  height: number;
  /** Present on project files. IndexedDB stores a Blob instead. */
  dataUrl?: string;
  blob?: Blob;
}
