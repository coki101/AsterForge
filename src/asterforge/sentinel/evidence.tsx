import { useState, useEffect, useRef } from "react";
import { api } from "../core-client";
import { Data } from "./security";
import { realized } from "./fifo";
export function Ledger({
  address,
  wallet = false,
}: {
  address: string;
  wallet?: boolean;
}) {
  const url =
    "security/" + (wallet ? "wallets" : "tokens") + "/" + address + "/ledger";
  const storageKey = "sentinel.ledger.1." + address;
  const [saved] = useState(() => {
    try {
      const v = JSON.parse(sessionStorage.getItem(storageKey) || "null");
      return v?.address === address && Array.isArray(v.rows) ? v : null;
    } catch {
      return null;
    }
  });
  const [rows, set] = useState<any[]>(saved?.rows || []),
    [next, cursor] = useState<string | null>(saved ? saved.next : ""),
    [count, inc] = useState<number>(saved?.count || 0),
    [busy, wait] = useState(false),
    [message, msg] = useState(""),
    [first, update] = useState<any>(saved?.first),
    [state, label] = useState(saved?.state || ""),
    [shown, show] = useState(30),
    stop = useRef(false);
  useEffect(
    () => () => {
      stop.current = true;
    },
    [],
  );
  useEffect(() => {
    if (count || first) {
      try {
        sessionStorage.setItem(
          storageKey,
          JSON.stringify({ address, rows, next, count, first, state }),
        );
      } catch {
        msg("Tab storage full. Keep this page open.");
      }
    }
  }, [rows, next, count, first, state, address, storageKey]);
  async function read(fast: boolean, refresh = false) {
    wait(true);
    stop.current = false;
    msg("");
    try {
      let before = refresh ? "" : fast ? first?.next : next;
      const incoming: any[] = [];
      const known = new Set(
        rows.filter((r) => !r.unavailable).map((r) => r.signature),
      );
      for (let i = 0; i < (fast || refresh ? 10 : 1) && !stop.current; i++) {
        const data = await api<any>(
          url +
            "?" +
            (fast ? "fast=1&" : "") +
            (before ? "before=" + before : ""),
        );
        label(data.status);
        if (data.status === "RATE_LIMITED") {
          msg("Rate limited. Retry this page later.");
          break;
        }
        if (refresh) {
          const overlap = data.rows.some((r: any) => known.has(r.signature));
          if (data.rows.some((r: any) => r.unavailable)) {
            msg("Incomplete refresh. Saved history retained.");
            break;
          }
          incoming.push(...data.rows);
          if (overlap) {
            const merged = Array.from(
              new Map(
                [
                  ...incoming,
                  ...rows.filter(
                    (r) => !incoming.some((v) => v.signature === r.signature),
                  ),
                ].map((v) => [v.signature, v]),
              ).values(),
            );
            set(merged);
            inc(merged.length);
            msg("Recent signatures reconciled.");
            break;
          }
          if (!data.next || i === 9) {
            msg(
              "No overlap in the latest pages. Saved history retained to avoid a gap.",
            );
            break;
          }
        } else if (fast) update(data);
        else {
          set((x) =>
            Array.from(
              new Map(
                [...x, ...data.rows].map((v) => [v.signature, v]),
              ).values(),
            ),
          );
          if (data.rows.some((r: any) => r.unavailable)) {
            msg("Missing transaction. Retry this page before continuing.");
            break;
          }
          inc((x) => x + data.count);
          cursor(data.next);
        }
        if (!data.next || data.next === before) break;
        before = data.next;
      }
    } catch (cause) {
      const e = cause instanceof Error ? cause : new Error(String(cause));
      msg(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <article>
      <h3>Finalized address history</h3>
      <p>
        Cursor pagination · 10 signatures per detailed page. The launch search
        skips up to 10,000 signatures per pass to reach the oldest accessible
        records. Provider retention can omit earlier activity.
      </p>
      {rows.length > 0 && (
        <button disabled={busy} onClick={() => read(false, true)}>
          Refresh recent signatures
        </button>
      )}
      <button disabled={busy || next === null} onClick={() => read(false)}>
        {next === null ? "End of RPC history" : "Read next page"}
      </button>
      <button
        disabled={busy || first?.next === null}
        onClick={() => read(true)}
      >
        {first?.next ? "Continue launch search" : "Find oldest records"}
      </button>
      {busy && (
        <button onClick={() => (stop.current = true)}>Stop after page</button>
      )}
      <p>{state} · Tab-local history</p>
      <button
        disabled={busy}
        onClick={() => {
          sessionStorage.removeItem(storageKey);
          set([]);
          cursor("");
          inc(0);
          update(null);
          label("");
          msg("");
          show(30);
        }}
      >
        Clear & restart
      </button>
      {message}
      {first && (
        <Data
          v={{
            oldestInPage: first.oldest
              ? new Date(first.oldest * 1000).toISOString()
              : null,
            more: !!first.next,
            launches: first.launches,
            oldestRows: first.rows,
          }}
        />
      )}
      {count > 0 && (
        <>
          <p>
            {count} signatures · {rows.filter((x) => x.unavailable).length}{" "}
            unavailable
          </p>
          {shown < rows.length && (
            <button onClick={() => show((n) => n + 30)}>Show older rows</button>
          )}
          {wallet && (
            <>
              <h3>Realized P&amp;L · matched sales</h3>
              <Data v={realized(rows)} />
            </>
          )}
          <Data
            v={{
              migrations: rows.flatMap((x) => x.migrations || []),
              initializations: rows.flatMap((x) => x.initializations || []),
              history: rows.slice(0, shown),
            }}
          />
        </>
      )}
    </article>
  );
}
export function LP({ r }: { r: any }) {
  const [pool, edit] = useState(
      r.pools[0]?.pairAddress || r.launch?.curve || "",
    ),
    [result, set] = useState<any>();
  async function load(offset = 0) {
    set("Reading on-chain accounts…");
    try {
      set(
        await api(
          "security/tokens/" +
            r.mint +
            "/locks?pool=" +
            encodeURIComponent(pool) +
            "&offset=" +
            offset,
        ),
      );
    } catch (cause) {
      const e = cause instanceof Error ? cause : new Error(String(cause));
      set(e.message);
    }
  }
  return (
    <article>
      <h3>LP ownership & lock evidence</h3>
      <p>
        Inspect Pump, Raydium, Meteora or Orca accounts. Bonding curves are
        separate from liquidity locks.
      </p>
      <div className="snrow">
        <input
          list="pools"
          placeholder="Pool address"
          value={pool}
          onChange={(e) => {
            edit(e.target.value);
            set(null);
          }}
        />
        <datalist id="pools">
          {r.pools.map((p: any) => (
            <option key={p.pairAddress} value={p.pairAddress}>
              {p.dexId}
            </option>
          ))}
        </datalist>
        <button onClick={() => load()}>Verify LP</button>
        {result?.next != null && (
          <button onClick={() => load(result.next)}>Next positions</button>
        )}
      </div>
      {result && <Data v={result} />}
    </article>
  );
}
export function Bundle({ mint }: { mint: string }) {
  const [id, edit] = useState(""),
    [result, set] = useState<any>();
  return (
    <article>
      <h3>Verify Jito bundle</h3>
      <form
        className="snrow"
        onSubmit={async (e) => {
          e.preventDefault();
          set("Checking Jito and Solana…");
          try {
            set(
              await api(
                "security/tokens/" + mint + "/bundle?id=" + id.toLowerCase(),
              ),
            );
          } catch (cause) {
            const e = cause instanceof Error ? cause : new Error(String(cause));
            set(e.message);
          }
        }}
      >
        <input
          required
          pattern="[0-9A-Fa-f]{64}"
          placeholder="Jito bundle ID"
          value={id}
          onChange={(e) => {
            edit(e.target.value);
            set(null);
          }}
        />
        <button>Cross-check signatures</button>
      </form>
      {result && <Data v={result} />}
    </article>
  );
}
export function Outcomes() {
  const [v, set] = useState<any>();
  return (
    <section>
      <h3>Score follow-up</h3>
      <button
        onClick={() =>
          api("security/policies/outcomes")
            .then(set)
            .catch((e) => set(e.message))
        }
      >
        Review historical liquidity by score
      </button>
      {v?.matchedMints === 0 && (
        <p>No comparable follow-ups yet. Scores are heuristic.</p>
      )}
      {v && <Data v={v} />}
    </section>
  );
}
