import { randomUUID } from "#/utils/random-uuid";
import { workspaceRequest, isLocalMode } from "./workspace-api";
const DB_NAME = "asterforge-local-library";
const STORE_NAME = "files";
const MAX_FILE_SIZE = 50 * 1024 * 1024;

export interface StoredLibraryFile {
  id: string;
  name: string;
  type: string;
  size: number;
  lastModified: number;
}
interface StoredLibraryFileRecord extends StoredLibraryFile {
  blob: Blob;
}

function openLibraryDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined")
    return Promise.reject(
      new Error("This browser does not support persistent local file storage."),
    );
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME))
        request.result.createObjectStore(STORE_NAME, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(
        request.error ?? new Error("Could not open local library storage."),
      );
  });
}
async function localsaveLibraryFile(file: File): Promise<StoredLibraryFile> {
  if (file.size > MAX_FILE_SIZE)
    throw new Error(`${file.name} exceeds the 50 MB per-file local limit.`);
  const db = await openLibraryDatabase();
  const record: StoredLibraryFileRecord = {
    id: randomUUID(),
    name: file.name,
    type: file.type,
    size: file.size,
    lastModified: file.lastModified,
    blob: file,
  };
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(tx.error ?? new Error("Could not save the uploaded file."));
    tx.onabort = () =>
      reject(tx.error ?? new Error("The file save was cancelled."));
  });
  db.close();
  const { blob: _blob, ...metadata } = record;
  return metadata;
}
async function locallistLibraryFiles(): Promise<StoredLibraryFile[]> {
  const db = await openLibraryDatabase();
  const records = await new Promise<StoredLibraryFile[]>((resolve, reject) => {
    const request = db
      .transaction(STORE_NAME, "readonly")
      .objectStore(STORE_NAME)
      .getAll();
    request.onsuccess = () =>
      resolve(
        (request.result as StoredLibraryFileRecord[]).map(
          ({ blob: _blob, ...metadata }) => metadata,
        ),
      );
    request.onerror = () =>
      reject(request.error ?? new Error("Could not list local files."));
  });
  db.close();
  return records.sort((a, b) => b.lastModified - a.lastModified);
}
async function localgetLibraryFile(
  id: string,
): Promise<StoredLibraryFileRecord | null> {
  const db = await openLibraryDatabase();
  const record = await new Promise<StoredLibraryFileRecord | null>(
    (resolve, reject) => {
      const request = db
        .transaction(STORE_NAME, "readonly")
        .objectStore(STORE_NAME)
        .get(id);
      request.onsuccess = () =>
        resolve(
          (request.result as StoredLibraryFileRecord | undefined) ?? null,
        );
      request.onerror = () =>
        reject(request.error ?? new Error("Could not read local file."));
    },
  );
  db.close();
  return record;
}
async function localdeleteLibraryFile(id: string): Promise<void> {
  const db = await openLibraryDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(tx.error ?? new Error("Could not delete local file."));
  });
  db.close();
}

async function databaseMode() {
  try {
    await workspaceRequest("status");
    return true;
  } catch (e) {
    if (isLocalMode(e)) return false;
    throw e;
  }
}
const safeExt = /\.(txt|md|csv|json|pdf|png|jpe?g|webp)$/i;
export async function saveLibraryFile(file: File): Promise<StoredLibraryFile> {
  if (
    !safeExt.test(file.name) ||
    /[\\/]/.test(file.name) ||
    Array.from(file.name).some((c) => c.charCodeAt(0) < 32) ||
    file.size > 10 * 1024 * 1024
  )
    throw new Error(
      "Only permitted documents and images up to 10 MB can be uploaded.",
    );
  if (!(await databaseMode())) return localsaveLibraryFile(file);
  return (
    await workspaceRequest("files", {
      method: "POST",
      headers: {
        "X-File-Name": encodeURIComponent(file.name),
        "Content-Type": file.type || "application/octet-stream",
      },
      body: file,
    })
  ).json();
}
export async function listLibraryFiles(): Promise<StoredLibraryFile[]> {
  if (!(await databaseMode())) return locallistLibraryFiles();
  return (await workspaceRequest("files")).json();
}
export async function getLibraryFile(
  id: string,
): Promise<StoredLibraryFileRecord | null> {
  if (!(await databaseMode())) return localgetLibraryFile(id);
  const metadata = (await listLibraryFiles()).find((f) => f.id === id);
  if (!metadata) return null;
  return {
    ...metadata,
    blob: await (
      await workspaceRequest("files/" + encodeURIComponent(id))
    ).blob(),
  };
}
export async function deleteLibraryFile(id: string): Promise<void> {
  if (!(await databaseMode())) return localdeleteLibraryFile(id);
  await workspaceRequest("files/" + encodeURIComponent(id), {
    method: "DELETE",
  });
}
