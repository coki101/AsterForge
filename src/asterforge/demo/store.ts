import { applySpot, fetchSeries, fresh, type Series } from "./sol";
import { useSyncExternalStore } from "react";
import { warmStart, reconcile, restore, tick, type State } from "./engine";
import { quotes, type Quotes } from "./quotes";
type Action = (s: State) => void;
const initial = warmStart(1798416000000);
let snapshot = { now: 0, s: initial, notice: "Loading…", quotes: {} as Quotes };
const server = () => ({ s: initial, notice: "Loading…", quotes: {} as Quotes });
const ssr = { ...server(), now: 0 };
const listeners = new Set<() => void>();
function publish(change: Partial<typeof snapshot>) {
  snapshot = { ...snapshot, ...change, now: Date.now() };
  listeners.forEach((f) => f());
}
let db: IDBDatabase | undefined;
let bus: BroadcastChannel | undefined;
let interval: ReturnType<typeof setInterval>;
let active = false;
let revision = -1;
let memory = false;
let live: Series | undefined;
let lastRequest = 0;
let pendingSpot = false;
async function refreshSol() {
  if (pendingSpot || document.hidden || Date.now() - lastRequest < 12000)
    return;
  pendingSpot = true;
  lastRequest = Date.now();
  try {
    live = await fetchSeries("1m");
    if (listeners.size && (db || memory) && !recovery) await commit(() => {});
  } catch {
    /* Outages leave the most recent timestamp visible. */
  } finally {
    pendingSpot = false;
  }
}

let recovery = false;
function load() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("asterforge-sandbox", 2);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains("economy"))
        request.result.createObjectStore("economy");
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}
function update(previous: State, action?: Action) {
  const s = structuredClone(previous);
  if (live) applySpot(s, live);
  if (action) action(s);
  else
    for (let i = 0; i < s.speed; i++)
      tick(
        s,
        live && fresh(live.at) && s.spot && fresh(s.spot.at)
          ? "live"
          : "waiting",
      );
  reconcile(s);
  return s;
}
let fetching = false;
let cooldown = 60000;
async function refresh() {
  if (fetching) return;
  fetching = true;
  try {
    const next = await quotes();
    cooldown = Object.keys(next).length
      ? 60000
      : Math.min(cooldown * 2, 600000);
    const merged = { ...snapshot.quotes, ...next };
    publish({ quotes: merged });
    try {
      localStorage.setItem("af-reference-v2", JSON.stringify(merged));
    } catch {
      /* Optional display cache. */
    }
    bus?.postMessage({ quotes: merged });
  } finally {
    fetching = false;
  }
}
// All tabs share one atomic read/modify/write transaction. The wall-clock slot also guards older browsers without Web Locks.
function commit(action?: Action, onlyRead = false, replacement?: State) {
  return new Promise<void>((resolve, reject) => {
    if (memory) {
      if (!replacement && !action && snapshot.s.paused) {
        resolve();
        return;
      }
      try {
        publish({ s: replacement ?? update(snapshot.s, action) });
        resolve();
      } catch (e) {
        reject(e);
      }
      return;
    }
    if (!db || (recovery && !replacement)) {
      reject(Error("Storage unavailable. Reset or import to recover."));
      return;
    }
    const tx = db.transaction("economy", "readwrite");
    const store = tx.objectStore("economy");
    const meta = store.get("meta");
    let next: State,
      rev: number,
      write = false,
      requestPrice = false,
      failure: unknown;
    tx.onabort = () => reject(failure || tx.error);
    tx.oncomplete = () => {
      if (replacement) recovery = false;
      if (rev !== revision) {
        revision = rev;
        publish({ s: next, notice: "" });
      }
      if (write) bus?.postMessage({ rev });
      if (requestPrice) void refresh();
      resolve();
    };
    meta.onsuccess = () => {
      const now = Date.now(),
        slot = Math.floor(now / 1000);
      const prev = meta.result ?? { rev: 0, slot, quoteAt: 0 };
      const apply = (raw: unknown) => {
        try {
          rev = prev.rev;
          const state =
            replacement ??
            (!prev.rev
              ? warmStart()
              : revision === rev
                ? snapshot.s
                : restore(raw));
          const step = !onlyRead && !state.paused && slot > prev.slot;
          next =
            replacement ?? (action || step ? update(state, action) : state);
          requestPrice = !onlyRead && now - prev.quoteAt > cooldown;
          write =
            !!action ||
            !!replacement ||
            step ||
            !prev.rev ||
            (!!raw &&
              typeof raw === "object" &&
              "version" in raw &&
              raw.version === 2);
          if (write) {
            rev++;
            store.put(next, "state");
          }
          if (write || requestPrice)
            store.put(
              { slot, rev, quoteAt: requestPrice ? now : prev.quoteAt },
              "meta",
            );
        } catch (e) {
          failure = e;
          tx.abort();
        }
      };
      if (prev.rev !== revision && prev.rev && !replacement) {
        const req = store.get("state");
        req.onsuccess = () => apply(req.result);
      } else apply(null);
    };
  });
}
async function run() {
  if (active || document.hidden || recovery) return;
  void refreshSol();
  if (
    snapshot.s.spot &&
    fresh(snapshot.s.spot.at, snapshot.now) &&
    !fresh(snapshot.s.spot.at)
  )
    publish({});
  active = true;
  try {
    if (navigator.locks)
      await navigator.locks.request(
        "af-clock",
        { ifAvailable: true },
        async (lock) => {
          if (lock) await commit();
        },
      );
    else await commit();
  } catch {
    recovery = true;
    publish({ notice: "Storage error · reset or import in Settings" });
  } finally {
    active = false;
  }
}
function listen(fn: () => void) {
  listeners.add(fn);
  if (listeners.size === 1 && typeof window !== "undefined") {
    if (!Object.keys(snapshot.quotes).length) {
      try {
        const cached = JSON.parse(
          localStorage.getItem("af-reference-v2") || "{}",
        );
        const valid: Quotes = {};
        for (const key of ["SOL", "BTC", "ETH"] as const) {
          const q = cached[key];
          if (
            q &&
            Number.isFinite(q.price) &&
            q.price > 0 &&
            Number.isFinite(q.at) &&
            q.at <= Date.now() &&
            ["DexScreener", "Binance"].includes(q.source)
          )
            valid[key] = q;
        }
        publish({ quotes: valid });
      } catch {
        /* Always usable without quotes. */
      }
    }
    void refreshSol();
    if (!db && !memory && !recovery) {
      load()
        .then((connection) => {
          db = connection;
          void run();
        })
        .catch(() => {
          memory = true;
          publish({
            s: warmStart(),
            notice: "Memory only · storage unavailable",
          });
        });
    } else void run();
    if (typeof BroadcastChannel !== "undefined") {
      bus = new BroadcastChannel("af-economy-v2");
      bus.onmessage = (e) => {
        if (e.data?.quotes) {
          const valid: Quotes = {};
          for (const key of ["SOL", "BTC", "ETH"] as const) {
            const v = e.data.quotes[key];
            if (
              v &&
              Number.isFinite(v.price) &&
              Number.isFinite(v.at) &&
              typeof v.source === "string"
            )
              valid[key] = v;
          }
          publish({ quotes: valid });
        } else if (e.data?.rev > revision)
          void commit(undefined, true).catch(() =>
            publish({ notice: "Sync interrupted" }),
          );
      };
    }
    interval = setInterval(run, 1000);
  }
  return () => {
    listeners.delete(fn);
    if (!listeners.size) {
      clearInterval(interval);
      bus?.close();
      bus = undefined;
    }
  };
}
export function useSimulation() {
  return useSyncExternalStore(
    listen,
    () => snapshot,
    () => ssr,
  );
}
export async function change(action: Action) {
  try {
    await commit(action);
    return true;
  } catch (e) {
    window.alert(e instanceof Error ? e.message : "Unable to save");
    return false;
  }
}
export async function replaceState(raw: unknown) {
  const restored = restore(raw);
  if (restored.spot)
    restored.spot.at = Math.min(restored.spot.at, Date.now() - 45001);
  if (live) applySpot(restored, live);
  await commit(undefined, false, restored);
}
export function exportFile(filename: string, body: string, type: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([body], { type }));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export function csv(s: State) {
  const rows = [
    [
      "id",
      "utc",
      "agent",
      "category",
      "event",
      "details",
      "amount cents",
      "book delta cents",
    ],
    ...s.events.map((e) => [
      e.id,
      new Date(e.at * 1000).toISOString(),
      e.agent,
      e.role,
      e.title,
      e.detail,
      e.amount,
      e.delta,
    ]),
  ];
  return rows
    .map((row) =>
      row
        .map(
          (x) =>
            '"' +
            (typeof x === "string" && /^[\s=+@-]/.test(x) ? "'" : "") +
            String(x).replaceAll('"', '""') +
            '"',
        )
        .join(","),
    )
    .join("\r\n");
}
