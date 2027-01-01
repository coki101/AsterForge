import Alerts from "./alerts";
import { Battle, Replay } from "./research";
import Portfolio from "./portfolio";
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { api, useSession, subscribe, hasSession } from "../core-client";
import { USDC, WSOL as SOL } from "../sentinel/fifo";
import Chart from "./chart";
import "./terminal.css";
export const names = [
  "ALPHA",
  "MOMENTUM",
  "WHALE",
  "SHIELD",
  "GENESIS",
  "SWING",
  "CUSTOM",
];
export const fmt = (v: any) =>
  v == null
    ? "—"
    : typeof v === "number"
      ? v.toLocaleString("en-US", { maximumSignificantDigits: 6 })
      : String(v);
export function Stats({ values }: any) {
  return (
    <div className="stats">
      {Object.entries(values).map(([k, v]) => (
        <div key={k}>
          <small>{k}</small>
          {fmt(v)}
        </div>
      ))}
    </div>
  );
}
export function Details({ label, value }: any) {
  return (
    <details>
      <summary>{label}</summary>
      <pre>{JSON.stringify(value, null, 2)}</pre>
    </details>
  );
}
let visitor = "";
export const get = (p: string, b?: any) => {
  if (
    !hasSession() &&
    /^(scanner|strategies|risk|paper|alerts|signals|backtests)(\/|$)/.test(p)
  ) {
    if (!visitor) {
      visitor = crypto.randomUUID();
      try {
        visitor = sessionStorage.getItem("af-nexus-session") || visitor;
        sessionStorage.setItem("af-nexus-session", visitor);
      } catch {}
    }
    return api<any>("trading/testnet", "POST", {
      id: visitor,
      path: p,
      body: b,
    });
  }
  return api<any>("trading/" + p, b ? "POST" : "GET", b);
};
const split = (v: string) =>
  v
    .trim()
    .split(/[\s,]+/)
    .filter(Boolean);
export default function Terminal() {
  const navigate = useNavigate();
  const loc = useLocation(),
    tab = loc.pathname.split("/")[3] || "terminal",
    user = useSession();
  const [now, clock] = useState(Date.now()),
    [filters, filter] = useState<Record<string, string>>({});
  useEffect(() => {
    const timer = setInterval(() => clock(Date.now()), 2000);
    return () => clearInterval(timer);
  }, []);
  const [indicative, toggle] = useState(false);
  const [mint, select] = useState(
      new URLSearchParams(loc.search).get("mint") || SOL,
    ),
    [key, write] = useState(mint),
    [frame, period] = useState("1m"),
    [strategy, choose] = useState("ALPHA"),
    [revision, refresh] = useState(0),
    [data, set] = useState<any>(),
    [state, update] = useState<any>(),
    [error, report] = useState(""),
    [list, show] = useState<any[]>([]),
    [queue, edit] = useState(""),
    [pins, pin] = useState(""),
    [watch, track] = useState(""),
    [quote, price] = useState<any>(),
    [history, historySet] = useState<any>(),
    [loading, busy] = useState(false);
  const reload = () => refresh((i) => i + 1);
  const run = async (fn: () => Promise<any>) => {
    report("");
    try {
      await fn();
    } catch (cause) {
      const e = cause instanceof Error ? cause : new Error(String(cause));
      report(e.message);
    }
  };
  const load = () => get("scanner").then(update);
  const post = (path: string, b = {}) =>
    run(async () => {
      await get(path, b);
      if (path === "strategies") choose((b as any).name);
      await load();
      reload();
    });
  useEffect(() => {
    update(undefined);
    historySet(null);
    price(null);
    edit("");
    pin("");
    track("");

    let active = true,
      polling = false;
    const sync = async () => {
      if (polling) return;
      polling = true;
      try {
        const result = await get("scanner");
        if (active) update(result);
      } finally {
        polling = false;
      }
    };
    void run(async () => {
      const s = await get("scanner");
      if (!active) return;
      update(s);
      edit([...s.active, ...s.queue].join("\n"));
      pin(s.pins.join(" "));
      track((s.watch || []).join(" "));
      choose(s.strategy.name);
    });
    const stop = user
      ? subscribe(user.id, (e) => {
          if (e.type === "nexus.scanner.updated") void run(sync);
        })
      : () => {};
    const timer = setInterval(
      () => {
        if (!document.hidden) void run(sync);
      },
      user ? 45000 : 30000,
    );
    return () => {
      active = false;
      stop();
      clearInterval(timer);
    };
  }, [user?.id]);
  useEffect(() => {
    let active = true,
      running = false;
    set(undefined);
    if (!["terminal", "backtesting"].includes(tab)) return;
    async function poll() {
      if (running || document.hidden) return;
      running = true;
      try {
        const x = await get(
          "markets/" +
            encodeURIComponent(mint) +
            "/decision?frame=" +
            frame +
            "&strategy=" +
            strategy,
        );
        if (active) {
          set(x);
          if (!x.flow || ["DELAYED", "UNAVAILABLE"].includes(x.feed.status)) {
            const view = await (
              await import("./direct")
            )
              .supplement(structuredClone(x))
              .catch(() => null);
            if (active && view) set(view);
          }
        }
      } catch (cause) {
        const e = cause instanceof Error ? cause : new Error(String(cause));
        if (active) {
          set(undefined);
          report(e.message);
        }
      } finally {
        running = false;
      }
    }
    void poll();
    const id = setInterval(poll, 20000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [mint, frame, strategy, revision, tab]);
  const search = (mode: string, q = "") =>
    run(async () =>
      show(await get("discover/" + mode + "?q=" + encodeURIComponent(q))),
    );
  useEffect(() => {
    if (tab === "discover") void search("trending");
  }, [tab]);
  const signal = data?.signal,
    a = signal?.assessment,
    f = data?.flow,
    t = data?.ta,
    m = data?.market;
  const filtered = list.filter(
    (v) =>
      (!filters.minLiquidity ||
        v.liquidityUsd >= Number(filters.minLiquidity)) &&
      (!filters.maxCap ||
        (v.marketCapUsd > 0 && v.marketCapUsd <= Number(filters.maxCap))) &&
      (!filters.minVolume || v.volumeUsd >= Number(filters.minVolume)) &&
      (!filters.minRatio ||
        (v.marketCapUsd > 0 &&
          v.volumeUsd / v.marketCapUsd >= Number(filters.minRatio))),
  );
  useEffect(() => {
    const next = new URLSearchParams(loc.search).get("mint") || SOL;
    select(next);
    write(next);
    price(null);
  }, [loc.search]);
  const change = (v: string) => {
    if (!v) return;
    navigate("/app/trading/terminal?mint=" + encodeURIComponent(v));
    select(v);
    write(v);
    price(null);
    report("");
  };
  const add = (v: string) => {
    edit([...new Set([...split(queue), v])].join("\n"));
    navigate("/app/trading/scanner?mint=" + encodeURIComponent(v));
  };
  const assess = () =>
    run(async () => {
      busy(true);
      try {
        await api("security/assessment/" + encodeURIComponent(mint));
        reload();
      } finally {
        busy(false);
      }
    });
  const reading = data?.reading;
  const stale = signal && now - signal.at > 60000;
  const status = stale
    ? "Refresh needed"
    : !reading
      ? error
        ? "Market unavailable"
        : "Reading market…"
      : (
          {
            INSUFFICIENT_DATA: "Waiting for candles",
            INVALIDATED: "Support lost",
            BUY_SETUP: "Bullish setup",
            SELL_SETUP: "Bearish setup",
            WAIT_CONFIRMATION: "Wait for confirmation",
          } as Record<string, string>
        )[reading.state];
  const why = stale
    ? "The last market update is over a minute old."
    : !reading
      ? "Fetching market data."
      : data.feed.seconds < 60
        ? "Use 1m or higher for strategy signals."
        : strategy === "SWING" && data.feed.seconds < 3600
          ? "Switch to 1h, 4h or 1d for Swing."
          : reading.missing
            ? "Continuous closed candles with volume are required."
            : reading.state === "INVALIDATED"
              ? "Price moved below the prior support level."
              : reading.state === "SELL_SETUP"
                ? "A lower low was detected."
                : reading.state === "BUY_SETUP"
                  ? strategy + " conditions met."
                  : !f && ["ALPHA", "WHALE"].includes(strategy)
                    ? "Trade flow is unavailable. Momentum uses price and volume."
                    : "The current strategy is waiting for its conditions.";
  return (
    <section className="nx">
      <div className="nxrow">
        <strong>NEXUS</strong>
        <small>Solana Mainnet · Read only</small>
        {[
          "terminal",
          "discover",
          "scanner",
          "strategies",
          "portfolio",
          "alerts",
          "backtesting",
          "battle",
        ].map((k) => (
          <Link
            className={"tab " + (tab === k ? "on" : "")}
            key={k}
            to={"/app/trading/" + k + "?mint=" + encodeURIComponent(mint)}
          >
            {k.toUpperCase()}
          </Link>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          change(key.trim());
        }}
      >
        <input
          aria-label="Mint"
          value={key}
          onChange={(e) => write(e.target.value)}
          placeholder="Solana mint"
        />
        <button>Open market</button>
        <button type="button" onClick={() => change(SOL)}>
          SOL
        </button>
        <button type="button" onClick={() => add(mint)}>
          + Watchlist
        </button>
      </form>
      {error && (
        <p role="alert" className="warn">
          {error}
        </p>
      )}
      {!user && (
        <small>
          Testnet · Virtual portfolio · Guest positions expire after 30 minutes
          of inactivity or a server restart.
        </small>
      )}
      {tab === "discover" && (
        <article>
          <h2>Discover Solana</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void search(
                "trending",
                String(new FormData(e.currentTarget).get("q")),
              );
            }}
          >
            <input name="q" placeholder="Search name or ticker" />
            <button>Search</button>
            <button type="button" onClick={() => search("new")}>
              Latest profiles
            </button>
            <button type="button" onClick={() => search("trending")}>
              Top boosts
            </button>
          </form>
          <small>
            DEX Screener · promotional listings, sorted by pool age or 24h
            volume
          </small>
          <div className="tokens">
            {["minLiquidity", "maxCap", "minVolume", "minRatio"].map((k) => (
              <label key={k}>
                {k}
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={filters[k] || ""}
                  onChange={(e) => filter({ ...filters, [k]: e.target.value })}
                />
              </label>
            ))}
            {filtered.map((v) => (
              <button key={v.mint} onClick={() => change(v.mint)}>
                {v.symbol} · ${fmt(+v.priceUsd)}
                <small>
                  Liquidity {fmt(v.liquidityUsd)} · 24h {fmt(v.volumeUsd)}
                </small>
                {v.mint.slice(0, 8)}
              </button>
            ))}
          </div>
          <button
            onClick={() => {
              navigate("/app/trading/scanner?mint=" + encodeURIComponent(mint));
              edit(
                filtered
                  .slice(0, 15)
                  .map((x) => x.mint)
                  .join("\n"),
              );
            }}
          >
            Load discovery queue
          </button>
        </article>
      )}
      {tab === "scanner" && (
        <article>
          <h3>Multi-token scanner · {state?.status || "MANUAL"}</h3>
          <div className="tokens">
            {Object.values<any>(state?.rows || {}).map((r) => (
              <button key={r.mint} onClick={() => change(r.mint)}>
                {r.symbol || r.mint.slice(0, 6)} · {r.status}
                <small>
                  {fmt(r.change)}% · Acc {fmt(r.previous)} → {fmt(r.score)}
                </small>
                {r.reason}
                <small>{r.veto}</small>
              </button>
            ))}
          </div>
          <details open={tab === "scanner"}>
            <summary>Watchlist · first five active, remaining queued</summary>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                void post("scanner/start", {
                  mints: split(queue),
                  pins: split(pins),
                  watch: split(watch),
                  auto: fd.has("auto"),
                  windowSeconds: Number(fd.get("seconds")),
                });
              }}
            >
              <textarea
                rows={5}
                value={queue}
                onChange={(e) => edit(e.target.value)}
                placeholder="Mints, one per line"
              />
              <input
                value={pins}
                placeholder="Pinned mints"
                onChange={(e) => pin(e.target.value)}
              />
              <input
                value={watch}
                placeholder="Wallets to track"
                onChange={(e) => track(e.target.value)}
              />
              <label>
                Window (s)
                <input
                  name="seconds"
                  type="number"
                  defaultValue={state?.windowSeconds || 420}
                />
              </label>
              <label>
                Rotate
                <input name="auto" type="checkbox" defaultChecked />
              </label>
              <button>Start / replace</button>
            </form>
            <div className="nxrow">
              {["pause", "resume", "stop", "rotate"].map((k) => (
                <button key={k} onClick={() => post("scanner/" + k, { mint })}>
                  {k === "rotate" ? "Rotate selected" : k}
                </button>
              ))}
            </div>
            <Details
              label="Queue and last rotation"
              value={[state?.queue, state?.rotation]}
            />
          </details>
        </article>
      )}
      {tab === "strategies" && state && (
        <article>
          <h3>
            {user ? "Private" : "Testnet"} rules · version {state.version}
          </h3>
          {["strategy", "limits"].map((k) => (
            <form
              key={k + state.version}
              onSubmit={(e) => {
                e.preventDefault();
                void post(
                  k === "strategy" ? "strategies" : "risk/limits",
                  Object.fromEntries(
                    [...new FormData(e.currentTarget)].map(([key, v]) => [
                      key,
                      isNaN(Number(v)) ? v : Number(v),
                    ]),
                  ),
                );
              }}
            >
              {Object.entries<any>(state[k]).map(([key, v]) => (
                <label key={key}>
                  {key}
                  {typeof v === "string" ? (
                    <select name={key} defaultValue={v}>
                      {(key === "join" ? ["AND", "OR"] : names).map((n) => (
                        <option key={n}>{n}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      name={key}
                      type="number"
                      step="any"
                      defaultValue={v}
                    />
                  )}
                </label>
              ))}
              <button>Save {k}</button>
            </form>
          ))}
          <small>
            USD capital and size · exposure, token, loss and risk limits in % ·
            costs in bps · duration in minutes · age and cooldown in seconds.
            Trailing and break-even use percentages. Zero disables each rule. A
            raised stop never moves down. Gaps can produce a loss.
          </small>
          <button
            onClick={() =>
              post("risk/emergency-stop", { halted: !state.halted })
            }
          >
            {state.halted ? "Resume entries" : "Emergency stop"}
          </button>
        </article>
      )}
      {tab === "portfolio" && state && (
        <Portfolio key={user?.id} s={state} mint={mint} post={post} run={run} />
      )}
      {tab === "alerts" && state && (
        <Alerts key={user?.id} s={state} mint={mint} post={post} run={run} />
      )}
      {tab === "battle" && <Battle />}
      {tab === "backtesting" && state && (
        <Replay key={user?.id} s={state} data={data} run={run} />
      )}
      {(tab === "terminal" || tab === "backtesting") && (
        <div className="nxgrid">
          <article>
            <h2>
              {m?.symbol || "Market"} ·{" "}
              {m ? "$" + fmt(+m.priceUsd) : "Awaiting feed"}
            </h2>
            <small>
              {m?.source} · {m?.dex} · {m?.poolAddress}{" "}
              {m && new Date(m.timestamp).toLocaleTimeString()}
            </small>
            <Stats
              values={{
                Liquidity: m?.liquidityUsd,
                "24h volume": m?.volumeUsd,
                "Market cap": m?.marketCapUsd,
                "1h %": m?.change?.h1,
              }}
            />
            <div className="nxrow">
              {[
                "1s",
                "5s",
                "15s",
                "30s",
                "1m",
                "5m",
                "15m",
                "1h",
                "4h",
                "1d",
                "1w",
              ].map((k) => (
                <button
                  className={k === frame ? "on" : ""}
                  key={k}
                  onClick={() => period(k)}
                >
                  {k}
                </button>
              ))}
            </div>
            <button onClick={() => toggle(!indicative)}>
              {indicative ? "Show trade candles" : "Show sampled marks"}
            </button>
            {indicative ||
            (data?.feed?.status === "UNAVAILABLE" && frame === "1m") ? (
              <>
                <small className="warn">
                  DEX Screener · observed 1m price marks only · no trade volume
                </small>
                <Chart
                  data={{
                    feed: {
                      pool: m?.poolAddress,
                      frame: "marks",
                      bars: data?.observations,
                    },
                  }}
                />
              </>
            ) : (
              <Chart data={data} />
            )}
            {data?.feed?.reference && (
              <small className="warn">
                {data.feed.source} · Reference candles only. Pool orders and
                replays use DEX data.
              </small>
            )}
            {data?.direct && (
              <small className="warn">
                Browser observations · Display only. Orders and replays use
                server data.
              </small>
            )}
            <small>
              GeckoTerminal · {data?.feed.status} · {data?.feed.bars.length}{" "}
              bars · {data?.feed.gaps.length} gaps · sampled trades below 1m
            </small>
            <Stats
              values={{
                RSI: t?.rsi,
                MACD: t?.macd,
                ATR: t?.atr,
                "Relative volume": t?.relativeVolume,
                "Swing high": t?.high,
                "Swing low": t?.low,
              }}
            />
            <Details label="All indicators · closed bars" value={t} />
            <h3>Order flow · 7m sample</h3>
            <Stats
              values={{
                Buys: f?.buys,
                Sells: f?.sells,
                "Delta USD": f?.delta,
                Buyers: f?.buyers,
                "Sample seconds": f?.span,
                "Top buy share": f?.concentration,
              }}
            />
            <Details label="Trades" value={f?.recent} />
            <details>
              <summary>Wallets by volume · inspect FIFO</summary>
              {f?.top.map((w: any) => (
                <p key={w.wallet}>
                  <Link to={"/app/security/wallet/" + w.wallet}>
                    {w.wallet}
                  </Link>{" "}
                  · net USD {fmt(w.net)}
                </p>
              ))}
            </details>
          </article>
          <article>
            <h3>NEXUS Decision</h3>
            {user && data && (
              <button
                onClick={() =>
                  window.dispatchEvent(
                    new CustomEvent("nexus.explain", {
                      detail: JSON.stringify({
                        mint,
                        frame,
                        status: signal?.state,
                        reason: signal?.reason,
                        observed: m?.timestamp,
                        price: m?.priceUsd,
                        indicators: t,
                        factors: f?.factors,
                        assessment: a?.executionPolicy,
                        coverage: a?.coverage,
                        source: data?.direct ? "browser" : "server",
                        scan: Object.values<any>(state?.rows || {}).map((r) => [
                          r.mint,
                          r.score,
                          r.reason,
                        ]),
                      }).slice(0, 3200),
                    }),
                  )
                }
              >
                Ask NEXUS AI about this view
              </button>
            )}
            <select value={strategy} onChange={(e) => choose(e.target.value)}>
              {names.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
            <small>
              Technical reading · {data?.feed?.source} · {frame}
            </small>
            <div className="nx-reading" aria-live="polite">
              <h2>{status}</h2>
              <p>{why}</p>
              {reading?.missing && (
                <button
                  onClick={() => {
                    period(strategy === "SWING" ? "1h" : "1m");
                    reload();
                  }}
                >
                  Refresh {strategy === "SWING" ? "1h" : "1m"}
                </button>
              )}
              {!reading?.missing &&
                !f &&
                ["ALPHA", "WHALE"].includes(strategy) && (
                  <button onClick={() => choose("MOMENTUM")}>
                    Use Momentum
                  </button>
                )}
            </div>
            <div className="nx-policy">
              <b>
                Virtual entry ·{" "}
                {signal?.state === "BLOCKED"
                  ? "Blocked"
                  : signal?.expiresAt <= now
                    ? "Expired"
                    : signal?.state?.replaceAll("_", " ") || "Pending"}
              </b>
              <small>{signal?.reason}</small>
              {signal?.state === "BLOCKED" &&
                a?.exclusionReasons?.length > 0 && (
                  <small>{a.exclusionReasons.slice(0, 3).join(" · ")}</small>
                )}
            </div>
            <Stats
              values={{
                Accumulation: f?.score,
                SENTINEL: a?.score,
                "Coverage %": a?.coverage,
                Confirmation: reading?.confirmation,
                Invalidation: reading?.stop,
                Target: reading?.target,
              }}
            />
            <small>{f?.status} · experimental weights</small>
            <Details label="Accumulation factors" value={f?.factors} />
            <div className="nxrow">
              <button disabled={loading} onClick={assess}>
                {loading ? "Assessing…" : "Refresh SENTINEL"}
              </button>
              <Link to={"/report/solana/" + mint}>Risk report ↗</Link>
            </div>
            <Details label="Decision evidence" value={signal} />
            {user && (
              <>
                <h3>Jupiter</h3>
                <form
                  key={mint}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const fields = Object.fromEntries(
                      new FormData(e.currentTarget),
                    );
                    price(null);
                    void run(async () => price(await get("quotes", fields)));
                  }}
                >
                  <input name="input" defaultValue={mint} />
                  <input
                    name="output"
                    defaultValue={mint === USDC ? SOL : USDC}
                  />
                  <label>
                    Raw input units
                    <input name="amount" required pattern="[1-9][0-9]*" />
                  </label>
                  <button>Quote</button>
                </form>
                {quote && Date.parse(quote.expires) <= now ? (
                  <small>Quote expired</small>
                ) : (
                  quote && <pre>{JSON.stringify(quote, null, 2)}</pre>
                )}
                <a href="https://jup.ag/" rel="noreferrer" target="_blank">
                  Open Jupiter ↗
                </a>
              </>
            )}
            {state && (
              <>
                <div className="nxrow">
                  {["signals", "scanner/history", "strategies/versions"].map(
                    (p) => (
                      <button
                        key={p}
                        onClick={() =>
                          run(async () => historySet(await get(p)))
                        }
                      >
                        {p}
                      </button>
                    ),
                  )}
                </div>
                {history && <pre>{JSON.stringify(history, null, 2)}</pre>}
              </>
            )}
          </article>
        </div>
      )}
    </section>
  );
}
