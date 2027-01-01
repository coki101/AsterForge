import { Signals } from "./signals";
import { ventureText } from "#/asterforge/venture-text";
import { Command } from "../command";
import { SentinelCard, Security, LaunchTrading } from "./sentinel";
import { floating } from "./screening";
import {
  PiShieldCheck,
  PiPause,
  PiPlay,
  PiChartLineUp,
  PiChartLineDown,
  PiPencilSimple,
  PiUsersThree,
} from "react-icons/pi";
import { fresh } from "./sol";
import { miningLabels } from "#/asterforge/demo/miningLabels";
import { Mining, Portfolio, rewardValue, Coin } from "./mining";
import { Launches } from "./launchpad";
import {
  active,
  fmt,
  findPool,
  reserve,
  listing,
  liquid,
  price,
} from "./pools";
import { modes } from "./economy-schema";
import { copyPhase } from "#/asterforge/demo/copyPhase";
import { useState, useRef, useEffect, type ReactNode } from "react";
import { Link, useLocation, useSearchParams } from "react-router";
import { Cpu, Rocket, Wallet, Plus, ArrowUpRight, Boxes } from "../icons";
import { Badge, Modal, Portrait, Spark } from "./common";
import {
  project,
  money,
  names,
  roles,
  paths,
  strategies,
  risks,
  markets,
  usd,
} from "./data";
import { change, useSimulation, replaceState, exportFile, csv } from "./store";
import {
  stats,
  entryRules,
  template,
  stop,
  transfer,
  create,
  holdings,
  collect,
  close,
  log,
  ensure,
  pnl,
  warmStart,
  type Agent,
  type State,
} from "./engine";
import { indicators } from "./market";
import { Flow } from "../flow";
import { Market } from "./chart";
function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="df-panel df-info">
      <h3>{title}</h3>
      {children}
    </section>
  );
}
function Rows({ rows }: { rows: (string | number)[][] }) {
  return (
    <div>
      {rows.map((row) => (
        <div className="df-row" key={row.join("-")}>
          {row.map((v, i) => (
            <span key={i}>{v}</span>
          ))}
        </div>
      ))}
    </div>
  );
}
function lookup(s: State, id: number) {
  const a = s.agents.find((x) => x.id === id);
  ensure(a, "Agent no longer available");
  return a;
}
function choice<T extends string>(
  label: string,
  values: readonly T[],
  value: T,
  onChange: (v: T) => void,
) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value as T)}>
        {values.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </label>
  );
}
function Metrics({ s }: { s: State }) {
  const m = stats(s),
    values = [
      money(m.total),
      money(m.trading),
      fmt(s.economy.people.reduce((n, u) => n + u.stake, 0)),
      money(rewardValue(s)),
      m.active +
        Number(s.desk.enabled && !s.paused) +
        " / " +
        (s.agents.length + 1),
    ];
  return (
    <div className="df-metrics">
      {[Wallet, PiChartLineUp, Cpu, Boxes, PiUsersThree].map((Icon, i) => (
        <div
          className="df-panel"
          key={i}
          data-negative={i === 1 && m.trading < 0}
        >
          <small>
            <Icon />
            {
              [
                copyPhase.portfolioValue,
                copyPhase.tradingPnL,
                miningLabels.totalStaked,
                miningLabels.miningRewards,
                copyPhase.activeAgents,
              ][i]
            }
          </small>
          <b>{values[i]}</b>
          {i < 2 && <Spark values={s.series[i]} />}
        </div>
      ))}
    </div>
  );
}
const clock = (time: number) =>
  new Date(time * 1000).toISOString().slice(11, 19);
function Feed({
  s,
  filter = "",
  owner,
  compact = false,
}: {
  s: State;
  filter?: string;
  owner?: number;
  compact?: boolean;
}) {
  const source = compact
    ? [
        ...new Set([
          ...[...roles, "Security"]
            .map((role) => s.events.find((e) => e.role === role))
            .filter((e) => !!e),
          ...s.events,
        ]),
      ]
        .slice(0, 5)
        .sort((a, b) => b.id - a.id)
    : s.events;
  const events = source
    .filter(
      (e) =>
        (!owner || e.owner === owner) &&
        [e.title, e.detail, e.agent, e.role]
          .join(" ")
          .toLowerCase()
          .includes(filter.toLowerCase()),
    )
    .slice(0, compact ? 5 : 400);
  return (
    <section className="df-panel df-feed">
      <h3>{copyPhase.activityFeed}</h3>
      {events.map((e) => {
        const Icon =
          e.role === "Security"
            ? PiShieldCheck
            : e.role === "Mining"
              ? Cpu
              : e.role === "Launchpad"
                ? Rocket
                : e.role === "Treasury"
                  ? Wallet
                  : e.amount < 0
                    ? PiChartLineDown
                    : PiChartLineUp;
        return (
          <div key={e.id} data-role={e.role}>
            <Icon />
            <span>
              <b>{e.title}</b>
              <small>
                {e.agent} · {e.detail}
                {!compact && copyPhase.eventId + e.id + " · " + money(e.amount)}
              </small>
            </span>
            <time title={new Date(e.at * 1000).toISOString()}>
              {clock(e.at)}
            </time>
          </div>
        );
      })}
      {!events.length && <p>{copyPhase.noMatchingActivity}</p>}
    </section>
  );
}
function toggle(id: number) {
  return change((sDraft) => {
    const s = sDraft;
    const a = lookup(s, id);
    a.status = a.status === "Active" ? "Paused" : "Active";
    a.task = a.status;
    log(s, a, a.task, "User control");
  });
}
function Card({ s, a, manage }: { s: State; a: Agent; manage: () => void }) {
  const i = roles.indexOf(a.role),
    paused = a.status !== "Active",
    projects = s.projects.filter((p) => p.owner === a.id),
    p = projects.find((x) => x.stage === "Curve") ?? projects[0],
    pct = (p?.sold ?? 0) / 100;
  const statsList = [
    [
      "PnL",
      money(pnl(s, a) + floating(s, a.id)),
      "Win rate",
      a.trades ? ((100 * a.wins) / a.trades).toFixed(1) + "%" : "—",
    ],
    [
      "Staked",
      fmt(s.economy.people[0].stake),
      "Rewards",
      money(rewardValue(s)),
    ],
    [
      "Graduated",
      projects.filter((x) => x.stage === "Graduated").length,
      "To miners",
      "10%",
    ],
  ][i];
  return (
    <article
      className="df-panel df-card"
      data-role={a.role}
      data-paused={paused || s.paused}
    >
      <Portrait avatar={a.avatar} />
      <div>
        <div className="df-row">
          <Link to={"/app/" + paths[i] + "?agent=" + a.id}>{a.name}</Link>
          <button
            aria-label={(paused ? copyPhase.resume : copyPhase.pause) + a.name}
            onClick={() => toggle(a.id)}
          >
            {paused ? <PiPlay /> : <PiPause />}
          </button>
        </div>
        <button className="df-manage" onClick={manage}>
          AI {a.role}
          <PiPencilSimple />
        </button>
        <strong>
          {s.paused ? copyPhase.simulationPaused : paused ? a.status : a.task}
        </strong>
        {i === 1 ? (
          <div className="df-progress">
            {s.economy.pools
              .filter(active)
              .slice(0, 3)
              .map((item) => (
                <Coin key={item.id} c={item.c} />
              ))}
            <progress
              max={100}
              value={
                s.economy.pools
                  .filter(active)
                  .reduce(
                    (n, item) => n + (100 * item.issued) / reserve(item),
                    0,
                  ) / Math.max(1, s.economy.pools.filter(active).length)
              }
            />
          </div>
        ) : i === 2 ? (
          <div className="df-progress">
            {p && <Coin c={findPool(s, p.id).c} />}
            <progress value={pct} max={100} />
            {pct.toFixed(0)}%
          </div>
        ) : (
          <Spark values={a.history} />
        )}
        <footer>
          <span>
            {statsList[0]}
            <b>{statsList[1]}</b>
          </span>
          <span>
            {statsList[2]}
            <b>{statsList[3]}</b>
          </span>
        </footer>
      </div>
    </article>
  );
}
function Editor({ initial, done }: { initial?: Agent; done: () => void }) {
  const [a, set] = useState<Agent>(initial ?? { ...template(0), name: "" });
  function field(
    label: string,
    key: "floor" | "cash" | "frequency" | "limit",
    min: number,
    max: number,
    scale = 100,
  ) {
    return (
      <label>
        {label}
        <input
          type="number"
          step={1 / scale}
          min={min}
          max={max}
          required
          value={a[key] / scale || ""}
          placeholder="0"
          onChange={(e) =>
            set({ ...a, [key]: Math.round(Number(e.target.value) * scale) })
          }
        />
      </label>
    );
  }
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const ok = await change((sDraft) => {
          const s = sDraft;
          const name = a.name.trim();
          ensure(
            name &&
              !s.agents.some(
                (x) =>
                  x.id !== a.id && x.name.toLowerCase() === name.toLowerCase(),
              ),
            "Enter a unique name",
          );
          if (!initial) create(s, { ...a, name });
          else {
            const current = lookup(s, a.id);
            ensure(
              !current.position || a.asset === current.asset,
              "Close the position before changing markets",
            );
            const {
              strategy,
              risk,
              asset,
              frequency,
              reinvest,
              limit,
              floor,
              avatar,
            } = a;
            Object.assign(current, {
              name,
              strategy,
              risk,
              asset,
              frequency,
              reinvest,
              limit,
              floor,
              avatar,
            });
            if (a.role === "Mining") {
              s.economy.miner = current.id;
              s.economy.people[0].mode = strategy as (typeof modes)[number];
            }
            log(s, current, "Configuration updated", strategy);
          }
        });
        if (ok) done();
      }}
    >
      <label>
        {copyPhase.agentName}
        <input
          maxLength={18}
          required
          value={a.name}
          onChange={(e) => set({ ...a, name: e.target.value })}
        />
      </label>
      {!initial &&
        choice(copyPhase.specialization, roles, a.role, (v) =>
          set({ ...template(roles.indexOf(v), a.cash), name: a.name }),
        )}
      {choice(copyPhase.avatar, names, a.avatar, (v) =>
        set({ ...a, avatar: v }),
      )}
      {!initial &&
        field(copyPhase.virtualCapitalUSDC, copyPhase.cash, 1, 1000000)}
      {a.role === "Trading" && (
        <>
          {choice(copyPhase.risk, risks, a.risk, (v) => set({ ...a, risk: v }))}
          {choice(copyPhase.market, markets, a.asset, (v) =>
            set({ ...a, asset: v }),
          )}
        </>
      )}
      {choice(
        a.role === "Mining" ? miningLabels.miningStrategy : copyPhase.strategy,
        strategies[roles.indexOf(a.role)],
        a.strategy,
        (v) => set({ ...a, strategy: v }),
      )}
      {field(copyPhase.frequencySeconds, copyPhase.frequency, 3, 120, 1)}
      {field(copyPhase.maxAllocationUSDC, copyPhase.limit, 1, 1000000)}
      <label>
        {copyPhase.stopBelowUSDC}
        <input
          type="number"
          min={0}
          step=".01"
          max={1000000}
          value={a.floor / 100}
          onChange={(e) =>
            set({ ...a, floor: Math.round(Number(e.target.value) * 100) })
          }
        />
      </label>
      <label>
        <input
          type="checkbox"
          checked={a.reinvest}
          onChange={() => set({ ...a, reinvest: !a.reinvest })}
        />{" "}
        {copyPhase.reinvestIncome}
      </label>
      <div className="df-preview">
        <Portrait avatar={a.avatar} />
        <span>
          {a.name || copyPhase.newAgent} · {a.role}
          <small>
            {money(a.cash)} · {a.strategy}
          </small>
        </span>
      </div>
      <button className="df-primary">
        {initial ? copyPhase.saveChanges : copyPhase.createActivate}
      </button>
    </form>
  );
}
type Context = { s: State; a: Agent };
const launchPrice = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumSignificantDigits: 6,
});
function Execution({ a, s }: Context) {
  const t = ventureText,
    sol = a.asset === "SOL",
    bars = sol ? s.spot?.bars : s.prices[a.asset]["1m"];
  const paused = s.paused || a.status !== "Active";
  const idx = strategies[0].indexOf(a.strategy);
  const check =
    bars && bars.length >= 51 ? entryRules(bars, bars.at(-1)!.close) : null;
  const pos = a.position;
  const orders = s.events
    .filter(
      (e) =>
        e.owner === a.id &&
        (e.price > 0 || e.detail.includes(" lots · ")) &&
        /^(Buy|Sell) /.test(e.title),
    )
    .slice(0, 20);
  const lastOrder = orders[0];
  const launches = s.economy.pools
    .filter((p) => liquid(listing(s, p)))
    .slice(0, 5);
  return (
    <section className="af-execution" data-quiet={paused || !s.motion}>
      <div className="af-heading">
        <h2>{t.orderDesk}</h2>
        {choice(copyPhase.market, markets, a.asset, (asset) =>
          change((xDraft) => {
            const x = xDraft;
            const agent = lookup(x, a.id);
            ensure(!agent.position, copyPhase.closePositionBeforeSwitching);
            agent.asset = asset;
            log(x, agent, copyPhase.marketChanged, asset);
          }),
        )}
        {choice(copyPhase.strategy, strategies[0], a.strategy, (v) =>
          change((xDraft) => {
            const x = xDraft;
            const agent = lookup(x, a.id);
            agent.strategy = v;
            log(x, agent, copyPhase.strategyChanged, v);
          }),
        )}
      </div>
      <Flow
        agent={3}
        quiet={paused || !s.motion}
        active={paused ? -1 : pos ? 3 : check ? 2 : 0}
        steps={[
          [
            t.feed,
            a.asset +
              " · " +
              (paused ? t.paused : !check ? t.awaitData : t.oneMinute),
          ],
          [t.tradeRule, a.strategy],
          [t.decision, paused ? t.paused : a.task],
          [t.position, pos ? usd(pos.entry) : t.flat],
        ]}
      />
      <div className="af-stage">
        {sol && !bars?.length && launches.length ? (
          <div className="df-panel af-tape">
            <h3>{t.launchCharts}</h3>
            <p>{t.waitingSol}</p>
            {launches.map((p) => {
              const x = listing(s, p);
              return (
                <div key={p.id} className="af-order">
                  <div>
                    <strong>{x.symbol}</strong>
                    <small>{launchPrice.format(price(x, p.c))}</small>
                  </div>
                  <Spark values={x.history} />
                </div>
              );
            })}
          </div>
        ) : (
          <Market s={s} asset={a.asset} owner={a.id} />
        )}
        <div className="df-panel af-tape">
          <small>{t.virtualExecution}</small>
          <h3>
            {a.name} · {a.strategy}
          </h3>
          <p>{t.criteria[idx]}</p>
          {check && (
            <small>
              {t.rsi} {check.m.rsi.toFixed(1)} · {t.macd}{" "}
              {check.m.macd.toFixed(3)} ·{" "}
              {check.triggers[idx] ? t.met : t.pendingRule}
            </small>
          )}
          {pos && (
            <p>
              {t.stopLine} {usd(pos.stop)} · {t.targetLine} {usd(pos.target)}
            </p>
          )}
          <p>
            {t.allMarkets} · {a.trades} {t.closed}
          </p>
          {!lastOrder && <small>{t.noOrders}</small>}
          {orders.map((e) => (
            <div key={e.id} className="af-order" data-buy={e.amount < 0}>
              <div>
                <b>{e.title}</b>
                <small>{e.detail}</small>
              </div>
              <div>
                {money(Math.abs(e.amount))}
                <small>{clock(e.at)}</small>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
function Trading({ a, s }: Context) {
  const { quotes, now } = useSimulation();
  const sol = a.asset === "SOL";
  const b = sol && s.spot ? s.spot.bars : s.prices[a.asset]["1m"],
    m = indicators(b),
    ref = quotes[a.asset];
  const data = ref && now - ref.at < 600000 ? ref : null;
  return (
    <>
      <div className="df-columns">
        <Panel title={copyPhase.tradingRules}>
          {sol ? (
            <p>
              {s.spot && fresh(s.spot.at, now)
                ? copyPhase.spotTrades
                : copyPhase.spotWaiting}
            </p>
          ) : (
            <>
              <p>{copyPhase.syntheticMarketData01Fee005SlippagePerS}</p>
              <p>
                {data
                  ? (data.source === "DexScreener"
                      ? copyPhase.dexSnapshot
                      : now - data.at > 120000
                        ? copyPhase.delayedMarketData
                        : copyPhase.liveMarketData) +
                    " · " +
                    data.source +
                    " · " +
                    a.asset +
                    copyPhase.uSDCAlt +
                    usd(data.price) +
                    " · " +
                    clock(data.at / 1000) +
                    " UTC"
                  : copyPhase.externalQuoteUnavailable}
                <small>
                  {copyPhase.referenceOnlySimulationUsesItsOwnPriceS}
                </small>
              </p>
            </>
          )}
        </Panel>
        <Panel title={copyPhase.label1mSignals}>
          {sol && !s.spot ? (
            <p>{copyPhase.spotWaiting}</p>
          ) : (
            <Rows
              rows={[
                ["RSI 14", m.rsi.toFixed(2), "ATR 14", m.atr.toFixed(2)],
                [
                  "EMA 9 / 20 / 50",
                  [m.ema9, m.ema20, m.ema50]
                    .map((n) => n.toFixed(2))
                    .join(" / "),
                ],
                ["MACD / Signal", m.macd.toFixed(3), m.signal.toFixed(3)],
                ["Range", usd(m.low), usd(m.high)],
                [
                  "Change",
                  m.change.toFixed(2) + "%",
                  "Volume",
                  b.at(-1)!.volume,
                ],
              ]}
            />
          )}
        </Panel>
        <Panel title={copyPhase.openPositions}>
          {s.agents
            .filter((agent) => agent.position)
            .map((agent) => (
              <div key={agent.id}>
                <p>
                  {agent.name} · {agent.position!.units.toFixed(6)}{" "}
                  {agent.asset} · {usd(agent.position!.entry)}
                </p>
                <p>
                  {copyPhase.floating}
                  {money(pnl(s, agent) - agent.realized)}
                  {copyPhase.sL} {usd(agent.position!.stop)}
                  {copyPhase.tP}
                  {usd(agent.position!.target)}
                </p>
                <button
                  disabled={
                    agent.asset === "SOL" && !fresh(s.spot?.at ?? 0, now)
                  }
                  onClick={() =>
                    change((x) => close(x, lookup(x, agent.id), "Manual close"))
                  }
                >
                  {copyPhase.closePosition}
                </button>
              </div>
            ))}
          {!s.agents.some((agent) => agent.position) && (
            <p>{copyPhase.noOpenPositions}</p>
          )}
        </Panel>
        <Panel title={copyPhase.orderHistory}>
          <Rows
            rows={s.events
              .filter((e) => e.price && e.owner === a.id)
              .map((e) => [
                clock(e.at),
                e.title,
                usd(e.price),
                money(e.amount),
              ])}
          />
        </Panel>
      </div>
    </>
  );
}
function Treasury({ s }: { s: State }) {
  const options = ["Reserve", ...s.agents.map((a) => a.id + " · " + a.name)];
  const [from, setFrom] = useState(options[0]),
    [to, setTo] = useState(options[1] ?? options[0]),
    [amount, setAmount] = useState(100);
  const m = stats(s),
    allocations = [s.reserve, ...s.agents.map((a) => holdings(s, a))];
  let offset = 0;
  return (
    <>
      <div className="df-columns">
        <Panel title={copyPhase.virtualPortfolio + money(m.total)}>
          <Spark values={s.series[0]} />
          <Rows
            rows={[
              ["Reserve", money(s.reserve)],
              [
                "Assigned cash",
                money(s.agents.reduce((n, a) => n + a.cash, 0)),
              ],
              [
                "Committed at cost",
                money(
                  m.book -
                    s.reserve -
                    s.agents.reduce((n, a) => n + a.cash + a.unpaid, 0),
                ),
              ],
              ["Locked liquidity", money(m.locked)],
              ["Floating", money(m.floating)],
              ["Trading realized", money(s.tradeNet)],
              ["Mining net", money(s.mineNet)],
              ["Launch net", money(s.launchNet)],
              ["Realized net", money(m.book - 2500000)],
            ]}
          />
        </Panel>
        <Panel title={copyPhase.allocationByAgent}>
          <svg className="df-ring" viewBox="0 0 100 100">
            {allocations.map((v, i) => {
              const startAt = offset;
              const part = (100 * v) / Math.max(1, m.total);
              offset += part;
              return (
                <circle
                  key={i}
                  pathLength={100}
                  cx="50"
                  cy="50"
                  r="39"
                  fill="none"
                  stroke={
                    ["#bf96ff", "#36dd9a", "#43dfea", "#feb54b", "#ff8289"][
                      i % 5
                    ]
                  }
                  strokeWidth="14"
                  strokeDasharray={part + " " + (100 - part)}
                  strokeDashoffset={-startAt}
                >
                  <title>{options[i] + " " + money(v)}</title>
                </circle>
              );
            })}
          </svg>
          <Rows
            rows={options.map((name, i) => [
              name,
              money(allocations[i]),
              ((100 * allocations[i]) / Math.max(m.total, 1)).toFixed(1) + "%",
            ])}
          />
        </Panel>
      </div>
      <Panel title={copyPhase.allocateOrWithdrawVirtualFunds}>
        <div className="df-tools">
          {choice(copyPhase.from, options, from, setFrom)}
          {choice(copyPhase.to, options, to, setTo)}
          <label>
            USDC
            <input
              type="number"
              step=".01"
              min=".01"
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value))}
            />
          </label>
          <button
            onClick={() =>
              change((xDraft) => {
                const x = xDraft;
                const pick = (v: string) =>
                  v === "Reserve" ? null : lookup(x, parseInt(v, 10));
                transfer(x, pick(from), pick(to), Math.round(amount * 100));
              })
            }
          >
            {copyPhase.transfer}
          </button>
          <button
            onClick={() =>
              change((xDraft) => {
                const x = xDraft;
                const list = x.agents.filter((a) => a.status === "Active");
                const equal = Math.floor(
                  (x.reserve + list.reduce((v, a) => v + a.cash, 0)) /
                    (list.length + 1),
                );
                for (const a of list)
                  if (a.cash > equal) transfer(x, a, null, a.cash - equal);
                for (const a of list)
                  if (a.cash < equal) transfer(x, null, a, equal - a.cash);
              })
            }
          >
            {copyPhase.rebalance}
          </button>
          <button
            onClick={() =>
              change((xDraft) => {
                const x = xDraft;
                for (const a of x.agents) {
                  a.reinvest = true;
                  collect(x, a);
                }
                log(x, null, "Reinvestment enabled", "All agents");
              })
            }
          >
            {copyPhase.reinvestRewards}
          </button>
        </div>
      </Panel>
      <Panel title={copyPhase.treasuryMovements}>
        <button onClick={() => exportFile("ledger.csv", csv(s), "text/csv")}>
          {copyPhase.exportHistory}
        </button>
        <Rows
          rows={s.events
            .filter((e) => e.amount || e.delta)
            .map((e) => [
              "#" + e.id,
              e.agent,
              e.title,
              money(e.amount),
              "Δ " + money(e.delta),
            ])}
        />
      </Panel>
    </>
  );
}
async function recover(data?: File) {
  try {
    if (data) ensure(data.size < 5000000, "File exceeds 5 MB");
    const raw = data ? JSON.parse(await data.text()) : warmStart();
    if (window.confirm("Replace all local Testnet progress?"))
      await replaceState(raw);
  } catch {
    window.alert("Could not load Testnet. Your previous data is unchanged.");
  }
}
function Settings({ s }: { s: State }) {
  return (
    <Panel title={copyPhase.localSimulation}>
      <label>
        <input
          type="checkbox"
          checked={s.motion}
          onChange={() =>
            change((xDraft) => {
              const x = xDraft;
              x.motion = !x.motion;
            })
          }
        />{" "}
        {copyPhase.interfaceAnimations}
      </label>
      <p>{copyPhase.progressStaysInThisBrowserTheVirtualClo}</p>
      <button
        onClick={() =>
          exportFile("asterforge.json", JSON.stringify(s), "application/json")
        }
      >
        {copyPhase.exportSimulation}
      </button>
      <label>
        {copyPhase.importSimulation}
        <input
          type="file"
          accept=".json"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void recover(f);
            const input = e.target;
            input.value = "";
          }}
        />
      </label>
      <button onClick={() => recover()}>
        {copyPhase.resetSimulationRestoreDefaultAgents}
      </button>
      <Link to="/app/settings?view=core">
        {copyPhase.workspaceConfiguration}
        <ArrowUpRight />
      </Link>
      <a href="https://www.tradingview.com/" target="_blank" rel="noreferrer">
        {copyPhase.lightweightCharts2025TradingViewInc}
      </a>
    </Panel>
  );
}
function Section({
  page,
  s,
  edit,
}: {
  page: string;
  s: State;
  edit: (a: Agent) => void;
}) {
  const [q, query] = useState("");
  const [params, setParams] = useSearchParams();
  const search = (
    <input
      type="search"
      aria-label={copyPhase.filter}
      placeholder={copyPhase.filterByAgentOrActivity}
      value={q}
      onChange={(e) => query(e.target.value)}
    />
  );
  const list = s.agents.filter(
    (a) => paths[roles.indexOf(a.role)] === page && a.status !== "Archived",
  );
  const agent =
    list.find((a) => String(a.id) === params.get("agent")) ?? list[0];
  function card(a: Agent) {
    return <Card key={a.id} s={s} a={a} manage={() => edit(a)} />;
  }
  function lifecycle(a: Agent, action: string) {
    if (
      action === "Delete" &&
      !window.confirm(
        "Settle all positions, return remaining cash and delete this agent?",
      )
    )
      return;
    void change((xDraft) => {
      const x = xDraft;
      const current = lookup(x, a.id);
      if (action === "Duplicate") {
        const copy = {
          ...current,
          ...template(
            roles.indexOf(current.role),
            Math.min(x.reserve, current.initial),
          ),
          name: current.name.slice(0, 10) + " " + (x.seq + 1),
          avatar: current.avatar,
          risk: current.risk,
          strategy: current.strategy,
          asset: current.asset,
          frequency: current.frequency,
          reinvest: current.reinvest,
          limit: current.limit,
          floor: current.floor,
        };
        create(x, copy);
        return;
      }
      stop(x, current, action === "Stop" ? "Stopped" : "Archived");
      if (action === "Delete") {
        if (current.cash) transfer(x, current, null, current.cash);
        x.agents = x.agents.filter((v) => v.id !== a.id);
        log(x, current, "Deleted", "All holdings settled");
      }
    });
  }
  if (paths.includes(page))
    return agent ? (
      <>
        {page === "launchpad" && <h2>{ventureText.launchTitle}</h2>}
        {page === "trading" && (
          <>
            <Execution s={s} a={agent} />
            <Signals s={s} />
          </>
        )}
        <details className="af-controls">
          <summary>{ventureText.agentControls}</summary>
          <div className="df-tools">
            {choice(
              copyPhase.agent,
              list.map((a) => a.name),
              agent.name,
              (v) =>
                setParams({
                  view: ventureText.testnet,
                  agent: String(list.find((x) => x.name === v)!.id),
                }),
            )}
            <span>
              {agent.task} ·{" "}
              {agent.role === "Mining"
                ? fmt(s.economy.people[0].balance) + " " + project.ticker
                : money(agent.cash)}
              {copyPhase.available}
            </span>
            <button onClick={() => edit(agent)}>{copyPhase.configure}</button>
            <button onClick={() => toggle(agent.id)}>
              {agent.status === "Active"
                ? copyPhase.pauseAlt
                : copyPhase.resumeAlt}
            </button>
          </div>
        </details>
        {page === "trading" ? (
          <>
            <details>
              <summary>{ventureText.tradeDetails}</summary>
              <LaunchTrading a={agent} s={s} />
              <Trading a={agent} s={s} />
              <Portfolio s={s} a={agent} />
            </details>
          </>
        ) : page === "mining" ? (
          <Mining a={agent} s={s} />
        ) : (
          <Launches a={agent} s={s} />
        )}
      </>
    ) : (
      <p>{copyPhase.createAnAgentToStartThisWorkspace}</p>
    );
  switch (page) {
    case "security":
      return <Security s={s} />;
    case "settings":
      return <Settings s={s} />;
    case "projects":
      return <Command s={s} projects />;
    case "my-agents":
      return (
        <>
          <Link className="df-primary" to="/app/prometheus">
            {ventureText.prometheusVentureBuilder}
          </Link>
          {search}
          <div className="df-grid">
            {s.agents
              .filter((a) =>
                [a.name, a.status, a.role]
                  .join(" ")
                  .toLowerCase()
                  .includes(q.toLowerCase()),
              )
              .map((a) => (
                <div key={a.id}>
                  {card(a)}
                  <div className="df-tools">
                    <button onClick={() => edit(a)}>{copyPhase.edit}</button>
                    {[
                      copyPhase.duplicate,
                      copyPhase.stop,
                      copyPhase.archive,
                      copyPhase.delete,
                    ].map((label) => (
                      <button key={label} onClick={() => lifecycle(a, label)}>
                        {label}
                      </button>
                    ))}
                    <Link to={"/app/activity?agent=" + a.id}>
                      {copyPhase.history}
                    </Link>
                  </div>
                  <small>
                    {money(holdings(s, a))} · {a.strategy} · {a.frequency}
                    {copyPhase.sAlt}
                  </small>
                </div>
              ))}
            {"sentinel security".includes(q.toLowerCase()) && (
              <SentinelCard s={s} />
            )}
          </div>
        </>
      );
    case "activity":
      return (
        <>
          {search}
          {params.has(copyPhase.agentAlt) && (
            <button onClick={() => setParams({})}>{copyPhase.showAll}</button>
          )}
          <Feed filter={q} s={s} owner={Number(params.get("agent"))} />
        </>
      );
    case "treasury":
      return (
        <>
          <Portfolio s={s} />
          <Treasury s={s} />
        </>
      );
    default:
      return (
        <>
          <Command s={s} />
          <details className="af-more">
            <summary>{ventureText.marketBalancesAndAgentControls}</summary>
            <Link to="/app/home?view=core">{ventureText.openAsterCore}</Link>
            <Metrics s={s} />
            <div className="df-main">
              <Market s={s} />
              <Feed s={s} compact />
            </div>
            <div className="df-row">
              <h2>{copyPhase.activeAgents}</h2>
              <Link to="/app/my-agents">
                {copyPhase.viewAll}
                <ArrowUpRight />
              </Link>
            </div>
            <div className="df-grid">
              {s.agents
                .filter((a) => a.status !== "Archived")
                .slice(0, 3)
                .map(card)}
              <SentinelCard s={s} />
            </div>
          </details>
        </>
      );
  }
}
export function Testnet({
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
  const main = useRef<HTMLElement>(null);
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const path = location.pathname.replace(/\/$/, "");
  const local =
    !advanced ||
    path === "/app/" + page ||
    (page === "trading" && path.startsWith("/app/trading/")) ||
    (page === "launchpad" && path === "/app/launchpad/advanced");
  useEffect(() => {
    main.current?.scrollTo?.(0, 0);
  }, [location.key]);
  const { s, notice } = useSimulation();
  const [editing, edit] = useState<Agent | null | undefined>(null);
  const [saved, setSaved] = useState(false);
  return (
    <>
      <main
        ref={main}
        data-motion={s.motion}
        className={
          page === "home" || page === "projects" ? "af-overview" : "df-inner"
        }
      >
        <header>
          {header}
          <Badge />
          {local && ["home", "settings"].includes(page) && (
            <div className="df-clock">
              <button
                onClick={() =>
                  change((xDraft) => {
                    const x = xDraft;
                    x.paused = !x.paused;
                    log(
                      x,
                      null,
                      x.paused ? "Paused" : "Resumed",
                      "Testnet clock",
                    );
                  })
                }
              >
                {s.paused ? copyPhase.resumeAll : copyPhase.pauseAll}
              </button>
              <select
                aria-label={copyPhase.simulationSpeed}
                value={s.speed}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (v === 1 || v === 2 || v === 5 || v === 10)
                    void change((xDraft) => {
                      const x = xDraft;
                      x.speed = v;
                    });
                }}
              >
                {[1, 2, 5, 10].map((v) => (
                  <option value={v} key={v}>
                    {v}×
                  </option>
                ))}
              </select>
              <button
                title={copyPhase.resetDemo}
                aria-label={copyPhase.resetDemo}
                onClick={() => recover()}
              >
                {copyPhase.resetIcon}
              </button>
            </div>
          )}
          {tools}
          {local && page === "my-agents" && (
            <button className="df-primary" onClick={() => edit(undefined)}>
              <Plus />
              {copyPhase.createAgent}
            </button>
          )}
        </header>
        {!local && <div className="df-inner af-workspace">{advanced}</div>}
        {local && (
          <Section
            key={
              location.state?.plan ||
              location.state?.brief ||
              params.has("create")
                ? location.key
                : page
            }
            s={s}
            page={page}
            edit={edit}
          />
        )}
      </main>
      {notice && (
        <div className="df-notice" role="status">
          {notice}
        </div>
      )}
      {editing !== null && (
        <Modal
          title={editing ? copyPhase.editAgent : copyPhase.createAgent}
          close={() => edit(null)}
        >
          <Editor
            initial={editing}
            done={() => {
              edit(null);
              setSaved(true);
            }}
          />
        </Modal>
      )}
      {saved && (
        <Modal title={copyPhase.agentSaved} close={() => setSaved(false)}>
          <Link
            className="df-primary"
            to="/app/my-agents"
            onClick={() => setSaved(false)}
          >
            {copyPhase.myAgents}
            <ArrowUpRight />
          </Link>
        </Modal>
      )}
    </>
  );
}
