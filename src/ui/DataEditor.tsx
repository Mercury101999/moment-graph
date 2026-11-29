import { useState } from "react";
import { CHART_TYPES } from "../model/types";
import type { ChartType, Graph } from "../model/types";
import { addSeries, removePoint, removeSeries, updatePoint, updateSeries, upsertPoint } from "../model/edit";
import { seriesToCsv } from "../model/csv";
import { todayISO } from "../model/dates";
import { themes } from "../theme/themes";

interface DataEditorProps {
  graph: Graph;
  palette: string[];
  onChange: (graph: Graph, coalesce?: string) => void;
  onImport: (text: string) => Promise<void>;
}

export function DataEditor({ graph, palette, onChange, onImport }: DataEditorProps) {
  const [draftDate, setDraftDate] = useState(todayISO());
  const [draftSeries, setDraftSeries] = useState(graph.series[0]?.id ?? "");
  const [draftValue, setDraftValue] = useState("");
  const [draftNote, setDraftNote] = useState("");
  const [error, setError] = useState("");
  const seriesId = graph.series.some((series) => series.id === draftSeries) ? draftSeries : (graph.series[0]?.id ?? "");

  const rows = graph.series
    .flatMap((series) => series.points.map((point) => ({ series, point })))
    .sort((a, b) => a.point.date.localeCompare(b.point.date) || a.series.name.localeCompare(b.series.name));

  return (
    <section className="creator" data-testid="creator-tools">
      <div className="creator-head">
        <label>
          Chart
          <select
            data-testid="chart-type"
            value={graph.chartType}
            onChange={(event) => onChange({ ...graph, chartType: event.target.value as ChartType, updatedAt: new Date().toISOString() })}
          >
            {CHART_TYPES.map((type) => (
              <option key={type} value={type}>
                {type === "donut" ? "Donut" : type[0].toUpperCase() + type.slice(1)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Theme
          <select data-testid="theme-select" value={graph.themeId} onChange={(event) => onChange({ ...graph, themeId: event.target.value, updatedAt: new Date().toISOString() })}>
            {themes.map((theme) => (
              <option key={theme.id} value={theme.id}>
                {theme.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="series-block">
        <div className="row-head">
          <h3>Series</h3>
          <button type="button" data-testid="add-series" onClick={() => onChange(addSeries(graph, palette))}>
            Add series
          </button>
        </div>
        {graph.series.length === 0 && <p className="muted">Add a series, then give it dates.</p>}
        {graph.series.map((series) => (
          <div key={series.id} className="series-row" data-testid="series-row">
            <input
              data-testid="series-name"
              aria-label={`Name of ${series.name}`}
              value={series.name}
              onChange={(event) => onChange(updateSeries(graph, series.id, { name: event.target.value }), `series-${series.id}`)}
            />
            <input
              data-testid="series-color"
              aria-label={`Color of ${series.name}`}
              type="color"
              value={toColor(series.color)}
              onChange={(event) => onChange(updateSeries(graph, series.id, { color: event.target.value }), `color-${series.id}`)}
            />
            <input
              data-testid="series-unit"
              aria-label={`Unit of ${series.name}`}
              placeholder="unit"
              value={series.unit ?? ""}
              onChange={(event) => onChange(updateSeries(graph, series.id, { unit: event.target.value }), `unit-${series.id}`)}
            />
            <button type="button" className="text-chip danger" onClick={() => onChange(removeSeries(graph, series.id))}>
              Remove
            </button>
          </div>
        ))}
      </div>

      <div className="points-block">
        <h3>Points</h3>
        <form
          className="point-form"
          onSubmit={(event) => {
            event.preventDefault();
            const value = Number(draftValue);
            if (!seriesId || !draftDate || Number.isNaN(value)) return;
            onChange(upsertPoint(graph, seriesId, { date: draftDate, value, note: draftNote.trim() || undefined }));
            setDraftValue("");
            setDraftNote("");
          }}
        >
          <input data-testid="draft-date" type="date" value={draftDate} onChange={(event) => setDraftDate(event.target.value)} required />
          <select
            data-testid="draft-series"
            value={seriesId}
            onChange={(event) => setDraftSeries(event.target.value)}
            disabled={graph.series.length === 0}
          >
            {graph.series.map((series) => (
              <option key={series.id} value={series.id}>
                {series.name}
              </option>
            ))}
          </select>
          <input
            data-testid="draft-value"
            inputMode="decimal"
            placeholder="Value"
            value={draftValue}
            onChange={(event) => setDraftValue(event.target.value)}
            required
          />
          <input data-testid="draft-note" placeholder="Note" value={draftNote} onChange={(event) => setDraftNote(event.target.value)} />
          <button data-testid="add-point" type="submit" disabled={graph.series.length === 0}>
            Add point
          </button>
        </form>
        <div className="point-table">
          {rows.map(({ series, point }) => (
            <div key={point.id} className="point-row" data-testid="point-row" data-point-id={point.id}>
              <input
                type="date"
                aria-label="Date"
                value={point.date}
                onChange={(event) => onChange(updatePoint(graph, series.id, point.id, { date: event.target.value }), `date-${point.id}`)}
              />
              <span>{series.name}</span>
              <input
                aria-label={`Value on ${point.date}`}
                inputMode="decimal"
                value={String(point.value)}
                onChange={(event) => {
                  const value = Number(event.target.value);
                  if (event.target.value.trim() === "" || Number.isNaN(value)) return;
                  onChange(updatePoint(graph, series.id, point.id, { value }), `value-${point.id}`);
                }}
              />
              <button type="button" aria-label={`Delete ${point.date}`} onClick={() => onChange(removePoint(graph, series.id, point.id))}>
                Delete
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="io-row">
        <button
          type="button"
          onClick={() => download(`${slug(graph.name)}.csv`, seriesToCsv(graph.series), "text/csv")}
        >
          Export CSV
        </button>
        <label className="file-btn">
          Import CSV
          <input
            data-testid="csv-import"
            type="file"
            accept=".csv,text/csv"
            onChange={async (event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              try {
                setError("");
                await onImport(await file.text());
              } catch (err) {
                setError(err instanceof Error ? err.message : "Could not import that CSV.");
              }
            }}
          />
        </label>
      </div>
      {error && (
        <p className="form-error" data-testid="csv-error">
          {error}
        </p>
      )}
      <p className="muted fine">
        CSV accepts a long file (<code>date,series,value,note</code>) or a wide sheet (a date column, then one column per series).
        Dates can be <code>YYYY-MM-DD</code> or <code>M/D/YYYY</code>.
      </p>
    </section>
  );
}

function toColor(value: string): string {
  return /^#[0-9a-fA-F]{6}$/.test(value) ? value : "#f0b14a";
}

function slug(name: string): string {
  const cleaned = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return cleaned || "moment-graph";
}

function download(filename: string, text: string, type: string) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
