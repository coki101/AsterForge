import {
  useSyncExternalStore,
  useEffect,
  type Dispatch,
  type SetStateAction,
} from "react";
import { readState, writeState, isLocalMode } from "./workspace-api";
type Mode = "loading" | "database" | "browser" | "error";
type Entry<T> = {
  value: T;
  revision: number;
  mode: Mode;
  listeners: Set<() => void>;
  queue: Promise<void>;
  loading: Promise<void> | null;
  pending: number;
  error: string;
  initial: T;
  confirmed: T;
};
const entries = new Map<string, Entry<unknown>>();
const listeners = new Set<() => void>();
let summary = "Workspace storage not yet opened";
function notify(e: Entry<unknown>) {
  for (const listener of e.listeners) listener();
  const values = [...entries.values()];
  const bad = values.find((e) => e.error);
  summary = bad
    ? "Storage error: " + bad.error
    : values.some((e) => e.mode === "loading")
      ? "Loading workspace…"
      : values.some((e) => e.pending)
        ? "Saving workspace…"
        : values.some((e) => e.mode === "database")
          ? "PostgreSQL workspace connected"
          : values.some((e) => e.mode === "browser")
            ? "Browser-only storage · database not enabled"
            : "Workspace storage not yet opened";
  for (const listener of listeners) listener();
}
export function useStorageStatus() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => summary,
    () => summary,
  );
}
function cleaned<T>(value: T): T {
  return Array.isArray(value) ? (value.filter((v) => !v?.demo) as T) : value;
}
function browserValue<T>(key: string, initial: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? initial : cleaned(JSON.parse(raw));
  } catch {
    return initial;
  }
}
function entry<T>(key: string, initial: T): Entry<T> {
  let e = entries.get(key) as Entry<T> | undefined;
  if (!e) {
    e = {
      value: initial,
      initial,
      confirmed: initial,
      revision: 0,
      mode: "loading",
      listeners: new Set(),
      queue: Promise.resolve(),
      loading: null,
      pending: 0,
      error: "",
    };
    entries.set(key, e as Entry<unknown>);
  }
  return e;
}
async function load<T>(key: string, target: Entry<T>) {
  const e = target;
  if (e.loading) return e.loading;
  e.loading = (async () => {
    try {
      const result = await readState<T>(key);
      e.revision = result.revision;
      e.value = result.value === null ? e.initial : cleaned(result.value);
      e.mode = "database";
    } catch (error) {
      if (isLocalMode(error)) {
        e.mode = "browser";
        e.value = browserValue(key, e.initial);
      } else {
        e.mode = "error";
        e.error =
          error instanceof Error ? error.message : "Workspace unavailable.";
      }
    }
    e.confirmed = e.value;
    notify(e as Entry<unknown>);
  })();
  return e.loading;
}
export async function updateWorkspace<T>(
  key: string,
  initial: T,
  action: SetStateAction<T>,
) {
  const e = entry(key, initial);
  await load(key, e);
  if (e.mode === "error") throw new Error(e.error);
  // Serialize all edits for a collection, including unmounted views.
  const value =
    typeof action === "function" ? (action as (p: T) => T)(e.value) : action;
  e.value = value;
  e.pending++;
  notify(e as Entry<unknown>);
  const work = e.queue.then(async () => {
    if (e.mode === "error") throw new Error(e.error);
    if (e.mode === "database") {
      const result = await writeState(key, e.revision, value);
      e.revision = result.revision;
      e.confirmed = result.value;
    } else {
      localStorage.setItem(key, JSON.stringify(value));
      e.confirmed = value;
    }
    e.error = "";
  });
  e.queue = work.catch((error) => {
    e.error = error instanceof Error ? error.message : "Save failed.";
    e.mode = "error";
    e.value = e.confirmed;
  });
  try {
    await work;
  } finally {
    e.pending--;
    notify(e as Entry<unknown>);
  }
}
export async function getWorkspaceValue<T>(key: string, initial: T) {
  const e = entry(key, initial);
  await load(key, e);
  await e.queue;
  if (e.mode === "error") throw new Error(e.error);
  return e.value;
}
export function usePersistentState<T>(
  key: string,
  initialValue: T,
): [T, Dispatch<SetStateAction<T>>] {
  const e = entry(key, initialValue);
  useEffect(() => {
    void load(key, e);
  }, [key, e]);
  const value = useSyncExternalStore(
    (cb) => {
      e.listeners.add(cb);
      return () => e.listeners.delete(cb);
    },
    () => e.value,
    () => initialValue,
  );
  return [
    value,
    (action) => {
      void updateWorkspace(key, initialValue, action).catch(() => {
        /* visible in shared storage status */
      });
    },
  ];
}

/** Explicit, non-destructive import. Compare-and-swap prevents overriding another window. */
export async function importBrowserDrafts() {
  const keys = Object.keys(localStorage).filter((key) =>
    /^asterforge:(agents|flows|library|conversations|config:(workspace|language|timezone|density|theme|model)|graph:[A-Za-z0-9_-]+)$/.test(
      key,
    ),
  );
  let count = 0;
  for (const key of keys) {
    const raw = localStorage.getItem(key);
    if (!raw) continue;
    let value: unknown;
    try {
      value = cleaned(JSON.parse(raw));
    } catch {
      continue;
    }
    const current = await readState<unknown>(key);
    if (current.revision !== 0) continue;
    await writeState(key, 0, value);
    count++;
    const e = entries.get(key);
    if (e?.pending === 0) {
      e.loading = null;
      e.mode = "loading";
      e.error = "";
      await load(key, e);
    }
  }
  return count;
}

// Refresh only mounted dashboard collections. Serialize reads with local edits.
export function useDashboardRefresh() {
  useEffect(() => {
    let busy = false;
    async function refresh(event?: StorageEvent) {
      if (busy || document.hidden) return;
      busy = true;
      try {
        await Promise.all(
          ["agents", "flows", "executions"].map(async (name) => {
            const key = "asterforge:" + name;
            const e = entries.get(key);
            if (!e || e.pending || e.mode === "loading" || e.error) return;
            if (
              event &&
              (e.mode !== "browser" || (event.key && event.key !== key))
            )
              return;
            if (!event && e.mode === "browser") return;
            e.loading = null;
            await load(key, e);
          }),
        );
      } finally {
        busy = false;
      }
    }
    const timer = setInterval(() => void refresh(), 15000);
    window.addEventListener("storage", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("storage", refresh);
    };
  }, []);
}
