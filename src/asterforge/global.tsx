import { Drafts } from "./command";
import { randomUUID } from "#/utils/random-uuid";
import { labels } from "./global-labels";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router";
import {
  createChart,
  CandlestickSeries,
  HistogramSeries,
  createSeriesMarkers,
  ColorType,
  type UTCTimestamp,
} from "lightweight-charts";
import { api, useSession } from "./core-client";
import { Face, team } from "./team";
import { candles, type Tick } from "./global-bars";
import "./global.css";
type Signal = {
  state: string;
  strategy: string;
  price: number;
  stop: number;
  target: number;
  observed: number;
  sentinel: string;
  reason: string;
  metrics?: Record<string, number | string | boolean | null>;
  frames?: Record<string, Signal["metrics"] | null>;
};
type Market = {
  name: string;
  symbol: string;
  contract: string;
  units: string;
  usd: string;
  balance: string;
  pending: string;
  cost: string;
  realized: string;
  auto: boolean;
  signal: Signal | null;
  due: string;
};
type Entry = Tick & {
  agent: string;
  quantity: string;
  symbol: string;
  id: string;
  fee: string;
};
type DataSet = {
  worker: string;
  wallet: { cash: string; stake: string; available: string; total: string };
  guest: boolean;
  account: string;
  markets: Market[];
  tape?: string;
  trades: Entry[];
  events: Entry[];
  mine: Entry[];
};
const fmt = (n: number | string) =>
  ((Number(n) || 0) / 1e6).toLocaleString("en-US", {
    maximumFractionDigits: 6,
  });
function Chart({ tape, signal }: { tape: Entry[]; signal: Signal | null }) {
  const ref = useRef<HTMLDivElement>(null);
  const [interval, choose] = useState(60);
  const populated = tape.length > 0;
  const update = useRef<(entries: Entry[], decision: Signal | null) => void>(
    () => {},
  );
  useEffect(() => {
    if (!ref.current) return;
    const chart = createChart(ref.current, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: "#bab9cf",
      },
      timeScale: { timeVisible: true },
      grid: {
        vertLines: { color: "#ffffff08" },
        horzLines: { color: "#ffffff08" },
      },
    });
    const prices = chart.addSeries(CandlestickSeries, {
      priceFormat: { type: "price", precision: 6, minMove: 0.000001 },
    });
    const volume = chart.addSeries(HistogramSeries, {
      priceScaleId: "volume",
      priceFormat: { type: "volume" },
    });
    volume
      .priceScale()
      .applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
    const markers = createSeriesMarkers(prices, []);
    const lines: ReturnType<typeof prices.createPriceLine>[] = [];
    let first = "",
      barCount = 0;
    let previous: Entry[] = [];
    update.current = (entries, decision) => {
      const bars = candles(entries, interval).map((b) => ({
        ...b,
        time: b.time as UTCTimestamp,
      }));
      const column = (bar: (typeof bars)[number]) => ({
        time: bar.time,
        value: bar.volume,
        color: "#9d85ff66",
      });
      const append =
        previous.length > 0 &&
        entries.length >= previous.length &&
        previous[0].id === entries[0]?.id &&
        previous.at(-1)?.id === entries[previous.length - 1]?.id;
      if (!append) {
        prices.setData(bars);
        volume.setData(bars.map(column));
      } else if (previous.length !== entries.length) {
        for (const bar of bars.slice(Math.max(0, barCount - 1))) {
          prices.update(bar);
          volume.update(column(bar));
        }
      }
      previous = entries;
      barCount = bars.length;
      markers.setMarkers(
        entries.slice(-25).map((e) => {
          const buy = e.action === "buy";
          return {
            time: (Math.floor(Date.parse(e.created) / 1000 / interval) *
              interval) as UTCTimestamp,
            position: buy ? "belowBar" : "aboveBar",
            shape: buy ? "arrowUp" : "arrowDown",
            color: buy ? "#48dca4" : "#ff8292",
            text: e.action.toUpperCase(),
          };
        }),
      );
      for (const line of lines.splice(0)) prices.removePriceLine(line);
      if (decision?.sentinel === "PASS")
        for (const [title, price] of [
          ["Entry", decision.price],
          ["Stop", decision.stop],
          ["Target", decision.target],
        ] as const)
          lines.push(
            prices.createPriceLine({ price, title, color: "#b28aff" }),
          );
      if (entries.length && first !== entries[0].symbol) {
        first = entries[0].symbol;
        chart.timeScale().fitContent();
      }
    };
    return () => {
      update.current = () => {};
      chart.remove();
    };
  }, [interval, populated]);
  useEffect(() => update.current(tape, signal), [tape, signal, interval]);
  return (
    <>
      <select
        aria-label={labels.candle_period}
        value={interval}
        onChange={(e) => choose(+e.target.value)}
      >
        {[60, 300, 900, 3600, 14400, 86400].map((n, i) => (
          <option key={n} value={n}>
            {labels.periods[i]}
          </option>
        ))}
      </select>
      {tape.length ? (
        <div ref={ref} className="tn-chart" />
      ) : (
        <p>{labels.waiting_for_the_first_trade}</p>
      )}
    </>
  );
}
function History({ items }: { items: Entry[] }) {
  return (
    <>
      {items.map((e) => (
        <div key={e.id} className="tn-row">
          <small>{new Date(e.created).toLocaleString()}</small>
          <b>
            {e.agent} · {e.action}
          </b>
          <span>
            {e.symbol
              ? fmt(e.quantity) + " " + e.symbol
              : e.quantity + " ASTERF"}
          </span>
          <span>
            {fmt(e.usd)} {labels.usd_fee}
            {fmt(e.fee)}
          </span>
        </div>
      ))}
    </>
  );
}
export default function Global({
  page,
  header,
  tools,
  advanced,
}: {
  page: string;
  header: ReactNode;
  tools: ReactNode;
  advanced?: ReactNode;
}) {
  const user = useSession();
  const location = useLocation();
  const [data, set] = useState<DataSet>(),
    [error, report] = useState(""),
    [live, status] = useState(false),
    [busy, wait] = useState(false);
  const [selected, select] = useState(""),
    [index, move] = useState(0),
    [history, scroll] = useState(0);
  const [name, rename] = useState<string>(location.state?.brief?.name || ""),
    [symbol, ticker] = useState(""),
    [amount, size] = useState("10");
  const reload = useRef(() => {});
  const lock = useRef(false);
  const [expanded, expand] = useState(false);
  useEffect(() => {
    let closed = false,
      pending = false,
      again = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const source = new EventSource("/api/v1/global/stream");
    const refresh = async () => {
      if (pending) {
        again = true;
        return;
      }
      clearTimeout(retry);
      pending = true;
      try {
        const next = await api<DataSet>(
          "global?page=" +
            index +
            "&history=" +
            history +
            (selected ? "&symbol=" + selected : ""),
        );
        if (!closed) {
          set(next);
          if (!selected && next.tape) select(next.tape);
          status(true);
        }
      } catch (e) {
        if (!closed) {
          set(undefined);
          status(false);
          report(String(e));
          retry = setTimeout(refresh, 10000);
        }
      } finally {
        pending = false;
        if (again && !closed) {
          again = false;
          void refresh();
        }
      }
    };
    reload.current = () => void refresh();
    source.onmessage = reload.current;
    source.onerror = () => status(false);
    return () => {
      closed = true;
      clearTimeout(retry);
      source.close();
    };
  }, [index, history, selected, user?.id]);
  const markets = data?.markets || [],
    m = markets.find((x) => x.symbol === data?.tape) || markets[0],
    s = m?.signal;
  const wallet = data?.wallet;
  async function submit(action: string, market = m) {
    if (lock.current || !data || !live) return;
    lock.current = true;
    wait(true);
    report("");
    const stake = ["stake", "unstake"].includes(action);
    const quantity = stake
      ? +amount
      : ["buy", "sell"].includes(action)
        ? Math.round(+amount * 1e6)
        : 1;
    const body = {
      action,
      account: data.account,
      amount: quantity,
      symbol:
        action === "launch"
          ? symbol
          : stake || action === "all"
            ? undefined
            : market?.symbol,
      name: action === "launch" ? name : undefined,
    };
    const id = randomUUID();
    try {
      const send = () => api<{ more?: boolean }>("global", "POST", body, id);
      let response;
      try {
        response = await send();
      } catch (e) {
        if (e instanceof TypeError || e instanceof DOMException)
          response = await send();
        else throw e;
      }
      if (response.more)
        report("100 rewards claimed. Claim again to continue.");
      if (action === "launch") {
        move(0);
        select(symbol);
        rename("");
        ticker("");
      }
      reload.current();
    } catch (e) {
      report(String(e) + " · Check limits, balance and ticker.");
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  const input = (
    <input
      type="number"
      aria-label={labels.amount}
      min="0"
      step="any"
      value={amount}
      onChange={(e) => size(e.target.value)}
    />
  );
  const staking = page === "mining";
  return (
    <main className="df-inner">
      <header>
        {header}
        {tools}
      </header>
      {page === "projects" && <Drafts />}
      <div className="tn">
        <div className="tn-row">
          <b>
            {labels.global_testnet}
            {live ? labels.connected : labels.reconnecting}
          </b>
          {data && (
            <small>
              {data.guest ? labels.guest_this_browser : labels.wallet_account}{" "}
              {labels.virtual_funds_only} · Worker {data.worker}
            </small>
          )}
          <Link to="/app/forge/create">{labels.new_project}</Link>
        </div>
        {error && (
          <p role="alert">
            {error}{" "}
            <button
              onClick={() => {
                report("");
                reload.current();
              }}
            >
              {labels.refresh}
            </button>
          </p>
        )}
        {wallet && data && (
          <>
            <section className="df-panel tn-row">
              <b>
                ${fmt(wallet.cash)} {labels.usd}
              </b>
              <span>
                {wallet.available} {labels.asterf_available}
              </span>
              <span>
                {wallet.stake} {labels.staked}{" "}
                {+wallet.total
                  ? ((100 * +wallet.stake) / +wallet.total).toFixed(3)
                  : 0}
                {labels.of} {wallet.total}
              </span>
            </section>
            {["home", "my-agents"].includes(page) && (
              <div className="tn-team">
                {team.map(([agent, role, path], i) => (
                  <Link
                    className="df-panel"
                    key={agent}
                    to={"/app/" + (i ? path : "forge")}
                  >
                    <div className="venture">
                      <Face id={i} size={72} />
                    </div>
                    <b>{agent}</b>
                    <small>{role}</small>
                    <span>
                      {
                        [
                          labels.open_the_forge,
                          data.events.find((e) => e.action === labels.launch)
                            ?.symbol || labels.no_recent_launch,
                          s?.sentinel || labels.waiting,
                          s?.state || labels.waiting,
                          wallet.total + labels.stakedLabel,
                        ][i]
                      }
                    </span>
                  </Link>
                ))}
              </div>
            )}
            {page === "launchpad" && (
              <section className="df-panel">
                <h3>{labels.genesis_public_launch}</h3>
                <p>{labels.launchTerms}</p>
                <div className="tn-row">
                  <input
                    placeholder={labels.public_name}
                    value={name}
                    maxLength={32}
                    onChange={(e) => rename(e.target.value)}
                  />
                  <input
                    placeholder={labels.ticker}
                    value={symbol}
                    maxLength={10}
                    onChange={(e) => ticker(e.target.value.toUpperCase())}
                  />
                  <button
                    disabled={
                      busy ||
                      !live ||
                      name.trim().length < 2 ||
                      !/^[A-Z][A-Z0-9]{1,9}$/.test(symbol)
                    }
                    onClick={() => submit(labels.launch)}
                  >
                    {labels.publish_launch}
                  </button>
                </div>
              </section>
            )}
            {staking && (
              <section className="df-panel">
                <h3>{labels.helios_asterf}</h3>
                <div className="tn-row">
                  {input}
                  {labels.staking.map((op) => (
                    <button
                      key={op}
                      disabled={busy || !live}
                      onClick={() => submit(op)}
                    >
                      {op === "all" ? labels.claim_all : op}
                    </button>
                  ))}
                </div>
              </section>
            )}
            <section className="df-panel">
              <div className="tn-row">
                <h3>{staking ? labels.rewards : labels.shared_markets}</h3>
                <button
                  disabled={!index}
                  onClick={() => {
                    move(index - 1);
                    select("");
                  }}
                >
                  {labels.previous}
                </button>
                <button
                  disabled={markets.length < 30}
                  onClick={() => {
                    move(index + 1);
                    select("");
                  }}
                >
                  {labels.next}
                </button>
              </div>
              {!markets.length && (
                <Link to="/app/launchpad">
                  {labels.no_launches_here_open_genesis}
                </Link>
              )}
              {markets.map((t) => (
                <div className="tn-row" key={t.symbol}>
                  <button
                    aria-pressed={t === m}
                    onClick={() => select(t.symbol)}
                  >
                    {t.name} · {t.symbol}
                  </button>
                  <span>${(+t.usd / +t.units).toFixed(6)}</span>
                  <span>
                    {fmt(t.balance)} {labels.held}
                  </span>
                  <span>
                    {fmt(t.pending)} {labels.pending}
                  </span>
                  {+t.pending > 0 && (
                    <button
                      disabled={busy || !live}
                      onClick={() => submit("claim", t)}
                    >
                      {labels.claim}
                    </button>
                  )}
                </div>
              ))}
            </section>
            {m && !staking && (
              <section className="df-panel">
                <h3>
                  {m.symbol} {labels.usd_testnet_pool}
                </h3>
                <small>
                  {m.contract}
                  {labels.poolDivider}
                  {fmt(m.usd)} {labels.depth}
                  {fmt((1e12 * +m.usd) / +m.units)} {labels.market_cap}
                </small>
                <Chart tape={data.trades} signal={s} />
                <div className="tn-row">
                  {input}
                  <button
                    disabled={busy || !live}
                    onClick={() => submit("buy")}
                  >
                    {labels.buy_with_usd}
                  </button>
                  <button
                    disabled={busy || !live}
                    onClick={() => submit("sell")}
                  >
                    {labels.sell_tokens}
                  </button>
                  <small>{labels.feeNotice}</small>
                </div>
                <p>
                  {labels.realized}
                  {fmt(m.realized)} {labels.open_pnl}
                  {fmt((+m.balance * +m.usd) / +m.units - Number(m.cost))}
                </p>
                <h3>
                  {labels.nexus}
                  {s?.state || labels.waiting}
                </h3>
                {s && (
                  <>
                    <p>
                      {labels.sentinel} {s.sentinel} · {s.reason}
                    </p>
                    <small>
                      {labels.testnet_amm}{" "}
                      {s.observed
                        ? new Date(s.observed).toLocaleString()
                        : labels.no_trades}{" "}
                      · {s.strategy}
                    </small>
                    {s.frames &&
                      [300, 900, 3600, 14400, 86400].map((period, i) => {
                        const frame = s.frames?.[period];
                        return (
                          <details key={period}>
                            <summary>
                              {labels.periods[i + 1]} ·{" "}
                              {frame
                                ? String(frame.count) + " closed candles"
                                : "Insufficient continuous history"}
                            </summary>
                            {frame &&
                              Object.entries(frame).map(([k, v]) => (
                                <span key={k}>
                                  {k} {String(v ?? "—")} ·{" "}
                                </span>
                              ))}
                          </details>
                        );
                      })}
                    {s.metrics && (
                      <details>
                        <summary>{labels.text_1m_indicators}</summary>
                        {Object.entries(s.metrics).map(([k, v]) => (
                          <span key={k}>
                            {k} {String(v ?? "—")} ·{" "}
                          </span>
                        ))}
                      </details>
                    )}
                  </>
                )}
                <p>{labels.auto_manages_the_entire_holding}</p>
                <button
                  disabled={busy || !live}
                  onClick={() => submit(m.auto ? "disable" : "enable")}
                >
                  {m.auto ? labels.disable : labels.enable}{" "}
                  {labels.auto_trading}
                </button>
              </section>
            )}
            <div className="tn-row">
              <h3>{labels.activity}</h3>
              <button disabled={!history} onClick={() => scroll(history - 1)}>
                {labels.newer}
              </button>
              <button
                disabled={Math.max(data.events.length, data.mine.length) < 25}
                onClick={() => scroll(history + 1)}
              >
                {labels.older}
              </button>
            </div>
            <section className="df-panel">
              <h3>{labels.public_ledger}</h3>
              <History items={data.events} />
            </section>
            <section className="df-panel">
              <h3>{labels.my_history}</h3>
              <History items={data.mine} />
            </section>
          </>
        )}
        {advanced && (
          <details onToggle={(e) => expand(e.currentTarget.open)}>
            <summary>{labels.advanced_tools}</summary>
            {expanded && advanced}
          </details>
        )}
      </div>
    </main>
  );
}
