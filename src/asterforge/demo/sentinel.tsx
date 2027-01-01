import { AgentInput } from "./signals";
import { useState } from "react";
import { Link } from "react-router";
import {
  PiPause,
  PiPlay,
  PiShieldCheck,
  PiWarningCircle,
} from "react-icons/pi";
import type { State, Agent } from "./schema";
import { money } from "./data";
import { Portrait, Spark } from "./common";
import { Coin, Pairs } from "./mining";
import { findPool, listing, liquid, price, fmt } from "./pools";
import { review, inspect, eligible, proceeds, unwind } from "./screening";
import { change } from "./store";
import { log } from "./engine";
const ui = {
  name: "SENTINEL",
  role: "AI Security",
  pause: "Pause SENTINEL",
  resume: "Resume SENTINEL",
  paused: "Paused",
  approved: "Eligible",
  blocked: "Blocked",
  watch: "Watch",
  checks: "Security review",
  verified: "Launch checks",
  help: "Seven checks on local project data. This score is not a contract audit, identity check or guarantee of safety.",
  threshold: "Minimum score",
  review: "Review now",
  last: "Last scan",
  empty: "Waiting for a launch.",
  active: "Active",
  pausedHint: "Screening paused. New launch entries are disabled.",
  rules:
    "NEXUS requires sufficient activity, concentration within limits, at least 30s of lock remaining and no critical failures. Reviews run every 10 virtual seconds.",
  risk: "Risk checks",
  market: "Launchpad markets",
  position: "Positions",
  closed: "Realized PnL",
  open: "Open PnL",
  mode: "Launch priority",
  skip: "Secondary only",
  on: "On",
  off: "Off",
  manage: "Security Center",
  trading: "NEXUS signals",
  limits:
    "Up to 65% of the trading budget is reserved for new launches. SOL, BTC or ETH can use up to 35%. One entry per project, three open launch positions maximum.",
  limitsOff: "No new launch positions. Existing exits remain active.",
  exit: "Close trade",
  orders: "Launch trades",
  none: "No open launch positions. NEXUS waits for eligible launches with remaining supply.",
  all: "All projects",
  awaiting: "Pending scan",
  held: "Held",
  check: "Review",
  assets: "Secondary market",
  pending: "Waiting for a scan",
  offHint: "Turn on SENTINEL to allow new positions.",
  sim: "Virtual orders · Launchpad only",
  details: "View checks",
  buy: "Entry",
  sold: "Sold",
  agent: "Agent",
  total: "Reviewed",
  history: "No launch trades yet.",
  description:
    "Screens new projects and blocks high-risk entries before NEXUS buys.",
  closedMarket: "Market closed",
};
function toggle() {
  void change((state) => {
    const d = state.desk;
    d.enabled = !d.enabled;
    if (d.enabled) review(state, true);
    log(
      state,
      null,
      "SENTINEL " + (d.enabled ? "resumed" : "paused"),
      "Risk control",
    );
    Object.assign(state.events[0], { agent: ui.name, role: "Security" });
  });
}
function results(s: State) {
  return s.economy.pools
    .filter((p) => liquid(listing(s, p)))
    .map((p) => {
      const r = s.desk.reports.find((v) => v.id === p.id);
      const check = inspect(s, p);
      return {
        p,
        r,
        check,
        status: !s.desk.enabled
          ? ui.paused
          : !r
            ? ui.awaiting
            : check.verdict === "Eligible" && !eligible(s, p)
              ? ui.watch
              : check.verdict,
      };
    })
    .sort((a, b) => b.check.score - a.check.score);
}
export function SentinelCard({
  s,
  mini = false,
}: {
  s: State;
  mini?: boolean;
}) {
  const rows = results(s),
    passed = rows.filter((v) => v.status === ui.approved).length,
    blocked = rows.filter((v) => v.status === ui.blocked).length;
  const task =
    s.desk.enabled && !s.paused ? rows.length + " markets" : ui.paused;
  if (mini)
    return (
      <Link
        className="df-mini"
        data-role="Security"
        to="/app/security?view=testnet"
      >
        <Portrait avatar={ui.name} />
        <span>
          <b>{ui.name}</b>
          <small>{ui.role}</small>
          <small>{task}</small>
        </span>
        <Spark values={rows.map((v) => v.check.score)} bars />
      </Link>
    );
  return (
    <article
      className="df-panel df-card"
      data-role="Security"
      data-paused={!s.desk.enabled || s.paused}
    >
      <Portrait avatar={ui.name} />
      <div>
        <div className="df-row">
          <Link to="/app/security?view=testnet">{ui.name}</Link>
          <button
            aria-label={s.desk.enabled ? ui.pause : ui.resume}
            onClick={toggle}
          >
            {s.desk.enabled ? <PiPause /> : <PiPlay />}
          </button>
        </div>
        <Link className="df-manage" to="/app/security?view=testnet">
          {ui.role}
          <PiShieldCheck />
        </Link>
        <strong>{task}</strong>
        <Spark values={rows.map((v) => v.check.score)} bars />
        <footer>
          <span>
            {ui.approved}
            <b>{passed}</b>
          </span>
          <span>
            {ui.blocked}
            <b>{blocked}</b>
          </span>
        </footer>
      </div>
    </article>
  );
}
export function Security({ s }: { s: State }) {
  const rows = results(s),
    d = s.desk;
  const [filter, set] = useState(ui.all);
  return (
    <div className="df-eco-economy" data-role="Security">
      <div className="df-eco-banner df-panel">
        <Portrait avatar={ui.name} />
        <div>
          <h3>
            {ui.name} · {ui.verified}
          </h3>
          <p>{d.enabled ? ui.help : ui.pausedHint}</p>
        </div>
        <button onClick={toggle}>{d.enabled ? ui.pause : ui.resume}</button>
        <button
          className="df-eco-cta"
          disabled={!d.enabled}
          onClick={() => change((state) => review(state, true))}
        >
          {ui.review}
        </button>
      </div>
      <AgentInput />
      <div className="df-eco-stats">
        {[ui.all, ui.approved, ui.watch, ui.blocked].map((v) => (
          <button key={v} aria-pressed={filter === v} onClick={() => set(v)}>
            {v}
            <strong>
              {v === ui.all
                ? rows.length
                : rows.filter((r) => r.status === v).length}
            </strong>
          </button>
        ))}
      </div>
      <section className="df-panel df-eco-box">
        <div className="df-eco-flex">
          <label>
            {ui.threshold}
            <select
              value={d.minimum}
              onChange={(ev) => {
                const value = Number(ev.target.value);
                void change((state) => {
                  state.desk.minimum = value;
                  review(state, true);
                });
              }}
            >
              {[60, 70, 80, 90, 100].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <p>{ui.rules}</p>
          <Link to="/app/trading?view=testnet">{ui.trading} →</Link>
        </div>
      </section>
      <div className="df-eco-projects">
        {rows
          .filter((v) => filter === ui.all || v.status === filter)
          .map(({ p, r, check, status }) => (
            <section
              className="df-panel df-eco-box"
              key={p.id}
              data-verdict={status}
            >
              <div className="df-eco-flex">
                <Coin c={p.c} />
                <div>
                  <h3>{p.c.name}</h3>
                  <small>{p.c.symbol}</small>
                </div>
                <strong>{status}</strong>
              </div>
              <div className="df-eco-flex">
                <h2>{check.score}/100</h2>
                <small>
                  {r
                    ? ui.last +
                      " · " +
                      new Date(r.at * 1000).toISOString().slice(11, 19)
                    : ui.pending}
                </small>
              </div>
              <progress max={100} value={check.score} />
              {check.checks.map(([name, ok, points, detail]) => (
                <div key={name} className="df-check" data-pass={ok}>
                  {ok ? <PiShieldCheck /> : <PiWarningCircle />}
                  <div>
                    {name}
                    <small>{detail}</small>
                  </div>
                  <b>
                    {ok ? points : 0}/{points}
                  </b>
                </div>
              ))}
            </section>
          ))}
      </div>
      {!rows.some((v) => filter === ui.all || v.status === filter) && (
        <p>{ui.empty}</p>
      )}
    </div>
  );
}
export function LaunchTrading({ s, a }: { s: State; a: Agent }) {
  const d = s.desk,
    rows = results(s),
    orders = s.events
      .filter((e) => e.role === "Trading" && e.detail.includes(" lots · "))
      .slice(0, 12);
  const [more, set] = useState(false);
  return (
    <div className="df-eco-economy" data-role="Trading">
      <div className="df-eco-banner df-panel">
        <Portrait avatar={a.avatar} />
        <div>
          <h3>
            {ui.market} · {ui.sim}
          </h3>
          <p>
            {!d.enabled ? ui.offHint : d.priority ? ui.limits : ui.limitsOff}
          </p>
        </div>
        <button
          aria-pressed={d.priority}
          onClick={() =>
            change((state) => {
              state.desk.priority = !state.desk.priority;
              log(state, a, ui.mode, state.desk.priority ? ui.on : ui.off);
            })
          }
        >
          {ui.mode} · {d.priority ? ui.on : ui.off}
        </button>
      </div>
      <section className="df-panel df-eco-box">
        <div className="df-eco-flex">
          <h3>
            {ui.position} · {d.positions.length}/3
          </h3>
          <span>
            {ui.closed} · {money(d.realized)}
          </span>
          <strong>
            {ui.open} ·{" "}
            {money(
              d.positions.reduce((n, h) => n + proceeds(s, h) - h.cost, 0),
            )}
          </strong>
          <Link to="/app/security?view=testnet">
            <PiShieldCheck />
            {ui.manage}
          </Link>
        </div>
        {d.positions.map((h) => {
          const p = findPool(s, h.id),
            x = listing(s, p);
          return (
            <div key={h.id} className="df-eco-flex">
              <Coin c={p.c} />
              <b>{x.symbol}</b>
              <span>
                {fmt((h.lots * p.c.supply * p.c.public) / 1e6)} ·{" "}
                {s.agents.find((t) => t.id === h.owner)?.name}
              </span>
              <span>
                {ui.buy} {money(h.cost)}
              </span>
              <strong>{money(proceeds(s, h) - h.cost)}</strong>
              <button
                onClick={() =>
                  change((state) => {
                    const current = state.desk.positions.find(
                      (t) => t.id === h.id,
                    );
                    if (current) unwind(state, current, "Manual exit");
                  })
                }
              >
                {ui.exit}
              </button>
            </div>
          );
        })}
        {!d.positions.length && <p>{ui.none}</p>}
      </section>
      <div className="df-eco-fields">
        <section className="df-panel df-eco-box">
          <h3>{ui.market}</h3>
          {rows.slice(0, more ? rows.length : 5).map(({ p, status, check }) => {
            const x = listing(s, p);
            return (
              <div className="df-market-row" key={p.id} data-verdict={status}>
                <Coin c={p.c} />
                <span>
                  {x.symbol}
                  <small>{x.name}</small>
                </span>
                <Spark values={x.history} />
                <b>${price(x, p.c).toFixed(6)}</b>
                <strong>
                  {status} · {check.score}
                </strong>
              </div>
            );
          })}
          {rows.length > 5 && (
            <button aria-pressed={more} onClick={() => set(!more)}>
              {ui.all}
            </button>
          )}
        </section>
        <section className="df-panel df-eco-box">
          <h3>{ui.orders}</h3>
          {orders.length ? (
            <Pairs
              rows={orders.map((e) => [
                "#" + e.id + " · " + e.title,
                money(e.amount) + " · " + e.detail,
              ])}
            />
          ) : (
            <p>{ui.history}</p>
          )}
        </section>
      </div>
      <h3>
        {ui.assets} · {a.asset}
      </h3>
    </div>
  );
}
