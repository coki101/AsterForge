import { copyPhase } from "#/asterforge/demo/copyPhase";
import { useState, type ReactNode } from "react";
import { Link, NavLink, useLocation, useSearchParams } from "react-router";
import {
  PiPause,
  PiPlay,
  PiSidebar,
  PiChartLineUp,
  PiChartLineDown,
  PiChartLine,
  PiPencilSimple,
  PiUsersThree,
} from "react-icons/pi";
import {
  Bot,
  LayoutDashboard,
  Cpu,
  Rocket,
  Wallet,
  Activity,
  Settings2,
  Home,
  Menu,
  Plus,
  ArrowUpRight,
  Boxes,
} from "../icons";
import { Badge, Brand, Modal, Portrait, Spark } from "./common";
import {
  money,
  names,
  roles,
  paths,
  strategies,
  risks,
  markets,
  usd,
  categories,
} from "./data";
import { change, useSimulation, replaceState, exportFile, csv } from "./store";
import {
  stats,
  template,
  stop,
  transfer,
  create,
  holdings,
  collect,
  close,
  hash,
  rate,
  equipment,
  deal,
  launch,
  settle,
  log,
  quote,
  ensure,
  pnl,
  start,
  type Agent,
  type State,
  type Launch,
} from "./engine";
import { indicators } from "./market";
import { Market } from "./chart";
const nav = [
  ["home", "Overview", LayoutDashboard],
  ["my-agents", "My Agents", Bot],
  ["trading", "Trading Terminal", PiChartLine],
  ["mining", "Mining Center", Cpu],
  ["launchpad", "Launchpad", Rocket],
  ["treasury", "Treasury", Wallet],
  ["activity", "Activity", Activity],
  ["settings", "Settings", Settings2],
] as const;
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
      m.hashrate + " TH/s",
      m.active + " / " + s.agents.length,
    ];
  return (
    <div className="df-metrics">
      {[Wallet, PiChartLineUp, Cpu, PiUsersThree].map((Icon, i) => (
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
                copyPhase.hashrate,
                copyPhase.activeAgents,
              ][i]
            }
          </small>
          <b>{values[i]}</b>
          <Spark values={s.series[i]} />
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
  const events = s.events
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
          e.role === "Mining"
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
  return change((s) => {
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
    p = projects[0],
    pct = (p?.sold ?? 0) / 100;
  const statsList = [
    [
      "PnL",
      money(pnl(s, a)),
      "Win rate",
      a.trades ? ((100 * a.wins) / a.trades).toFixed(1) + "%" : "—",
    ],
    ["BTC mined", (a.sats / 1e8).toFixed(9), "Uptime", uptime(a)],
    [
      "Pools",
      projects.filter((x) => x.stage === "Graduated").length,
      "Locked",
      money(projects.reduce((n, x) => n + x.locked, 0)),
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
        {i === 2 ? (
          <div className="df-progress">
            <progress value={pct} max={100} />
            {pct.toFixed(0)}%
          </div>
        ) : (
          <Spark values={a.history} bars={i === 1} />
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
function uptime(a: Agent) {
  return a.elapsed
    ? (
        (100 * a.rigs.reduce((n, r) => n + r.seconds, 0)) /
        (a.elapsed * a.rigs.length)
      ).toFixed(1) + "%"
    : "—";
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
        const ok = await change((s) => {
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
        a.role === "Mining" ? copyPhase.performanceMode : copyPhase.strategy,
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
function Trading({ a, s }: Context) {
  const { quotes, now } = useSimulation();
  const b = s.prices[a.asset]["1m"],
    m = indicators(b),
    ref = quotes[a.asset];
  const data = ref && now - ref.at < 600000 ? ref : null;
  return (
    <>
      <Market s={s} asset={a.asset} />
      <div className="df-columns">
        <Panel title={copyPhase.tradingRules}>
          {choice(copyPhase.market, markets, a.asset, (asset) =>
            change((x) => {
              const agent = lookup(x, a.id);
              ensure(!agent.position, copyPhase.closePositionBeforeSwitching);
              agent.asset = asset;
              log(x, agent, copyPhase.marketChanged, asset);
            }),
          )}
          {choice(copyPhase.strategy, strategies[0], a.strategy, (v) =>
            change((x) => {
              const agent = lookup(x, a.id);
              agent.strategy = v;
              log(x, agent, copyPhase.strategyChanged, v);
            }),
          )}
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
            <small>{copyPhase.referenceOnlySimulationUsesItsOwnPriceS}</small>
          </p>
        </Panel>
        <Panel title={copyPhase.label1mSignals}>
          <Rows
            rows={[
              ["RSI 14", m.rsi.toFixed(2), "ATR 14", m.atr.toFixed(2)],
              [
                "EMA 9 / 20 / 50",
                [m.ema9, m.ema20, m.ema50].map((n) => n.toFixed(2)).join(" / "),
              ],
              ["MACD / Signal", m.macd.toFixed(3), m.signal.toFixed(3)],
              ["Range", usd(m.low), usd(m.high)],
              ["Change", m.change.toFixed(2) + "%", "Volume", b.at(-1)!.volume],
            ]}
          />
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
function Mining({ s, a }: Context) {
  function control(i: number, op: string) {
    return (
      <button
        onClick={() => change((x) => equipment(x, lookup(x, a.id), i, op))}
      >
        {op}
      </button>
    );
  }
  return (
    <div className="df-columns">
      <Panel title={a.name + " · " + hash(s, a) + copyPhase.tHS}>
        {choice(copyPhase.performanceMode, strategies[1], a.strategy, (v) =>
          change((x) => {
            const agent = lookup(x, a.id);
            agent.strategy = v;
            log(x, agent, copyPhase.modeChanged, v);
          }),
        )}
        <Spark values={a.history} bars />
        <div>
          {a.rigs.map((r, i) => (
            <div className="df-rig" key={i}>
              <b>
                {copyPhase.rig}
                {i + 1} ·{" "}
                {r.until > s.time
                  ? copyPhase.cooling
                  : rate(s, a, r) + copyPhase.tHS}
              </b>
              <small>
                {r.temp.toFixed(1)}
                {copyPhase.c}
                {r.wear.toFixed(2)}
                {copyPhase.wear}
                {r.seconds}
                {copyPhase.s}
                {r.sats.toFixed(2)}
                {copyPhase.sat}{" "}
                {a.strategy === "Eco"
                  ? 21
                  : a.strategy === "Balanced"
                    ? 25
                    : 31}{" "}
                {copyPhase.jTH}
              </small>
              {control(i, r.enabled ? copyPhase.pauseAlt : copyPhase.start)}{" "}
              {control(i, copyPhase.upgrade)}{" "}
              {control(i, copyPhase.maintenance)}
            </div>
          ))}
        </div>
        <p>{copyPhase.upgrade200Maintenance5AddRig500}</p>
        {control(a.rigs.length, copyPhase.addRig)}
      </Panel>
      <Panel title={copyPhase.virtualPoolRewards}>
        <Spark values={a.rewardHistory} />
        <Rows
          rows={[
            ["BTC mined", (a.sats / 1e8).toFixed(10)],
            ["Power used", a.energy.toFixed(4) + " kWh"],
            ["Energy cost", money(Math.floor(a.energy * 8))],
            ["Uptime", uptime(a)],
            ["Net after expenses", money(a.earned - a.spent)],
            ["Pending rewards", money(a.unpaid)],
          ]}
        />
        <progress max={600} value={a.elapsed % 600} />
        <small>{copyPhase.poolCycle600s2Fee008KWhBTCConversionFix}</small>
        <button
          disabled={!a.unpaid}
          onClick={() => change((x) => collect(x, lookup(x, a.id)))}
        >
          {copyPhase.transferRewards}
        </button>
        <button onClick={() => toggle(a.id)}>
          {a.status === "Active"
            ? copyPhase.pauseMining
            : copyPhase.startMining}
        </button>
        <p>{copyPhase.virtualRigsOnlyYourDeviceDoesNotMine}</p>
      </Panel>
    </div>
  );
}
function Launches({ s, a }: Context) {
  const [symbol, setSymbol] = useState(""),
    [budget, setBudget] = useState(100),
    [category, setCategory] = useState(categories[0]),
    [filter, setFilter] = useState("Newest"),
    [units, setUnits] = useState(100);
  const projects = s.projects.filter(
    (p) =>
      p.owner === a.id &&
      (filter === "Graduated"
        ? p.stage === "Graduated"
        : filter === "Active"
          ? p.stage === "Curve"
          : true),
  );
  if (filter === "Trending") projects.sort((x, y) => y.volume - x.volume);
  function act(p: Launch, n: number) {
    return change((x) => {
      const item = x.projects.find((v) => v.id === p.id);
      ensure(item);
      const agent = lookup(x, a.id);
      if (n) deal(x, agent, item, n, true);
      else settle(x, agent, item);
    });
  }
  return (
    <>
      <Panel title={copyPhase.createToken}>
        <div className="df-tools">
          <label>
            {copyPhase.tokenSymbol}
            <input
              value={symbol}
              maxLength={8}
              onChange={(e) => setSymbol(e.target.value.toUpperCase())}
            />
          </label>
          {choice(copyPhase.category, categories, category, setCategory)}
          <label>
            {copyPhase.liquidityUSDC}
            <input
              type="number"
              min={10}
              value={budget}
              onChange={(e) => setBudget(Number(e.target.value))}
            />
          </label>
          <button
            onClick={async () => {
              if (
                await change((x) =>
                  launch(
                    x,
                    lookup(x, a.id),
                    symbol,
                    Math.round(budget * 100),
                    category,
                  ),
                )
              ) {
                setSymbol("");
                setFilter("Newest");
              }
            }}
          >
            {copyPhase.createToken}
          </button>
        </div>
        <small>{copyPhase.virtualProjects10000UnitsOnALinearBondi}</small>
      </Panel>
      <div className="df-tools">
        {choice(
          copyPhase.launchHistory,
          [
            copyPhase.newest,
            copyPhase.active,
            copyPhase.trending,
            copyPhase.graduated,
            copyPhase.all,
          ],
          filter,
          setFilter,
        )}
        <label>
          {copyPhase.tradeSizeUnits}
          <input
            type="number"
            min={1}
            max={10000}
            value={units}
            onChange={(e) => setUnits(Number(e.target.value))}
          />
        </label>
        <span>
          {copyPhase.virtualFees}
          {money(a.fees)}
        </span>
      </div>
      <div className="df-columns">
        {projects.map((p) => (
          <Panel key={p.id} title={p.name + " · " + p.stage}>
            <div className="df-row">
              <b>
                SIM-{p.id} · {p.category}
              </b>
              <time>
                {new Date(p.created * 1000).toISOString().slice(0, 19)}
              </time>
            </div>
            <small>{p.description}</small>
            <Spark values={p.history} />
            <progress max={10000} value={p.sold} />
            <Rows
              rows={[
                ["Curve", p.sold / 100 + "%", "Held", p.held],
                [
                  "Price",
                  "$" + quote(p).toFixed(5),
                  "Market cap",
                  usd(quote(p) * 10000),
                ],
                ["Liquidity pool", money(p.locked), "Volume", money(p.volume)],
              ]}
            />
            {["Curve", "Graduated"].includes(p.stage) && (
              <div className="df-tools">
                <button onClick={() => act(p, units)}>
                  {copyPhase.simulateBuy}
                </button>
                <button disabled={!p.held} onClick={() => act(p, -units)}>
                  {copyPhase.simulateSell}
                </button>
                <button onClick={() => act(p, 0)}>{copyPhase.settle}</button>
              </div>
            )}
          </Panel>
        ))}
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
              change((x) => {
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
              change((x) => {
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
              change((x) => {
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
    const raw = data ? JSON.parse(await data.text()) : start();
    if (window.confirm("Replace all local simulation progress?"))
      await replaceState(raw);
  } catch {
    window.alert("Could not load simulation. Your previous data is unchanged.");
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
      <Link to="/app/configuration">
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
        <div className="df-tools">
          {choice(
            copyPhase.agent,
            list.map((a) => a.name),
            agent.name,
            (v) =>
              setParams({ agent: String(list.find((x) => x.name === v)!.id) }),
          )}
          <span>
            {agent.task} · {money(agent.cash)}
            {copyPhase.available}
          </span>
          <button onClick={() => edit(agent)}>{copyPhase.configure}</button>
          <button onClick={() => toggle(agent.id)}>
            {agent.status === "Active"
              ? copyPhase.pauseAlt
              : copyPhase.resumeAlt}
          </button>
        </div>
        {page === "trading" ? (
          <Trading a={agent} s={s} />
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
    case "settings":
      return <Settings s={s} />;
    case "my-agents":
      return (
        <>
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
      return <Treasury s={s} />;
    default:
      return (
        <>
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
          </div>
        </>
      );
  }
}
export function Demo() {
  const { s, notice } = useSimulation();
  const segment = useLocation().pathname.split("/").filter(Boolean).at(-1);
  const page = segment && segment !== "app" ? segment : "home";
  const [editing, edit] = useState<Agent | null | undefined>(null);
  const [menu, setMenu] = useState(false),
    [fold, setFold] = useState(false),
    [saved, setSaved] = useState(false);
  const motion = s.motion;
  const navItems = nav.map(([key, label, Icon]) => (
    <NavLink
      key={key}
      to={"/app/" + key}
      title={label}
      onClick={() => setMenu(false)}
    >
      <Icon />
      <span>{label}</span>
    </NavLink>
  ));
  return (
    <div
      className="df df-shell"
      data-menu={menu}
      data-fold={fold}
      data-motion={motion}
    >
      <aside>
        <Brand />
        {navItems.slice(0, 7)}
        <footer>
          <Link to="/app/workspace" title={copyPhase.workspace}>
            <Boxes />
            <span>{copyPhase.workspace}</span>
          </Link>
          {navItems[7]}
          <Link to="/" title={copyPhase.backToHome}>
            <Home />
            <span>{copyPhase.backToHome}</span>
          </Link>
        </footer>
      </aside>
      {menu && (
        <button
          className="df-shade"
          aria-label={copyPhase.closeMenu}
          onClick={() => setMenu(false)}
        />
      )}
      <main key={page} className={page === "home" ? "df-home" : "df-inner"}>
        <header>
          <button
            className="df-menu"
            aria-label={copyPhase.menu}
            onClick={() => setMenu(true)}
          >
            <Menu />
          </button>
          <button
            className="df-fold"
            aria-label={copyPhase.toggleSidebar}
            onClick={() => setFold(!fold)}
          >
            <PiSidebar />
          </button>
          <h1>
            {page === "home"
              ? copyPhase.commandCenter
              : nav.find((n) => n[0] === page)?.[1]}
          </h1>
          <Badge />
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
                    "Simulation clock",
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
          <button className="df-primary" onClick={() => edit(undefined)}>
            <Plus />
            {copyPhase.createAgent}
          </button>
        </header>
        <Section s={s} page={page} edit={edit} />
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
    </div>
  );
}
export function isDemo(path: string) {
  return (
    nav.some(([slug]) => path.replace(/\/$/, "") === "/app/" + slug) ||
    path === "/app" ||
    path === "/app/"
  );
}
