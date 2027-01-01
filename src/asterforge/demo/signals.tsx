import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { PiArrowRight, PiMagnifyingGlass, PiShieldCheck } from "react-icons/pi";
import { api } from "../core-client";
import { Face } from "../team";
import { eligible, inspect } from "./screening";
import { liquid, listing, price } from "./pools";
import { Coin } from "./mining";
import type { State } from "./schema";
import { validAddress } from "./data";
import "./guide.css";

const text = {
  hours: "h",
  checks: "Launch checks",
  sentinel: "Ask SENTINEL",
  nexus: "Ask NEXUS",
  placeholder: "Paste a Solana token address or URL",
  busy: "Analyzing…",
  bad: "Unable to resolve this token. Check its address and try again.",
  title: "NEXUS · Trading signals",
  intro:
    "I watch Testnet launches and check risk with SENTINEL. Choose a token for a read-only Solana market analysis.",
  security: "Send a token to SENTINEL for a Solana risk report.",
  gems: "Find early gems",
  entries: "Find established entries",
  local: "Testnet watchlist",
  empty: "Waiting for active launches.",
  choose: "Strategy",
  auto: "Automatic",
  no: "No qualifying pairs with confirmed age and liquidity. Try another token.",
  unavailable: "Market data unavailable. No entry signal.",
  main: "Solana Mainnet · Read only",
  wait: "Wait",
  blocked: "Blocked",
  entry: "Entry setup",
  exit: "Exit watch",
  stale: "Expired · Refresh analysis",
  risk: "Risk report",
  confirmation: "Confirmation",
  stop: "Invalidation",
  target: "Target",
  refresh: "Refresh",
  age: "Pair age",
  missing: "Not enough recent candles",
  trend: "Trend",
  checking: "Checking candidates…",
  pool: "View launch",
  details: "View checks",
  setup: "Testnet setup",
  disabled: "Agent paused",
  guard: "SENTINEL review required",
  watch: "Watching",
  new: "Early launch",
  old: "Established pair",
  test: "Local Testnet prices · virtual funds",
  rules:
    "Early pairs are under 24 hours old. Established pairs are at least 7 days old. NEXUS checks up to three liquid candidates from DEX Screener, including promoted pairs. A listing is not an entry signal.",
  noMatch: "No entry confirmed.",
  offline: "Signal unavailable",
  mode: "NEXUS analysis",
  closed: "Closed",
  unknown: "Unknown",
  asOf: "Updated",
  scanning: "Reviewing ",
  source: "DEX Screener",
  waiting: "Waiting for price history",
  tokens: "token",
  safety: "Security",
  breakout: "Breakout",
  pullback: "Pullback",
  range: "Range",
  flat: "Flat",
  up: "Rising",
  down: "Falling",
  candidate: "Candidate",
  confirmed: "Confirmed",
  notReady: "Waiting for confirmation",
  limited: "No eligible pairs in this sample.",
  denied: "Risk checks pending",
  testWait: "Needs a recent security review",
  stage: "Review token",
  recheck: "Analyze again",
};
type Pair = {
  mint: string;
  symbol: string;
  createdAt: number | null;
  liquidityUsd: number | null;
  volumeUsd: number | null;
  marketCapUsd: number | null;
};
type Analysis = {
  market: Pair;
  signal: {
    state: string;
    at: number;
    expiresAt: number;
    reason: string;
    strategy: { name: string };
    price: number;
    stop: number | null;
    target: number | null;
    confirmation: number | null;
  };
  feed: { frame: string; reference?: boolean };
  reading: { missing: boolean };
  ta?: { high?: string; low?: string; breakout?: boolean };
};
const day = 86400000;
function usd(n: number | null) {
  return n != null && Number.isFinite(n) && n > 0
    ? "$" + n.toLocaleString("en-US", { maximumSignificantDigits: 6 })
    : "—";
}
function status(d: Analysis, now: number) {
  const a = d.signal;
  if (!(now < a.expiresAt && now - a.at <= 60000)) return text.stale;
  if (a.state === "BLOCKED") return text.blocked;
  if (d.feed.reference || d.reading.missing) return text.missing;
  if (a.state === "BUY_SETUP") return text.entry;
  if (["INVALIDATED", "SELL_SETUP"].includes(a.state)) return text.exit;
  return text.wait;
}
export function AgentInput({
  inspectMint,
  busy = false,
}: {
  inspectMint?: (mint: string) => Promise<void>;
  busy?: boolean;
}) {
  const [value, set] = useState(""),
    [loading, wait] = useState(false),
    [error, tell] = useState("");
  const nav = useNavigate();
  return (
    <div className="af-ask">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!value.trim() || loading || busy) return;
          tell("");
          wait(true);
          try {
            const input = value.trim();
            const mint = validAddress(input)
              ? input
              : (
                  await api<{ mint: string }>(
                    "security/analyze/resolve?input=" +
                      encodeURIComponent(input),
                  )
                ).mint;
            if (!validAddress(mint)) throw Error();
            if (inspectMint) await inspectMint(mint);
            else nav("/app/security/token/" + mint);
          } catch {
            tell(text.bad);
          } finally {
            wait(false);
          }
        }}
      >
        <input
          aria-label={text.placeholder}
          placeholder={text.placeholder}
          value={value}
          maxLength={512}
          onChange={(e) => set(e.target.value)}
          required
        />
        <button
          className="df-primary"
          disabled={busy || loading || !value.trim()}
        >
          <PiArrowRight />
          {loading ? text.busy : inspectMint ? text.nexus : text.sentinel}
        </button>
      </form>
      {error && <small role="alert">{error}</small>}
    </div>
  );
}
export function Signals({ s }: { s: State }) {
  const [params] = useSearchParams();
  const [data, set] = useState<Analysis[]>([]),
    [busy, wait] = useState(false),
    [message, tell] = useState(""),
    [strategy, choose] = useState("AUTO"),
    [now, time] = useState(Date.now);
  const run = useRef(0);
  const mint = params.get("mint");
  async function evaluate(ids: string[], plan: string) {
    const key = ++run.current;
    wait(true);
    tell("");
    set([]);
    const output: Analysis[] = [];
    for (const id of ids) {
      if (run.current !== key) return;
      try {
        const path = encodeURIComponent(id);
        await api("security/assessment/" + path).catch(() => null);
        if (run.current !== key) return;
        const d = await api<Analysis>(
          "trading/markets/" +
            path +
            "/decision?frame=" +
            (plan === "SWING" ? "1h" : "5m") +
            "&strategy=" +
            plan,
        );
        if (d.market.mint === id && d.signal && d.reading && d.feed)
          output.push(d);
        if (run.current === key) {
          time(Date.now());
          set([...output]);
        }
      } catch {
        continue;
      }
    }
    if (run.current === key) {
      wait(false);
      if (output.length !== ids.length) tell(text.unavailable);
    }
  }
  useEffect(() => {
    if (mint && validAddress(mint)) void evaluate([mint], "AUTO");
    const timer = setInterval(() => time(Date.now()), 1000);
    return () => {
      clearInterval(timer);
      run.current++;
    };
  }, [mint]);
  async function discover(early: boolean) {
    const key = ++run.current;
    wait(true);
    set([]);
    tell("");
    try {
      const pairs = await api<Pair[]>(
        "trading/discover/" + (early ? "new" : "trending"),
      );
      if (run.current !== key) return;
      const ids = pairs
        .filter((p) => {
          const age = Date.now() - Number(p.createdAt);
          return (
            validAddress(p.mint) &&
            p.createdAt &&
            age >= 0 &&
            (early ? age < day : age >= 7 * day) &&
            (p.liquidityUsd ?? 0) >= 250000 &&
            (p.volumeUsd ?? 0) >= 50000 &&
            (!early ||
              (p.marketCapUsd != null &&
                p.marketCapUsd > 0 &&
                p.marketCapUsd <= 5000000 &&
                Number(p.volumeUsd) / p.marketCapUsd >= 0.3))
          );
        })
        .slice(0, 3)
        .map((p) => p.mint);
      if (!ids.length) {
        tell(text.no);
        wait(false);
        return;
      }
      await evaluate(ids, strategy);
    } catch {
      if (key === run.current) {
        tell(text.unavailable);
        wait(false);
      }
    }
  }
  const rows = s.economy.pools
    .filter((p) => liquid(listing(s, p)))
    .map((p) => {
      const x = listing(s, p),
        risk = inspect(s, p),
        history = x.history.slice(-6),
        last = price(x, p.c);
      const high = Math.max(...history.slice(0, -1)),
        low = Math.min(...history.slice(0, -1));
      const trend =
        history.length < 4
          ? text.waiting
          : last > high
            ? text.breakout
            : last < low
              ? text.pullback
              : last > history[0]
                ? text.up
                : last < history[0]
                  ? text.down
                  : text.range;
      const ok =
        eligible(s, p) &&
        !s.paused &&
        s.agents.some((a) => a.role === "Trading" && a.status === "Active");
      const label =
        risk.verdict === "Blocked"
          ? text.blocked
          : !s.desk.enabled || s.paused
            ? text.disabled
            : !ok
              ? text.watch
              : trend === text.breakout &&
                  x.stage === "Curve" &&
                  p.c.type !== "Presale"
                ? text.setup
                : text.wait;
      return { p, label, trend, risk, last };
    })
    .sort(
      (a, b) =>
        Number(b.label === text.setup) - Number(a.label === text.setup) ||
        b.risk.score - a.risk.score,
    );
  return (
    <div className="af-guide">
      <div className="df-panel af-coach">
        <div className="venture row">
          <Face id={3} size={60} />
          <div>
            <h2>{text.title}</h2>
            <p>{text.intro}</p>
          </div>
        </div>
        <AgentInput
          busy={busy}
          inspectMint={(id) => evaluate([id], strategy)}
        />
        <div className="af-actions">
          <button disabled={busy} onClick={() => discover(true)}>
            <PiMagnifyingGlass />
            {text.gems}
          </button>
          <button disabled={busy} onClick={() => discover(false)}>
            {text.entries}
          </button>
          <label>
            {text.choose}
            <select
              disabled={busy}
              value={strategy}
              onChange={(e) => {
                const plan = e.target.value;
                choose(plan);
                if (data.length)
                  void evaluate(
                    data.map((d) => d.market.mint),
                    plan,
                  );
              }}
            >
              {["AUTO", "GENESIS", "MOMENTUM", "SWING", "SHIELD"].map((k) => (
                <option key={k} value={k}>
                  {k === "AUTO" ? text.auto : k}
                </option>
              ))}
            </select>
          </label>
        </div>
        <small>{text.rules}</small>
        {(busy || message) && (
          <p role="status">{busy ? text.checking : message}</p>
        )}
      </div>
      {data.map((d) => {
        const v = status(d, now),
          sig = d.signal;
        const age = d.market.createdAt
          ? Math.floor((now - d.market.createdAt) / 3600000)
          : null;
        return (
          <div className="df-panel af-coach" key={d.market.mint}>
            <small>
              {text.main} · {new Date(sig.at).toLocaleTimeString()}
            </small>
            <h3>
              {d.market.symbol} · {v}
            </h3>
            <small>{d.market.mint}</small>
            <b>
              {sig.strategy.name} · {d.feed.frame} · {text.age}{" "}
              {age != null && age >= 0 ? age + text.hours : text.unknown}
            </b>
            <p>
              {d.ta?.breakout
                ? text.breakout
                : d.ta?.low === "LL"
                  ? text.down
                  : d.ta?.high === "HH" && d.ta?.low === "HL"
                    ? text.up
                    : text.watch}{" "}
              · {sig.reason}
            </p>
            {v === text.entry && (
              <div className="af-actions">
                <b>
                  {text.confirmation} {usd(sig.confirmation)}
                </b>
                <b>
                  {text.stop} {usd(sig.stop)}
                </b>
                <b>
                  {text.target} {usd(sig.target)}
                </b>
              </div>
            )}
            <div className="af-actions">
              <Link to={"/app/security/token/" + d.market.mint}>
                <PiShieldCheck />
                {text.risk}
              </Link>
              <button
                disabled={busy}
                onClick={() => evaluate([d.market.mint], strategy)}
              >
                {text.refresh}
              </button>
            </div>
          </div>
        );
      })}
      <div className="df-panel af-coach">
        <h3>{text.local}</h3>
        <small>{text.test}</small>
        {!rows.length && <p>{text.empty}</p>}
        {rows.slice(0, 6).map(({ p, label, trend, risk, last }) => (
          <div key={p.id} className="af-pick">
            <Coin c={p.c} />
            <div>
              <b>{p.c.symbol}</b>
              <small>{usd(last)}</small>
            </div>
            <div>
              <b>{label}</b>
              <small>
                {trend} · {risk.score}/100
              </small>
            </div>
            <Link to={"/app/launchpad?pool=" + p.id}>
              {text.pool}
              <PiArrowRight />
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
