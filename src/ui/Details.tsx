import { MARKER_SHAPES, BUBBLE_SHAPES, type BubbleShape, type Graph, type Marker } from "../model/types";
import { formatLong, formatNumber } from "../model/dates";
import { renderRich } from "../lib/text";
import { ShapeIcon } from "../chart/shapes";
import { Photo } from "./Bubbles";

export interface PeriodDetails {
  label: string;
  date: string | null;
  rows: { name: string; color: string; value: number; unit?: string }[];
  marker: Marker | null;
}

interface DetailsProps {
  graph: Graph;
  period: PeriodDetails;
  selected: Marker | null;
  editing: boolean;
  onChange: (marker: Marker, coalesce?: string) => void;
  onDelete: (markerId: string) => void;
  onAddPhoto: (markerId: string, file: File) => void;
  onRemovePhoto: (markerId: string, photoId: string) => void;
}

export function Details({ graph, period, selected, editing, onChange, onDelete, onAddPhoto, onRemovePhoto }: DetailsProps) {
  const story = selected ?? period.marker;
  const point = story ? findPoint(graph, story) : null;
  const series = story ? graph.series.find((item) => item.id === story.seriesId) : undefined;
  const kicker = selected ? "Moment" : period.label;
  const title = story?.bubble.title || (period.date ? formatLong(period.date) : "Nothing in this range");

  return (
    <section className="details" data-testid="details">
      <p className="kicker" data-testid="details-kicker">
        {kicker}
      </p>
      <h2>{title}</h2>
      {period.date && !selected && <p className="muted">Nearest reading · {formatLong(period.date)}</p>}
      {point && series && (
        <p className="reading">
          <span className="swatch" style={{ background: series.color }} />
          {series.name}: {formatNumber(point.value)}
          {series.unit ? ` ${series.unit}` : ""} · {formatLong(point.date)}
        </p>
      )}
      {!selected && period.rows.length > 0 && (
        <ul className="reading-list">
          {period.rows.map((row) => (
            <li key={row.name}>
              <span className="swatch" style={{ background: row.color }} />
              {row.name}: {formatNumber(row.value)}
              {row.unit ? ` ${row.unit}` : ""}
            </li>
          ))}
        </ul>
      )}
      {editing && selected && (
        <MarkerEditor
          marker={selected}
          onChange={onChange}
          onDelete={onDelete}
          onAddPhoto={onAddPhoto}
          onRemovePhoto={onRemovePhoto}
        />
      )}
      {story && <div className="story" dangerouslySetInnerHTML={{ __html: renderRich(story.bubble.body) }} />}
      {story && story.bubble.photoIds.length > 0 && (
        <div className="thumbs thumbs-lg">
          {story.bubble.photoIds.map((id) => (
            <Photo key={id} id={id} />
          ))}
        </div>
      )}
      {!story && !period.date && <p className="muted">Add points, or open a moment, and the write-up will land here.</p>}
    </section>
  );
}

function MarkerEditor({
  marker,
  onChange,
  onDelete,
  onAddPhoto,
  onRemovePhoto,
}: {
  marker: Marker;
  onChange: (marker: Marker, coalesce?: string) => void;
  onDelete: (markerId: string) => void;
  onAddPhoto: (markerId: string, file: File) => void;
  onRemovePhoto: (markerId: string, photoId: string) => void;
}) {
  const bubble = marker.bubble;
  return (
    <div className="editor">
      <div className="shape-row" role="group" aria-label="Marker shape">
        {MARKER_SHAPES.map((shape) => (
          <button
            key={shape}
            type="button"
            className="shape-btn"
            data-testid={`marker-shape-${shape}`}
            aria-label={shape}
            aria-pressed={marker.shape === shape}
            onClick={() => onChange({ ...marker, shape })}
          >
            <ShapeIcon shape={shape} color={marker.color} />
          </button>
        ))}
      </div>
      <div className="editor-grid">
        <label>
          Marker color
          <input type="color" value={toColor(marker.color)} onChange={(event) => onChange({ ...marker, color: event.target.value }, "marker-color")} />
        </label>
        <label>
          Size
          <input
            type="range"
            min={8}
            max={32}
            value={marker.size}
            onChange={(event) => onChange({ ...marker, size: Number(event.target.value) }, "marker-size")}
          />
        </label>
      </div>
      <label>
        Title
        <input
          data-testid="bubble-title"
          value={bubble.title}
          onChange={(event) => onChange({ ...marker, bubble: { ...bubble, title: event.target.value } }, "bubble-title")}
        />
      </label>
      <label>
        Write-up
        <textarea
          data-testid="bubble-body"
          rows={4}
          value={bubble.body}
          placeholder="**Bold**, *italic*, and line breaks."
          onChange={(event) => onChange({ ...marker, bubble: { ...bubble, body: event.target.value } }, "bubble-body")}
        />
      </label>
      <div className="shape-row" role="group" aria-label="Bubble shape">
        {BUBBLE_SHAPES.map((shape) => (
          <button
            key={shape}
            type="button"
            className="text-chip"
            aria-pressed={bubble.shape === shape}
            onClick={() => onChange({ ...marker, bubble: { ...bubble, shape: shape as BubbleShape } })}
          >
            {shape}
          </button>
        ))}
      </div>
      <div className="editor-grid">
        <label>
          Bubble size
          <select
            value={bubble.size}
            onChange={(event) => onChange({ ...marker, bubble: { ...bubble, size: event.target.value as Marker["bubble"]["size"] } })}
          >
            <option value="s">Small</option>
            <option value="m">Medium</option>
            <option value="l">Large</option>
          </select>
        </label>
        <label>
          Glass
          <input
            type="range"
            min={45}
            max={100}
            value={Math.round(bubble.opacity * 100)}
            onChange={(event) =>
              onChange({ ...marker, bubble: { ...bubble, opacity: Number(event.target.value) / 100 } }, "bubble-opacity")
            }
          />
        </label>
        <label>
          Fill
          <input
            type="color"
            value={toColor(bubble.background)}
            onChange={(event) => onChange({ ...marker, bubble: { ...bubble, background: event.target.value } }, "bubble-bg")}
          />
        </label>
        <label>
          Border
          <input
            type="color"
            value={toColor(bubble.border)}
            onChange={(event) => onChange({ ...marker, bubble: { ...bubble, border: event.target.value } }, "bubble-border")}
          />
        </label>
      </div>
      <div className="photo-row">
        <label className="file-btn">
          Add photo
          <input
            data-testid="photo-input"
            type="file"
            accept="image/*"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) onAddPhoto(marker.id, file);
            }}
          />
        </label>
        {bubble.photoIds.map((id) => (
          <button key={id} type="button" className="text-chip" onClick={() => onRemovePhoto(marker.id, id)}>
            Remove photo
          </button>
        ))}
        <button type="button" className="text-chip danger" onClick={() => onDelete(marker.id)}>
          Delete moment
        </button>
      </div>
    </div>
  );
}

function findPoint(graph: Graph, marker: Marker) {
  return graph.series.find((series) => series.id === marker.seriesId)?.points.find((point) => point.id === marker.pointId) ?? null;
}

function toColor(value: string): string {
  return /^#[0-9a-fA-F]{6}$/.test(value) ? value : "#f0b14a";
}
