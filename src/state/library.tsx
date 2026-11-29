import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { createDataSource } from "../data/source";
import { blobToDataUrl, compressImage, dataUrlToBlob } from "../lib/image";
import { applyDraftSeries, blankGraph, duplicateGraph } from "../model/edit";
import { buildExample } from "../model/example";
import { mergeGraphs, parseProject, serializeProject, type ProjectFile, type ProjectPhoto } from "../model/project";
import { SCHEMA_VERSION, type AppState, type Graph } from "../model/types";
import { cloudSync } from "../sync/cloud";
import { themeById } from "../theme/themes";
import { deletePhoto, getPhoto, loadState, putPhoto, saveState, type StoredPhoto } from "../storage/idb";
import { todayISO } from "../model/dates";

interface LibraryValue {
  ready: boolean;
  graphs: Graph[];
  createGraph: () => Graph;
  saveGraph: (graph: Graph) => void;
  deleteGraph: (id: string) => Promise<void>;
  duplicateGraph: (id: string) => Promise<string | null>;
  loadExample: () => string;
  exportProject: () => Promise<void>;
  importProject: (text: string, mode: "merge" | "replace") => Promise<void>;
  importCsv: (graph: Graph, text: string) => Promise<Graph>;
  addPhoto: (file: Blob) => Promise<string>;
  photoUrl: (id: string) => string | undefined;
  ensurePhotos: (ids: string[]) => Promise<void>;
}

const LibraryContext = createContext<LibraryValue | null>(null);

const photoUrls = new Map<string, string>();

function referencedPhotoIds(graphs: Graph[]): Set<string> {
  const ids = new Set<string>();
  for (const graph of graphs) {
    for (const marker of graph.markers) {
      for (const id of marker.bubble.photoIds) ids.add(id);
    }
  }
  return ids;
}

async function persist(graphs: Graph[]): Promise<void> {
  const state: AppState = { schemaVersion: SCHEMA_VERSION, graphs };
  await saveState(state);
  await cloudSync.onLocalChange(state);
}

export function LibraryProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [graphs, setGraphs] = useState<Graph[]>([]);

  useEffect(() => {
    let cancel = false;
    loadState()
      .then((state) => {
        if (cancel) return;
        setGraphs(state.graphs);
        setReady(true);
      })
      .catch(() => {
        if (!cancel) setReady(true);
      });
    return () => {
      cancel = true;
    };
  }, []);

  const commit = useCallback((next: Graph[]) => {
    setGraphs(next);
    void persist(next);
  }, []);

  const createGraph = useCallback(() => {
    const graph = blankGraph();
    setGraphs((current) => {
      const next = [graph, ...current];
      void persist(next);
      return next;
    });
    return graph;
  }, []);

  const saveGraph = useCallback((graph: Graph) => {
    setGraphs((current) => {
      const next = current.map((item) => (item.id === graph.id ? graph : item));
      void persist(next);
      return next;
    });
  }, []);

  const forgetPhotos = useCallback(async (ids: string[]) => {
    await Promise.all(
      ids.map(async (id) => {
        const url = photoUrls.get(id);
        if (url) URL.revokeObjectURL(url);
        photoUrls.delete(id);
        await deletePhoto(id);
      }),
    );
  }, []);

  const deleteGraph = useCallback(
    async (id: string) => {
      let removed: Graph | undefined;
      let nextGraphs: Graph[] = [];
      setGraphs((current) => {
        removed = current.find((graph) => graph.id === id);
        nextGraphs = current.filter((graph) => graph.id !== id);
        void persist(nextGraphs);
        return nextGraphs;
      });
      if (!removed) return;
      const still = referencedPhotoIds(nextGraphs);
      const dangling = removed.markers.flatMap((marker) => marker.bubble.photoIds).filter((photoId) => !still.has(photoId));
      await forgetPhotos(dangling);
    },
    [forgetPhotos],
  );

  const duplicate = useCallback(async (id: string) => {
    let created: Graph | null = null;
    const current = await new Promise<Graph[]>((resolve) => {
      setGraphs((graphsNow) => {
        resolve(graphsNow);
        return graphsNow;
      });
    });
    const source = current.find((graph) => graph.id === id);
    if (!source) return null;
    const copy = duplicateGraph(source);
    for (const photo of copy.photos) {
      const stored = await getPhoto(photo.from);
      if (!stored) continue;
      await putPhoto({ ...stored, id: photo.to });
    }
    created = copy.graph;
    setGraphs((graphsNow) => {
      const next = [created as Graph, ...graphsNow];
      void persist(next);
      return next;
    });
    return created.id;
  }, []);

  const loadExample = useCallback(() => {
    const copy = duplicateGraph(buildExample(todayISO()), "Example: Mineral output (fictional)");
    setGraphs((current) => {
      const next = [copy.graph, ...current];
      void persist(next);
      return next;
    });
    return copy.graph.id;
  }, []);

  const exportProject = useCallback(async () => {
    const ids = [...referencedPhotoIds(graphs)];
    const photos: ProjectPhoto[] = [];
    for (const id of ids) {
      const stored = await getPhoto(id);
      if (!stored) continue;
      photos.push({
        id: stored.id,
        mime: stored.mime,
        width: stored.width,
        height: stored.height,
        dataUrl: await blobToDataUrl(stored.blob),
      });
    }
    const text = serializeProject(graphs, photos, new Date().toISOString());
    download(`moment-graph-${todayISO()}.json`, text, "application/json");
  }, [graphs]);

  const importProjectFile = useCallback(
    async (text: string, mode: "merge" | "replace") => {
      const file: ProjectFile = parseProject(text);
      for (const photo of file.photos) {
        const blob = dataUrlToBlob(photo.dataUrl);
        await putPhoto({ id: photo.id, mime: photo.mime || blob.type, width: photo.width, height: photo.height, blob });
        const previous = photoUrls.get(photo.id);
        if (previous) URL.revokeObjectURL(previous);
        photoUrls.set(photo.id, URL.createObjectURL(blob));
      }
      if (mode === "replace") {
        const keep = new Set(file.photos.map((photo) => photo.id));
        const dangling = [...referencedPhotoIds(graphs)].filter((id) => !keep.has(id));
        await forgetPhotos(dangling);
        commit(file.graphs);
        return;
      }
      commit(mergeGraphs(graphs, file.graphs));
    },
    [commit, forgetPhotos, graphs],
  );

  const importCsv = useCallback(async (graph: Graph, text: string) => {
    const source = createDataSource("csv", { csv: text });
    const drafts = await source.load();
    const theme = themeById(graph.themeId);
    return applyDraftSeries(graph, drafts, theme.series);
  }, []);

  const addPhoto = useCallback(async (file: Blob) => {
    const compressed = await compressImage(file);
    const id = crypto.randomUUID();
    const stored: StoredPhoto = { id, ...compressed };
    await putPhoto(stored);
    photoUrls.set(id, URL.createObjectURL(compressed.blob));
    return id;
  }, []);

  const photoUrl = useCallback((id: string) => photoUrls.get(id), []);

  const ensurePhotos = useCallback(async (ids: string[]) => {
    await Promise.all(
      ids.map(async (id) => {
        if (photoUrls.has(id)) return;
        const stored = await getPhoto(id);
        if (!stored) return;
        photoUrls.set(id, URL.createObjectURL(stored.blob));
      }),
    );
  }, []);

  const value = useMemo<LibraryValue>(
    () => ({
      ready,
      graphs,
      createGraph,
      saveGraph,
      deleteGraph,
      duplicateGraph: duplicate,
      loadExample,
      exportProject,
      importProject: importProjectFile,
      importCsv,
      addPhoto,
      photoUrl,
      ensurePhotos,
    }),
    [
      ready,
      graphs,
      createGraph,
      saveGraph,
      deleteGraph,
      duplicate,
      loadExample,
      exportProject,
      importProjectFile,
      importCsv,
      addPhoto,
      photoUrl,
      ensurePhotos,
    ],
  );

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}

export function useLibrary(): LibraryValue {
  const value = useContext(LibraryContext);
  if (!value) throw new Error("Library is only available inside the app.");
  return value;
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
