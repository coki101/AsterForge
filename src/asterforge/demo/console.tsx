import { labels } from "#/asterforge/demo/labels";
import { useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router";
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
  sample,
  names,
  roles,
  strategies,
  usd,
  type Agent,
  type Role,
} from "./data";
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
const { mining, treasury, launch, rewards, orders } = sample;
const total = treasury.assets + treasury.cash + treasury.reserved;
const hashrate = mining.hashrate + " TH/s";
const reward = rewards.reduce((s, r) => s + r.btc, 0).toFixed(7) + " BTC";
const pct = launch.progress + "%";
const pnl = (sample.pnl >= 0 ? "+" : "") + usd(sample.pnl);
const insights = [
  ["PnL (24h)", pnl, "Win rate", sample.winRate + "%"],
  ["Rewards (24h)", reward, "Uptime", mining.uptime + "%"],
  [
    "Pools",
    launch.pools.length,
    "TVL",
    usd(launch.pools.reduce((s, p) => s + p.tvl, 0)),
  ],
];
const headings = [
  "Portfolio value",
  "Trading PnL",
  "Hashrate",
  "Active agents",
];
function Metrics({ agents }: { agents: Agent[] }) {
  const values = [
    usd(total),
    pnl,
    hashrate,
    agents.filter((a) => a.status === "Preview").length + " / " + agents.length,
  ];
  return (
    <div className="df-metrics">
      {[Wallet, PiChartLineUp, Cpu, PiUsersThree].map((Icon, i) => (
        <div className="df-panel" key={headings[i]}>
          <small>
            <Icon />
            {headings[i]}
          </small>
          <b>{values[i]}</b>
          <Spark seed={i} />
        </div>
      ))}
    </div>
  );
}
function Feed({ filter = "" }: { filter?: string }) {
  const events = sample.events.filter((e) =>
    [e.agent, e.title, e.description]
      .join(" ")
      .toLowerCase()
      .includes(filter.toLowerCase()),
  );
  return (
    <section className="df-panel df-feed">
      <h3>{labels.activityFeed}</h3>
      {events.map((e) => {
        const i = names.indexOf(e.agent);
        const Icon = [
          e.title.startsWith("Sell") ? PiChartLineDown : PiChartLineUp,
          Cpu,
          Rocket,
        ][i];
        return (
          <div key={e.time} data-role={roles[i]}>
            <Icon />
            <span>
              <b>{e.title}</b>
              <small>
                {e.description} · {e.agent}
              </small>
            </span>
            <time>{e.time}</time>
          </div>
        );
      })}
      {!events.length && <p>{labels.noMatchingActivity}</p>}
    </section>
  );
}
function Card({
  agent,
  toggle,
  edit,
}: {
  agent: Agent;
  toggle: () => void;
  edit: () => void;
}) {
  const index = roles.indexOf(agent.role),
    paused = agent.status === "Paused",
    draft = agent.status === "Draft",
    stats = insights[index];
  return (
    <article
      className="df-panel df-card"
      data-role={agent.role}
      data-paused={paused}
    >
      <Portrait avatar={agent.avatar} />
      <div>
        <div className="df-row">
          <Link to={"/app/" + agent.path}>{agent.name}</Link>
          <button
            aria-label={
              (draft ? labels.edit : paused ? labels.resume : labels.pause) +
              agent.name
            }
            onClick={draft ? edit : toggle}
          >
            {draft ? <PiPencilSimple /> : paused ? <PiPlay /> : <PiPause />}
          </button>
        </div>
        <small>AI {agent.role}</small>
        <strong>
          {draft
            ? labels.draft + agent.risk
            : paused
              ? labels.previewPaused
              : [orders[0].side + " SOL", hashrate, labels.liquiditySetup][
                  index
                ]}
        </strong>
        {draft ? (
          <p>{agent.strategy}</p>
        ) : index === 2 ? (
          <div className="df-progress">
            <progress value={launch.progress} max={100} />
            {pct}
          </div>
        ) : (
          <Spark seed={index} bars={index === 1} />
        )}
        <footer>
          <span>
            {draft ? labels.allocation : stats[0]}
            <b>{draft ? usd(agent.capital) : stats[1]}</b>
          </span>
          <span>
            {draft ? labels.status : stats[2]}
            <b>{draft ? agent.status : stats[3]}</b>
          </span>
        </footer>
      </div>
    </article>
  );
}
function Editor({
  initial,
  save,
}: {
  initial?: Agent;
  save: (agent: Agent) => void;
}) {
  const [a, set] = useState<Agent>(
    initial ?? {
      ...sample.agents[0],
      name: "",
      id: "",
      status: "Draft",
      task: "Draft",
    },
  );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (a.name.trim()) save({ ...a, name: a.name.trim() });
      }}
    >
      <label>
        {labels.agentName}
        <input
          required
          maxLength={18}
          pattern=".*\S.*"
          value={a.name}
          onChange={(e) => set({ ...a, name: e.target.value })}
        />
      </label>
      <label>
        {labels.specialization}
        <select
          value={a.role}
          onChange={(e) => {
            const i = roles.indexOf(e.target.value as Role);
            set({
              ...a,
              role: roles[i],
              path: sample.agents[i].path,
              avatar: names[i],
              strategy: strategies[i][0],
            });
          }}
        >
          {roles.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </label>
      <label>
        {labels.avatar}
        <select
          value={a.avatar}
          onChange={(e) => set({ ...a, avatar: e.target.value })}
        >
          {names.map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </label>
      <label>
        {labels.virtualCapitalUSD}
        <input
          type="number"
          min="1"
          max="1000000"
          step="0.01"
          value={a.capital || ""}
          required
          onChange={(e) => set({ ...a, capital: Number(e.target.value) })}
        />
      </label>
      <label>
        {labels.risk}
        <select
          value={a.risk}
          onChange={(e) => set({ ...a, risk: e.target.value })}
        >
          {[labels.low, labels.balanced, labels.high].map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </label>
      <label>
        {labels.strategy}
        <select
          value={a.strategy}
          onChange={(e) => set({ ...a, strategy: e.target.value })}
        >
          {strategies[roles.indexOf(a.role)].map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </label>
      <div className="df-preview">
        <Portrait avatar={a.avatar} />
        <span>
          {a.name || labels.newAgent} · {a.role}
          <small>
            {usd(a.capital)} · {a.strategy}
          </small>
        </span>
      </div>
      <p>{labels.previewOnlyDraftsResetWhenYouLeaveThisW}</p>
      <button className="df-primary" disabled={!a.name.trim()}>
        {labels.saveDraft}
      </button>
    </form>
  );
}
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
function Launch() {
  const [symbol, setSymbol] = useState("ORBIT"),
    [amount, setAmount] = useState(5000);
  return (
    <div className="df-columns">
      <Panel title={labels.launchPreview}>
        <label>
          {labels.tokenSymbol}
          <input
            maxLength={8}
            value={symbol}
            onChange={(e) =>
              setSymbol(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))
            }
          />
        </label>
        <label>
          {labels.virtualLiquidity}
          <input
            type="range"
            min={100}
            max={treasury.cash}
            value={amount}
            onChange={(e) => setAmount(Number(e.target.value))}
          />
        </label>
        <p>
          {symbol || "—"}
          {labels.uSDC}
          {usd(amount)}
        </p>
        <p>{labels.previewOnlyNoTokenWillBeIssued}</p>
      </Panel>
      <Panel title={labels.gENESISORBIT}>
        <Rows
          rows={[
            ["Token configuration", "Complete"],
            ["Liquidity setup", pct],
            ["Graduation", "Pending"],
          ]}
        />
        <progress max="100" value={launch.progress} />
      </Panel>
    </div>
  );
}
function Section({
  page,
  agents,
  toggle,
  edit,
}: {
  page: string;
  agents: Agent[];
  toggle: (id: string) => void;
  edit: (a: Agent) => void;
}) {
  const [q, query] = useState("");
  const search = (
    <input
      type="search"
      aria-label={labels.filter}
      placeholder={labels.filterByAgentOrActivity}
      value={q}
      onChange={(e) => query(e.target.value)}
    />
  );
  const cards = agents
    .filter((a) =>
      [a.name, a.role, a.status]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()),
    )
    .map((a) => (
      <Card
        key={a.id}
        agent={a}
        edit={() => edit(a)}
        toggle={() => toggle(a.id)}
      />
    ));
  const gallery = (
    <div className="df-grid">
      {cards.length ? cards : <p>{labels.noMatchingAgents}</p>}
    </div>
  );
  switch (page) {
    case "my-agents":
      return (
        <>
          {search}
          {gallery}
        </>
      );
    case "trading":
      return (
        <>
          <Market />
          <div className="df-columns">
            <Panel title={labels.openPositions}>
              <Rows
                rows={sample.positions.map((p) => [
                  p.pair,
                  p.quantity + " SOL",
                  usd(p.entry),
                ])}
              />
            </Panel>
            <Panel title={labels.orderHistory}>
              <Rows
                rows={orders.map((o) => [
                  o.time,
                  o.side,
                  o.quantity + " SOL",
                  usd(o.entry),
                ])}
              />
            </Panel>
          </div>
        </>
      );
    case "mining":
      return (
        <div className="df-columns">
          <Panel title={labels.hELIOSMiningRigs}>
            <Rows
              rows={Array.from({ length: mining.rigs }, (_, i) => [
                "Rig 0" + (i + 1),
                mining.hashrate / mining.rigs + " TH/s",
                mining.uptime + "%",
              ])}
            />
            <Spark bars />
          </Panel>
          <Panel title={labels.blockRewards}>
            <Rows
              rows={rewards.map((r) => [r.time, r.btc.toFixed(7) + " BTC"])}
            />
            <h3>{reward}</h3>
            <p>{labels.virtualRewardsOnlyNoMiningRunsOnThisDev}</p>
          </Panel>
        </div>
      );
    case "launchpad":
      return <Launch />;
    case "treasury":
      return (
        <div className="df-columns">
          <Panel title={labels.virtualPortfolio + usd(total)}>
            {Object.entries(treasury).map(([k, v]) => (
              <div key={k}>
                <div className="df-row">
                  <b>{k}</b>
                  {usd(v)}
                </div>
                <progress max={total} value={v} />
              </div>
            ))}
          </Panel>
          <Panel title={labels.treasuryMovements}>
            <Rows
              rows={sample.ledger.map((t) => [
                t.time,
                t.agent,
                t.description,
                usd(t.usd),
              ])}
            />
          </Panel>
        </div>
      );
    case "activity":
      return (
        <>
          {search}
          <Feed filter={q} />
        </>
      );
    default:
      return (
        <>
          <Metrics agents={agents} />
          <div className="df-main">
            <Market />
            <Feed />
          </div>
          <div className="df-row">
            <h2>{labels.activeAgents}</h2>
            <Link to="/app/my-agents">
              {labels.viewAll}
              <ArrowUpRight />
            </Link>
          </div>
          <div className="df-grid">{cards.slice(0, 3)}</div>
        </>
      );
  }
}
export function Demo() {
  const page =
    useLocation().pathname.split("/").filter(Boolean).at(-1) || "home";
  const [agents, setAgents] = useState(sample.agents);
  const [editing, edit] = useState<Agent | null | undefined>(null);
  const [menu, setMenu] = useState(false),
    [fold, setFold] = useState(false),
    [motion, setMotion] = useState(true);
  const [saved, setSaved] = useState(false);
  function toggle(id: string) {
    setAgents((list) =>
      list.map((a) =>
        a.id !== id
          ? a
          : { ...a, status: a.status === "Paused" ? "Preview" : "Paused" },
      ),
    );
  }
  function save(a: Agent) {
    setAgents((list) =>
      a.id
        ? list.map((item) => (item.id === a.id ? a : item))
        : [...list, { ...a, id: "draft-" + list.length }],
    );
    edit(null);
    setSaved(true);
  }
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
          <Link to="/app/workspace" title={labels.workspace}>
            <Boxes />
            <span>{labels.workspace}</span>
          </Link>
          {navItems[7]}
          <Link to="/" title={labels.backToHome}>
            <Home />
            <span>{labels.backToHome}</span>
          </Link>
        </footer>
      </aside>
      {menu && (
        <button
          className="df-shade"
          aria-label={labels.closeMenu}
          onClick={() => setMenu(false)}
        />
      )}
      <main key={page} className={page === "home" ? "df-home" : "df-inner"}>
        <header>
          <button
            className="df-menu"
            aria-label={labels.menu}
            onClick={() => setMenu(true)}
          >
            <Menu />
          </button>
          <button
            className="df-fold"
            aria-label={labels.toggleSidebar}
            onClick={() => setFold(!fold)}
          >
            <PiSidebar />
          </button>
          <h1>
            {page === "home"
              ? labels.commandCenter
              : nav.find((n) => n[0] === page)?.[1]}
          </h1>
          <Badge />
          <button className="df-primary" onClick={() => edit(undefined)}>
            <Plus />
            {labels.createAgent}
          </button>
        </header>
        {page === "settings" ? (
          <Panel title={labels.displayPreferences}>
            <label>
              <input
                type="checkbox"
                checked={motion}
                onChange={() => setMotion(!motion)}
              />{" "}
              {labels.interfaceAnimations}
            </label>
            <p>{labels.simulationModeSessionOnly}</p>
            <Link to="/app/configuration">
              {labels.workspaceConfiguration}
              <ArrowUpRight />
            </Link>
            <a
              href="https://www.tradingview.com/"
              target="_blank"
              rel="noreferrer"
            >
              {labels.lightweightCharts2025TradingViewInc}
            </a>
          </Panel>
        ) : (
          <Section page={page} agents={agents} toggle={toggle} edit={edit} />
        )}
      </main>
      {editing !== null && (
        <Modal
          title={editing ? labels.editDraft : labels.createAgent}
          close={() => edit(null)}
        >
          <Editor initial={editing} save={save} />
        </Modal>
      )}
      {saved && (
        <Modal title={labels.draftSaved} close={() => setSaved(false)}>
          <Link
            className="df-primary"
            to="/app/my-agents"
            onClick={() => setSaved(false)}
          >
            {labels.myAgents}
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
