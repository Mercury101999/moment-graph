import { addDays, todayISO } from "./dates";
import type { Bubble, ChartType, Graph, Marker, MarkerShape, Point, RangePreset, Series } from "./types";

export function uid(prefix = "id"): string {
  const rand = crypto.randomUUID();
  return `${prefix}_${rand}`;
}

function touch(graph: Graph, now = new Date().toISOString()): Graph {
  return { ...graph, updatedAt: now };
}

export function blankGraph(now = new Date()): Graph {
  const iso = now.toISOString();
  return {
    id: uid("graph"),
    name: "Untitled graph",
    chartType: "line",
    themeId: "hearth",
    createdAt: iso,
    updatedAt: iso,
    series: [],
    markers: [],
    range: "ALL",
  };
}

export function addSeries(graph: Graph, palette: string[]): Graph {
  const index = graph.series.length;
  const series: Series = {
    id: uid("series"),
    name: index === 0 ? "Series" : `Series ${index + 1}`,
    color: palette[index % palette.length] ?? "#f0b14a",
    visible: true,
    points: [],
  };
  return touch({ ...graph, series: [...graph.series, series] });
}

export function updateSeries(graph: Graph, seriesId: string, patch: Partial<Pick<Series, "name" | "color" | "unit" | "visible">>): Graph {
  return touch({
    ...graph,
    series: graph.series.map((series) => (series.id === seriesId ? { ...series, ...patch } : series)),
  });
}

export function removeSeries(graph: Graph, seriesId: string): Graph {
  return touch({
    ...graph,
    series: graph.series.filter((series) => series.id !== seriesId),
    markers: graph.markers.filter((marker) => marker.seriesId !== seriesId),
  });
}

export function upsertPoint(graph: Graph, seriesId: string, input: { date: string; value: number; note?: string }): Graph {
  return touch({
    ...graph,
    series: graph.series.map((series) => {
      if (series.id !== seriesId) return series;
      const existing = series.points.find((point) => point.date === input.date);
      const point: Point = existing
        ? { ...existing, value: input.value, ...(input.note ? { note: input.note } : { note: input.note }) }
        : { id: uid("pt"), date: input.date, value: input.value, ...(input.note ? { note: input.note } : {}) };
      if (!point.note) delete point.note;
      const points = [...series.points.filter((item) => item.date !== input.date), point].sort((a, b) =>
        a.date.localeCompare(b.date),
      );
      return { ...series, points };
    }),
  });
}

export function updatePoint(
  graph: Graph,
  seriesId: string,
  pointId: string,
  patch: Partial<Pick<Point, "date" | "value" | "note">>,
): Graph {
  let removedId: string | null = null;
  const series = graph.series.map((item) => {
    if (item.id !== seriesId) return item;
    const points = item.points.map((point) => {
      if (point.id !== pointId) return point;
      const next: Point = { ...point, ...patch };
      if (!next.note) delete next.note;
      return next;
    });
    const target = points.find((point) => point.id === pointId);
    if (!target) return { ...item, points };
    const clash = points.find((point) => point.date === target.date && point.id !== pointId);
    if (!clash) {
      return { ...item, points: [...points].sort((a, b) => a.date.localeCompare(b.date)) };
    }
    removedId = clash.id;
    return {
      ...item,
      points: points.filter((point) => point.id !== clash.id).sort((a, b) => a.date.localeCompare(b.date)),
    };
  });
  const markers = graph.markers
    .map((marker) => (removedId && marker.pointId === removedId ? { ...marker, pointId } : marker))
    .filter((marker, index, list) => list.findIndex((item) => item.seriesId === marker.seriesId && item.pointId === marker.pointId) === index);
  return touch({ ...graph, series, markers });
}

export function removePoint(graph: Graph, seriesId: string, pointId: string): Graph {
  return touch({
    ...graph,
    series: graph.series.map((series) =>
      series.id === seriesId ? { ...series, points: series.points.filter((point) => point.id !== pointId) } : series,
    ),
    markers: graph.markers.filter((marker) => marker.pointId !== pointId),
  });
}

export function movePoint(graph: Graph, fromSeriesId: string, pointId: string, toSeriesId: string): Graph {
  if (fromSeriesId === toSeriesId) return graph;
  const from = graph.series.find((series) => series.id === fromSeriesId);
  const point = from?.points.find((item) => item.id === pointId);
  if (!from || !point) return graph;
  const without = removePoint(graph, fromSeriesId, pointId);
  const restoredMarkers = graph.markers.filter((marker) => marker.pointId === pointId && marker.seriesId === fromSeriesId);
  const next = upsertPoint(without, toSeriesId, { date: point.date, value: point.value, note: point.note });
  const destination = next.series.find((series) => series.id === toSeriesId);
  const landed = destination?.points.find((item) => item.date === point.date);
  if (!landed) return next;
  return {
    ...next,
    markers: [
      ...next.markers,
      ...restoredMarkers.map((marker) => ({ ...marker, seriesId: toSeriesId, pointId: landed.id })),
    ],
  };
}

export function defaultBubble(partial?: Partial<Bubble>): Bubble {
  return {
    title: "New moment",
    body: "",
    photoIds: [],
    shape: "rounded",
    size: "m",
    background: "#171c36",
    border: "#e3b15a",
    textColor: "#f4efe4",
    opacity: 0.92,
    dx: 0,
    dy: 0,
    ...partial,
  };
}

export function createMarker(seriesId: string, pointId: string, color: string, bubble?: Partial<Bubble>): Marker {
  return {
    id: uid("mk"),
    seriesId,
    pointId,
    shape: "dot",
    color,
    size: 16,
    bubble: defaultBubble(bubble),
  };
}

export function addMarker(graph: Graph, marker: Marker): Graph {
  const without = graph.markers.filter((item) => !(item.seriesId === marker.seriesId && item.pointId === marker.pointId));
  return touch({ ...graph, markers: [...without, marker] });
}

export function updateMarker(graph: Graph, markerId: string, patch: Partial<Omit<Marker, "id" | "bubble">> & { bubble?: Partial<Bubble> }): Graph {
  return touch({
    ...graph,
    markers: graph.markers.map((marker) => {
      if (marker.id !== markerId) return marker;
      const { bubble, ...rest } = patch;
      return { ...marker, ...rest, bubble: bubble ? { ...marker.bubble, ...bubble } : marker.bubble };
    }),
  });
}

export function removeMarker(graph: Graph, markerId: string): Graph {
  return touch({ ...graph, markers: graph.markers.filter((marker) => marker.id !== markerId) });
}

export function setChartType(graph: Graph, chartType: ChartType): Graph {
  return touch({ ...graph, chartType });
}

export function setTheme(graph: Graph, themeId: string): Graph {
  return touch({ ...graph, themeId });
}

export function setRange(graph: Graph, range: RangePreset, custom?: { from?: string; to?: string }): Graph {
  return touch({
    ...graph,
    range,
    ...(custom?.from ? { customFrom: custom.from } : { customFrom: graph.customFrom }),
    ...(custom?.to ? { customTo: custom.to } : { customTo: graph.customTo }),
  });
}

export function renameGraph(graph: Graph, name: string): Graph {
  return touch({ ...graph, name });
}

export interface PhotoRemap {
  from: string;
  to: string;
}

/** Deep copy with fresh ids. Caller copies photo blobs using `photos`. */
export function duplicateGraph(graph: Graph, name?: string): { graph: Graph; photos: PhotoRemap[] } {
  const seriesId = new Map<string, string>();
  const pointId = new Map<string, string>();
  const photoId = new Map<string, string>();
  const series = graph.series.map((item) => {
    const nextSeries = uid("series");
    seriesId.set(item.id, nextSeries);
    return {
      ...item,
      id: nextSeries,
      points: item.points.map((point) => {
        const nextPoint = uid("pt");
        pointId.set(point.id, nextPoint);
        return { ...point, id: nextPoint };
      }),
    };
  });
  const markers = graph.markers.map((marker) => {
    const photoIds = marker.bubble.photoIds.map((id) => {
      const existing = photoId.get(id);
      if (existing) return existing;
      const next = uid("photo");
      photoId.set(id, next);
      return next;
    });
    return {
      ...marker,
      id: uid("mk"),
      seriesId: seriesId.get(marker.seriesId) ?? marker.seriesId,
      pointId: pointId.get(marker.pointId) ?? marker.pointId,
      bubble: { ...marker.bubble, photoIds },
    };
  });
  const now = new Date().toISOString();
  return {
    graph: {
      ...graph,
      id: uid("graph"),
      name: name ?? `${graph.name} (copy)`,
      createdAt: now,
      updatedAt: now,
      series,
      markers,
    },
    photos: [...photoId.entries()].map(([from, to]) => ({ from, to })),
  };
}

export function nextDraftDate(graph: Graph, today = todayISO()): string {
  const dates = graph.series.flatMap((series) => series.points.map((point) => point.date)).sort();
  let date = dates.length ? addDays(dates[dates.length - 1] ?? today, 30) : today;
  const used = new Set(dates);
  while (used.has(date)) date = addDays(date, 1);
  return date;
}

/**
 * Replace points for every series named in `drafts`. Dates that already exist keep their ids,
 * so markers stay attached. Series absent from the file are left alone.
 */
export function applyDraftSeries(
  graph: Graph,
  drafts: { name: string; points: { date: string; value: number; note?: string }[] }[],
  palette: string[],
): Graph {
  let series = graph.series.map((item) => ({ ...item, points: [...item.points] }));
  const markers = [...graph.markers];
  drafts.forEach((draft, draftIndex) => {
    const name = draft.name.trim();
    let target = series.find((item) => item.name.toLowerCase() === name.toLowerCase());
    if (!target) {
      target = {
        id: uid("series"),
        name,
        color: palette[(series.length + draftIndex) % palette.length] ?? "#f0b14a",
        visible: true,
        points: [],
      };
      series = [...series, target];
    }
    const byDate = new Map(target.points.map((point) => [point.date, point]));
    const nextPoints: Point[] = draft.points.map((point) => {
      const existing = byDate.get(point.date);
      if (existing) {
        const updated: Point = { ...existing, value: point.value };
        if (point.note) updated.note = point.note;
        else delete updated.note;
        return updated;
      }
      return { id: uid("pt"), date: point.date, value: point.value, ...(point.note ? { note: point.note } : {}) };
    });
    nextPoints.sort((a, b) => a.date.localeCompare(b.date));
    const kept = new Set(nextPoints.map((point) => point.id));
    const dropped = new Set(target.points.filter((point) => !kept.has(point.id)).map((point) => point.id));
    series = series.map((item) => (item.id === target?.id ? { ...item, name, points: nextPoints } : item));
    for (let i = markers.length - 1; i >= 0; i -= 1) {
      if (markers[i]?.seriesId === target.id && dropped.has(markers[i]?.pointId ?? "")) markers.splice(i, 1);
    }
  });
  return touch({ ...graph, series, markers });
}

export function setMarkerShape(graph: Graph, markerId: string, shape: MarkerShape): Graph {
  return updateMarker(graph, markerId, { shape });
}
