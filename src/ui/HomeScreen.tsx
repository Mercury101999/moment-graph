import { useState } from "react";
import { formatLong } from "../model/dates";
import type { Graph, Series } from "../model/types";
import { parseProject } from "../model/project";
import { useLibrary } from "../state/library";

export function HomeScreen() {
  const library = useLibrary();
  const [confirm, setConfirm] = useState<Graph | null>(null);
  const [renameId, setRenameId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [importText, setImportText] = useState<string | null>(null);
  const [importError, setImportError] = useState("");
  const graphs = [...library.graphs].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  return (
    <div className="shell">
      <header className="home-head">
        <div className="brand">
          <Star />
          <div>
            <h1>Moment Graph</h1>
            <p>Stock-style graphs, with the story still attached to the line.</p>
          </div>
        </div>
        <div className="home-actions">
          <button
            type="button"
            className="primary"
            data-testid="create-graph"
            onClick={() => {
              const graph = library.createGraph();
              window.location.hash = `#/g/${graph.id}`;
            }}
          >
            New graph
          </button>
          <button
            type="button"
            data-testid="load-example"
            onClick={() => {
              const id = library.loadExample();
              window.location.hash = `#/g/${id}`;
            }}
          >
            Load example
          </button>
          <button type="button" onClick={() => void library.exportProject()}>
            Export
          </button>
          <label className="file-btn">
            Import
            <input
              data-testid="project-import"
              type="file"
              accept="application/json,.json"
              onChange={async (event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (!file) return;
                try {
                  const text = await file.text();
                  parseProject(text);
                  setImportError("");
                  setImportText(text);
                } catch (err) {
                  setImportError(err instanceof Error ? err.message : "Could not read that file.");
                }
              }}
            />
          </label>
        </div>
      </header>
      {importError && <p className="form-error">{importError}</p>}

      {graphs.length === 0 ? (
        <div className="empty-home">
          <p>No graphs yet.</p>
          <p className="muted">Create one, or load the fictional mineral example. Nothing leaves this browser.</p>
        </div>
      ) : (
        <ul className="graph-list">
          {graphs.map((graph) => (
            <li key={graph.id} className="graph-card" data-testid="graph-card">
              <a className="card-main" href={`#/g/${graph.id}`}>
                <Spark series={graph.series.find((series) => series.visible) ?? graph.series[0]} />
                <div>
                  <h2>{graph.name}</h2>
                  <p className="muted">
                    {graph.chartType === "donut" ? "Donut" : graph.chartType} · {graph.series.length} series · {graph.markers.length} moments
                    {graph.example ? " · fictional" : ""}
                  </p>
                  <p className="muted fine">Updated {formatLong(graph.updatedAt.slice(0, 10))}</p>
                </div>
              </a>
              <div className="card-actions">
                {renameId === graph.id ? (
                  <form
                    onSubmit={(event) => {
                      event.preventDefault();
                      library.saveGraph({ ...graph, name: renameValue.trim() || graph.name, updatedAt: new Date().toISOString() });
                      setRenameId(null);
                    }}
                  >
                    <input
                      data-testid="rename-input"
                      value={renameValue}
                      onChange={(event) => setRenameValue(event.target.value)}
                      aria-label={`Rename ${graph.name}`}
                    />
                    <button type="submit">Save</button>
                  </form>
                ) : (
                  <button
                    type="button"
                    data-testid="rename-graph"
                    onClick={() => {
                      setRenameId(graph.id);
                      setRenameValue(graph.name);
                    }}
                  >
                    Rename
                  </button>
                )}
                <button type="button" data-testid="duplicate-graph" onClick={() => void library.duplicateGraph(graph.id)}>
                  Duplicate
                </button>
                <button type="button" className="danger-text" data-testid="delete-graph" onClick={() => setConfirm(graph)}>
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="footnote">Stored on this device. Cloud sync is off.</p>

      {confirm && (
        <div className="modal-back" role="presentation">
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="delete-title">
            <h2 id="delete-title">Delete “{confirm.name}”?</h2>
            <p>This removes its series, moments, and photos from this device.</p>
            <div className="modal-actions">
              <button type="button" onClick={() => setConfirm(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="danger"
                data-testid="confirm-delete"
                onClick={() => {
                  void library.deleteGraph(confirm.id);
                  setConfirm(null);
                }}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {importText && (
        <div className="modal-back" role="presentation">
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="import-title">
            <h2 id="import-title">Bring in this backup</h2>
            <p>Merge keeps graphs already on this device and replaces any with the same id. Replace swaps the whole library.</p>
            <div className="modal-actions">
              <button type="button" onClick={() => setImportText(null)}>
                Cancel
              </button>
              <button
                type="button"
                data-testid="import-merge"
                onClick={() => {
                  void library.importProject(importText, "merge");
                  setImportText(null);
                }}
              >
                Merge
              </button>
              <button
                type="button"
                className="primary"
                data-testid="import-replace"
                onClick={() => {
                  void library.importProject(importText, "replace");
                  setImportText(null);
                }}
              >
                Replace library
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Star() {
  return (
    <svg className="brand-star" viewBox="0 0 32 32" aria-hidden="true">
      <path fill="currentColor" d="M16 3.2 19.2 12.4 28.8 12.6 21.2 18.4 23.9 27.6 16 22.2 8.1 27.6 10.8 18.4 3.2 12.6 12.8 12.4Z" />
    </svg>
  );
}

function Spark({ series }: { series?: Series }) {
  if (!series || series.points.length < 2) {
    return <span className="spark spark-empty" aria-hidden="true" />;
  }
  const values = series.points.map((point) => point.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const width = 120;
  const height = 36;
  const d = series.points
    .map((point, index) => {
      const x = (index / (series.points.length - 1)) * width;
      const y = height - 3 - ((point.value - min) / (max - min || 1)) * (height - 8);
      return `${index === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <svg className="spark" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
