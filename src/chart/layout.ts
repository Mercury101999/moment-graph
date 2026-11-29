import { dateNumber, formatNumber, formatTick, addDays } from "../model/dates";
import { isProjectionDate, lineSegments } from "../model/projection";
import { describeRange, inWindow, nearestTo } from "../model/range";
import type { ChartType, Graph, Marker } from "../model/types";

export interface PlotBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface PlacedPoint {
  seriesId: string;
  pointId: string;
  date: string;
  value: number;
  x: number;
  y: number;
  projection: boolean;
  color: string;
}

export interface PlacedSegment {
  seriesId: string;
  color: string;
  dashed: boolean;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface PlacedArea {
  seriesId: string;
  color: string;
  d: string;
}

export interface PlacedBar {
  seriesId: string;
  pointId: string;
  date: string;
  value: number;
  color: string;
  projection: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PlacedSlice {
  seriesId: string;
  name: string;
  value: number;
  color: string;
  start: number;
  end: number;
  percent: number;
}

export interface ChartLayout {
  kind: ChartType;
  plot: PlotBox;
  points: PlacedPoint[];
  segments: PlacedSegment[];
  areas: PlacedArea[];
  bars: PlacedBar[];
  slices: PlacedSlice[];
  xTicks: { x: number; label: string }[];
  yTicks: { y: number; label: string }[];
  empty: string | null;
  hasProjection: boolean;
  donut: { cx: number; cy: number; outer: number; inner: number; date: string | null };
}

function niceStep(rough: number): number {
  if (!(rough > 0) || !Number.isFinite(rough)) return 1;
  const pow = 10 ** Math.floor(Math.log10(rough));
  const n = rough / pow;
  const nice = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return nice * pow;
}

function valueDomain(values: number[], includeZero: boolean): { min: number; max: number } {
  if (values.length === 0) return { min: 0, max: 1 };
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (includeZero) {
    min = Math.min(0, min);
    max = Math.max(0, max);
  }
  if (min === max) {
    const pad = Math.abs(min) * 0.25 || 1;
    return { min: min - pad, max: max + pad };
  }
  const pad = (max - min) * 0.12;
  return { min: min - pad, max: max + pad };
}

function valueTicks(min: number, max: number): number[] {
  const step = niceStep((max - min) / 4);
  const start = Math.ceil((min - step * 1e-6) / step) * step;
  const ticks: number[] = [];
  for (let i = 0; i < 8; i += 1) {
    const value = start + i * step;
    if (value > max + step * 1e-6) break;
    if (value >= min - step * 1e-6) ticks.push(Number(value.toPrecision(12)));
  }
  return ticks;
}

function fromDateNumber(n: number): string {
  return new Date(n * 86_400_000).toISOString().slice(0, 10);
}

export function layoutChart(graph: Graph, today: string, width: number, height: number, focusDate?: string | null): ChartLayout {
  const plot: PlotBox = {
    left: 52,
    top: 16,
    width: Math.max(10, width - 68),
    height: Math.max(10, height - 48),
  };
  const visible = graph.series.filter((series) => series.visible);
  const window = describeRange(graph.range, today, { from: graph.customFrom, to: graph.customTo }, datesIn(graph));
  const emptyBase: ChartLayout = {
    kind: graph.chartType,
    plot,
    points: [],
    segments: [],
    areas: [],
    bars: [],
    slices: [],
    xTicks: [],
    yTicks: [],
    empty: visible.length === 0 ? "Turn a series on to draw it." : "Add a few dates to draw this graph.",
    hasProjection: false,
    donut: { cx: width / 2, cy: height / 2, outer: 0, inner: 0, date: null },
  };
  if (width < 20 || height < 20) return { ...emptyBase, empty: null };

  if (graph.chartType === "donut") {
    return layoutDonut(visible, window, width, height, today, focusDate, emptyBase);
  }

  const rows = visible.flatMap((series) =>
    series.points
      .filter((point) => inWindow(point.date, window))
      .map((point) => ({ series, point })),
  );
  if (rows.length === 0) return emptyBase;

  let from = window.from;
  let to = window.to;
  if (from === to) {
    from = addDays(from, -1);
    to = addDays(to, 1);
  }
  const includeZero = graph.chartType === "bar";
  const domain = valueDomain(rows.map((row) => row.point.value), includeZero);
  const yTicks = valueTicks(domain.min, domain.max).map((value) => ({
    y: yAt(value, domain, plot),
    label: formatNumber(value),
  }));
  const xTicks = timeTicks(from, to, plot);

  const xAtDate = (date: string) => xAt(date, from, to, plot);
  const points: PlacedPoint[] = rows.map(({ series, point }) => ({
    seriesId: series.id,
    pointId: point.id,
    date: point.date,
    value: point.value,
    x: xAtDate(point.date),
    y: yAt(point.value, domain, plot),
    projection: isProjectionDate(point.date, today),
    color: series.color,
  }));

  const segments: PlacedSegment[] = [];
  const areas: PlacedArea[] = [];
  for (const series of visible) {
    const pts = points.filter((point) => point.seriesId === series.id).sort((a, b) => a.date.localeCompare(b.date));
    const source = series.points.filter((point) => inWindow(point.date, window));
    for (const segment of lineSegments(source, today)) {
      const fromPoint = pts.find((point) => point.pointId === segment.from.id);
      const toPoint = pts.find((point) => point.pointId === segment.to.id);
      if (!fromPoint || !toPoint) continue;
      segments.push({
        seriesId: series.id,
        color: series.color,
        dashed: segment.dashed,
        x1: fromPoint.x,
        y1: fromPoint.y,
        x2: toPoint.x,
        y2: toPoint.y,
      });
    }
    if (graph.chartType === "area" && pts.length > 0) {
      const base = plot.top + plot.height;
      const head = pts[0];
      const tail = pts[pts.length - 1];
      if (head && tail) {
        const d = `M ${head.x} ${base} ${pts.map((point) => `L ${point.x} ${point.y}`).join(" ")} L ${tail.x} ${base} Z`;
        areas.push({ seriesId: series.id, color: series.color, d });
      }
    }
  }

  const bars = graph.chartType === "bar" ? layoutBars(points, visible.map((series) => series.id), plot) : [];

  return {
    ...emptyBase,
    empty: null,
    points,
    segments,
    areas,
    bars,
    xTicks,
    yTicks,
    hasProjection: points.some((point) => point.projection),
  };
}

function datesIn(graph: Graph): string[] {
  return graph.series.flatMap((series) => series.points.map((point) => point.date));
}

function xAt(date: string, from: string, to: string, plot: PlotBox): number {
  const span = Math.max(1, dateNumber(to) - dateNumber(from));
  return plot.left + ((dateNumber(date) - dateNumber(from)) / span) * plot.width;
}

function yAt(value: number, domain: { min: number; max: number }, plot: PlotBox): number {
  const span = domain.max - domain.min || 1;
  return plot.top + plot.height - ((value - domain.min) / span) * plot.height;
}

function timeTicks(from: string, to: string, plot: PlotBox): { x: number; label: string }[] {
  const start = dateNumber(from);
  const end = dateNumber(to);
  const span = Math.max(1, end - start);
  const step = Math.max(1, Math.round(span / 5));
  const ticks: { x: number; label: string }[] = [];
  for (let n = start; n <= end; n += step) {
    const date = fromDateNumber(n);
    ticks.push({ x: xAt(date, from, to, plot), label: formatTick(date, span) });
  }
  const last = fromDateNumber(end);
  const lastTick = ticks[ticks.length - 1];
  if (!lastTick || lastTick.label !== formatTick(last, span)) {
    ticks.push({ x: xAt(last, from, to, plot), label: formatTick(last, span) });
  }
  return ticks;
}

function layoutBars(points: PlacedPoint[], seriesIds: string[], plot: PlotBox): PlacedBar[] {
  const dates = [...new Set(points.map((point) => point.date))].sort();
  if (dates.length === 0) return [];
  const band = plot.width / dates.length;
  const gap = Math.min(8, band * 0.18);
  const inner = Math.max(1, band - gap);
  const barWidth = inner / seriesIds.length;
  return points.map((point) => {
    const dateIndex = dates.indexOf(point.date);
    const seriesIndex = Math.max(0, seriesIds.indexOf(point.seriesId));
    const x = plot.left + dateIndex * band + gap / 2 + seriesIndex * barWidth;
    const base = plot.top + plot.height;
    const y = Math.min(point.y, base);
    const height = Math.max(1, Math.abs(base - point.y));
    return {
      seriesId: point.seriesId,
      pointId: point.pointId,
      date: point.date,
      value: point.value,
      color: point.color,
      projection: point.projection,
      x,
      y: point.value >= 0 ? y : base,
      width: Math.max(1, barWidth - 2),
      height,
    };
  });
}

function layoutDonut(
  visible: Graph["series"],
  window: ReturnType<typeof describeRange>,
  width: number,
  height: number,
  today: string,
  focusDate: string | null | undefined,
  emptyBase: ChartLayout,
): ChartLayout {
  const inRange = visible.flatMap((series) => series.points.filter((point) => inWindow(point.date, window)));
  if (inRange.length === 0) return emptyBase;
  const dates = inRange.map((point) => point.date);
  const chosen = focusDate ? nearestTo(dates.map((date) => ({ date })), focusDate)?.date : [...dates].sort().at(-1);
  if (!chosen) return emptyBase;
  const slices: PlacedSlice[] = [];
  for (const series of visible) {
    const point = series.points.find((item) => item.date === chosen);
    if (!point || point.value <= 0) continue;
    slices.push({ seriesId: series.id, name: series.name, value: point.value, color: series.color, start: 0, end: 0, percent: 0 });
  }
  const total = slices.reduce((sum, slice) => sum + slice.value, 0);
  if (total <= 0) {
    return { ...emptyBase, empty: "No positive values at this moment.", donut: { ...emptyBase.donut, date: chosen } };
  }
  let angle = -Math.PI / 2;
  for (const slice of slices) {
    const sweep = (slice.value / total) * Math.PI * 2;
    slice.start = angle;
    slice.end = angle + sweep;
    slice.percent = slice.value / total;
    angle += sweep;
  }
  const radius = Math.min(width, height) * 0.32;
  return {
    ...emptyBase,
    empty: null,
    slices,
    hasProjection: isProjectionDate(chosen, today),
    donut: { cx: width / 2, cy: height / 2 + 4, outer: radius, inner: radius * 0.58, date: chosen },
  };
}

export function markerAt(points: PlacedPoint[], marker: Marker): PlacedPoint | undefined {
  return points.find((point) => point.seriesId === marker.seriesId && point.pointId === marker.pointId);
}

export function slicePath(cx: number, cy: number, outer: number, inner: number, start: number, end: number): string {
  const large = end - start > Math.PI ? 1 : 0;
  const p = (radius: number, angle: number) => [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius];
  const [x1, y1] = p(outer, start);
  const [x2, y2] = p(outer, end);
  const [x3, y3] = p(inner, end);
  const [x4, y4] = p(inner, start);
  return `M ${x1} ${y1} A ${outer} ${outer} 0 ${large} 1 ${x2} ${y2} L ${x3} ${y3} A ${inner} ${inner} 0 ${large} 0 ${x4} ${y4} Z`;
}
