import { useCallback, useEffect, useRef, useState } from "react";
import { ChartView } from "../chart/ChartView";
import { todayISO } from "../model/dates";
import {
  addMarker,
  createMarker,
  removeMarker,
  renameGraph,
  setRange,
  updateMarker,
  updateSeries,
} from "../model/edit";
import { canRedo, canUndo, createHistory, pushHistory, redo, undo, type History } from "../model/history";
import { describeRange, inWindow, nearestTo } from "../model/range";
import { RANGE_PRESETS, type Graph, type RangePreset } from "../model/types";
import { themeById } from "../theme/themes";
import { useLibrary } from "../state/library";
import { BubbleLayer, laneHeightFor, useConnectors } from "./Bubbles";
import { DataEditor } from "./DataEditor";
import { Details, type PeriodDetails } from "./Details";

const RANGE_LABEL: Record<RangePreset, string> = {
  "1M": "1M",
  "1Y": "1Y",
  "2Y": "2Y",
  "5Y": "5Y",
  ALL: "All",
  CUSTOM: "Custom",
};

export function GraphScreen({ id }: { id: string }) {
  const library = useLibrary();
  const graph = library.graphs.find((item) => item.id === id);
  if (!graph) {
    return (
      <div className="shell">
        <p>This graph is not on this device.</p>
        <a href="#/">Back to graphs</a>
      </div>
    );
  }
  return <GraphEditor key={graph.id} initial={graph} />;
}

function GraphEditor({ initial }: { initial: Graph }) {
  const library = useLibrary();
  const [hist, setHist] = useState<History<Graph>>(() => createHistory(initial));
  const [mode, setMode] = useState<"creator" | "view">("creator");
  const [openIds, setOpenIds] = useState<string[]>([]);
  const [showAll, setShowAll] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [stageWidth, setStageWidth] = useState(360);
  const stageRef = useRef<HTMLDivElement>(null);
  const presentRef = useRef(hist.present);
  const originRef = useRef<Graph | null>(null);
  const pendingRef = useRef<Graph | null>(null);
  const coalesce = useRef<{ key: string; at: number } | null>(null);
  const modeRef = useRef(mode);
  presentRef.current = hist.present;
  modeRef.current = mode;
  const present = hist.present;
  const today = todayISO();
  const theme = themeById(present.themeId);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const apply = () => setStageWidth(el.clientWidth || 360);
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const onLayout = useCallback(() => setTick((n) => n + 1), []);

  function apply(next: Graph, recordHistory: boolean, key?: string) {
    presentRef.current = next;
    setHist((current) => {
      if (!recordHistory) return { ...current, present: structuredClone(next) };
      const now = Date.now();
      if (key && coalesce.current?.key === key && now - coalesce.current.at < 700) {
        coalesce.current = { key, at: now };
        return { ...current, present: structuredClone(next) };
      }
      coalesce.current = key ? { key, at: now } : null;
      return pushHistory(current, next);
    });
    library.saveGraph(next);
  }

  function closeBubbles() {
    setOpenIds([]);
    setShowAll(false);
    setSelectedId(null);
  }

  function openMarker(id: string, solo: boolean) {
    setSelectedId(id);
    setShowAll(false);
    setOpenIds(solo ? [id] : (ids) => (ids.includes(id) ? ids : [...ids, id]));
  }

  function handlePoint(seriesId: string, pointId: string) {
    const existing = present.markers.find((marker) => marker.seriesId === seriesId && marker.pointId === pointId);
    if (existing) {
      openMarker(existing.id, true);
      return;
    }
    if (mode !== "creator") return;
    const series = present.series.find((item) => item.id === seriesId);
    const marker = createMarker(seriesId, pointId, series?.color ?? theme.accent, {
      background: theme.bubbleBg,
      border: theme.bubbleBorder,
      textColor: theme.bubbleText,
    });
    apply(addMarker(present, marker), true);
    setSelectedId(marker.id);
    setShowAll(false);
    setOpenIds([marker.id]);
  }

  function selectRange(preset: RangePreset) {
    const custom =
      preset === "CUSTOM"
        ? { from: present.customFrom ?? today, to: present.customTo ?? today }
        : undefined;
    apply(setRange(present, preset, custom), mode === "creator");
    closeBubbles();
  }

  function doUndo() {
    const next = undo(hist);
    if (next === hist) return;
    setHist(next);
    presentRef.current = next.present;
    library.saveGraph(next.present);
  }

  function doRedo() {
    const next = redo(hist);
    if (next === hist) return;
    setHist(next);
    presentRef.current = next.present;
    library.saveGraph(next.present);
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        closeBubbles();
        return;
      }
      if (mode !== "creator") return;
      const meta = event.metaKey || event.ctrlKey;
      if (!meta) return;
      const key = event.key.toLowerCase();
      if (key === "z" && !event.shiftKey) {
        event.preventDefault();
        doUndo();
      } else if ((key === "z" && event.shiftKey) || key === "y") {
        event.preventDefault();
        doRedo();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const selected = present.markers.find((marker) => marker.id === selectedId) ?? null;
  const period = buildPeriod(present, today);
  const focusDate = selected ? pointDate(present, selected.seriesId, selected.pointId) : null;
  const lane = openIds.length ? laneHeightFor(openIds.length, stageWidth) : 0;
  const layoutKey = `${tick}|${openIds.join(",")}|${present.markers.map((marker) => `${marker.id}:${marker.bubble.dx}:${marker.bubble.dy}:${marker.bubble.size}`).join("|")}|${lane}`;
  const lines = useConnectors(stageRef, layoutKey);

  function markerX(markerId: string): number | null {
    const stage = stageRef.current;
    if (!stage) return null;
    const anchor = stage.querySelector(`[data-marker-anchor="${CSS.escape(markerId)}"]`);
    if (!anchor) return null;
    const bounds = stage.getBoundingClientRect();
    const box = anchor.getBoundingClientRect();
    return box.left + box.width / 2 - bounds.left;
  }

  return (
    <div className="shell">
      <header className="topbar">
        <a className="back" href="#/">
          Graphs
        </a>
        {mode === "creator" ? (
          <input
            className="title-input"
            data-testid="graph-title"
            aria-label="Graph name"
            value={present.name}
            onChange={(event) => apply(renameGraph(present, event.target.value), true, "graph-name")}
          />
        ) : (
          <h1 className="title-input title-read" data-testid="graph-title">
            {present.name}
          </h1>
        )}
        <div className="top-actions">
          {mode === "creator" && (
            <>
              <button type="button" data-testid="undo" disabled={!canUndo(hist)} onClick={doUndo}>
                Undo
              </button>
              <button type="button" data-testid="redo" disabled={!canRedo(hist)} onClick={doRedo}>
                Redo
              </button>
            </>
          )}
          <div className="mode" role="group" aria-label="Mode">
            <button type="button" data-testid="mode-creator" aria-pressed={mode === "creator"} onClick={() => setMode("creator")}>
              Creator
            </button>
            <button type="button" data-testid="mode-view" aria-pressed={mode === "view"} onClick={() => setMode("view")}>
              View
            </button>
          </div>
        </div>
      </header>

      {present.example && <p className="example-flag">Fictional example. These numbers are not real statistics.</p>}

      <div className="range-bar">
        {RANGE_PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            data-testid={`range-${preset}`}
            aria-pressed={present.range === preset}
            onClick={() => selectRange(preset)}
          >
            {RANGE_LABEL[preset]}
          </button>
        ))}
        <button type="button" className="show-all" data-testid="show-all" aria-pressed={showAll} onClick={() => {
          if (showAll) closeBubbles();
          else {
            setShowAll(true);
            setOpenIds(present.markers.map((marker) => marker.id));
          }
        }}>
          {showAll ? "Hide all" : "Show all"}
        </button>
      </div>
      {present.range === "CUSTOM" && (
        <div className="custom-range">
          <label>
            From
            <input
              type="date"
              data-testid="range-custom-from"
              value={present.customFrom ?? today}
              onChange={(event) => apply(setRange(present, "CUSTOM", { from: event.target.value, to: present.customTo ?? today }), mode === "creator")}
            />
          </label>
          <label>
            To
            <input
              type="date"
              data-testid="range-custom-to"
              value={present.customTo ?? today}
              onChange={(event) => apply(setRange(present, "CUSTOM", { from: present.customFrom ?? today, to: event.target.value }), mode === "creator")}
            />
          </label>
        </div>
      )}

      <div
        className="stage"
        ref={stageRef}
        onClick={(event) => {
          const target = event.target instanceof Element ? event.target : null;
          if (!target || target.closest("[data-bubble], [data-marker-anchor], [data-testid='point-hit'], button, a, input, textarea, select")) return;
          closeBubbles();
        }}
      >
        <div className="bubble-lane" data-testid="bubble-stage" style={{ height: lane }} />
        <ChartView
          graph={present}
          today={today}
          focusDate={focusDate}
          selectedMarkerId={selectedId}
          onPoint={handlePoint}
          onToggleSeries={(seriesId) => {
            const series = present.series.find((item) => item.id === seriesId);
            if (!series) return;
            apply(updateSeries(present, seriesId, { visible: !series.visible }), mode === "creator");
          }}
          onBackground={closeBubbles}
          onLayout={onLayout}
        />
        <svg className="connectors" aria-hidden="true">
          {lines.map((line) => (
            <line
              key={line.id}
              data-testid="connector"
              data-marker={line.id}
              x1={line.x1}
              y1={line.y1}
              x2={line.x2}
              y2={line.y2}
              stroke="var(--accent)"
              strokeWidth={1.25}
              strokeLinecap="round"
            />
          ))}
        </svg>
        <BubbleLayer
          graph={present}
          openIds={openIds}
          stageWidth={stageWidth}
          markerX={markerX}
          onFocus={(markerId) => setSelectedId(markerId)}
          onDragStart={() => {
            originRef.current = structuredClone(presentRef.current);
          }}
          onDrag={(markerId, dx, dy) => {
            const next = updateMarker(presentRef.current, markerId, { bubble: { dx, dy } });
            presentRef.current = next;
            pendingRef.current = next;
            setHist((current) => ({ ...current, present: next }));
          }}
          onDragEnd={() => {
            const origin = originRef.current;
            const next = pendingRef.current ?? presentRef.current;
            originRef.current = null;
            pendingRef.current = null;
            library.saveGraph(next);
            setHist((current) => {
              if (modeRef.current !== "creator" || !origin || JSON.stringify(origin) === JSON.stringify(next)) {
                return { ...current, present: next };
              }
              const past = [...current.past, origin].slice(-current.limit);
              return { ...current, past, present: next, future: [] };
            });
          }}
        />
      </div>

      {present.markers.length > 0 && (
        <div className="moment-row">
          {present.markers.map((marker) => (
            <button key={marker.id} type="button" data-testid="moment-chip" aria-pressed={selectedId === marker.id} onClick={() => openMarker(marker.id, true)}>
              {marker.bubble.title || "Moment"}
            </button>
          ))}
        </div>
      )}

      <Details
        graph={present}
        period={period}
        selected={selected}
        editing={mode === "creator"}
        onChange={(marker, key) => {
          const { id, bubble, ...rest } = marker;
          apply(updateMarker(present, id, { ...rest, bubble }), true, key);
        }}
        onDelete={(markerId) => {
          apply(removeMarker(present, markerId), true);
          setOpenIds((ids) => ids.filter((id) => id !== markerId));
          setSelectedId((current) => (current === markerId ? null : current));
        }}
        onAddPhoto={(markerId, file) => {
          void library.addPhoto(file).then((photoId) => {
            const marker = presentRef.current.markers.find((item) => item.id === markerId);
            if (!marker) return;
            apply(
              updateMarker(presentRef.current, markerId, { bubble: { photoIds: [...marker.bubble.photoIds, photoId] } }),
              true,
            );
          });
        }}
        onRemovePhoto={(markerId, photoId) => {
          const marker = present.markers.find((item) => item.id === markerId);
          if (!marker) return;
          apply(
            updateMarker(present, markerId, { bubble: { photoIds: marker.bubble.photoIds.filter((id) => id !== photoId) } }),
            true,
          );
        }}
      />

      {mode === "creator" && (
        <DataEditor
          graph={present}
          palette={theme.series}
          onChange={(next, key) => apply(next, true, key)}
          onImport={async (text) => {
            const next = await library.importCsv(present, text);
            apply(next, true);
          }}
        />
      )}
      {present.chartType === "donut" && mode === "creator" && (
        <p className="muted fine">Switch to the line chart to drop a marker on a point. Donut shows the breakdown at one moment.</p>
      )}
    </div>
  );
}

function pointDate(graph: Graph, seriesId: string, pointId: string): string | null {
  return graph.series.find((series) => series.id === seriesId)?.points.find((point) => point.id === pointId)?.date ?? null;
}

function buildPeriod(graph: Graph, today: string): PeriodDetails {
  const dates = graph.series.flatMap((series) => series.points.map((point) => point.date));
  const window = describeRange(graph.range, today, { from: graph.customFrom, to: graph.customTo }, dates);
  const pool = graph.series
    .filter((series) => series.visible)
    .flatMap((series) => series.points.filter((point) => inWindow(point.date, window)).map((point) => ({ date: point.date })));
  const nearest = nearestTo(pool, window.anchor);
  const date = nearest?.date ?? null;
  const rows = date
    ? graph.series
        .filter((series) => series.visible)
        .flatMap((series) => {
          const point = series.points.find((item) => item.date === date);
          if (!point) return [];
          return [{ name: series.name, color: series.color, value: point.value, unit: series.unit }];
        })
    : [];
  const marker =
    (date &&
      graph.markers.find((item) => pointDate(graph, item.seriesId, item.pointId) === date)) ||
    null;
  return { label: window.label, date, rows, marker };
}
