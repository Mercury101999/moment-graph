import { emptyState, migrate } from "../model/migrate";
import type { AppState } from "../model/types";

const DB_NAME = "moment-graph";
const DB_VERSION = 1;

export interface StoredPhoto {
  id: string;
  mime: string;
  width: number;
  height: number;
  blob: Blob;
}

let queue: Promise<unknown> = Promise.resolve();

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("state")) db.createObjectStore("state");
      if (!db.objectStoreNames.contains("photos")) db.createObjectStore("photos", { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open the local library."));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("The local library write failed."));
    tx.onabort = () => reject(tx.error ?? new Error("The local library write was aborted."));
  });
}

export function loadState(): Promise<AppState> {
  return enqueue(async () => {
    const db = await openDb();
    try {
      const tx = db.transaction("state", "readonly");
      const request = tx.objectStore("state").get("library");
      const raw = await new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      await txDone(tx);
      if (!raw) return emptyState();
      return migrate(raw);
    } finally {
      db.close();
    }
  });
}

export function saveState(state: AppState): Promise<void> {
  return enqueue(async () => {
    const db = await openDb();
    try {
      const tx = db.transaction("state", "readwrite");
      tx.objectStore("state").put(state, "library");
      await txDone(tx);
    } finally {
      db.close();
    }
  });
}

export function putPhoto(photo: StoredPhoto): Promise<void> {
  return enqueue(async () => {
    const db = await openDb();
    try {
      const tx = db.transaction("photos", "readwrite");
      tx.objectStore("photos").put(photo);
      await txDone(tx);
    } finally {
      db.close();
    }
  });
}

export function getPhoto(id: string): Promise<StoredPhoto | undefined> {
  return enqueue(async () => {
    const db = await openDb();
    try {
      const tx = db.transaction("photos", "readonly");
      const request = tx.objectStore("photos").get(id);
      const photo = await new Promise<StoredPhoto | undefined>((resolve, reject) => {
        request.onsuccess = () => resolve(request.result as StoredPhoto | undefined);
        request.onerror = () => reject(request.error);
      });
      await txDone(tx);
      return photo;
    } finally {
      db.close();
    }
  });
}

export function deletePhoto(id: string): Promise<void> {
  return enqueue(async () => {
    const db = await openDb();
    try {
      const tx = db.transaction("photos", "readwrite");
      tx.objectStore("photos").delete(id);
      await txDone(tx);
    } finally {
      db.close();
    }
  });
}
