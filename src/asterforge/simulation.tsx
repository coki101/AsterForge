import { useEffect, useState } from "react";
import { Link } from "react-router";
import {
  PiPlayFill,
  PiPauseFill,
  PiArrowClockwise,
  PiArrowRight,
  PiCheckCircleFill,
} from "react-icons/pi";
import { api } from "./core-client";
import { assessment } from "./forge/config";
import "./simulation.css";
const crew = [
  ["PROMETHEUS", "Venture builder", "forge", "Idea review"],
  ["GENESIS", "Launchpad", "launchpad", "Token allocation"],
  ["SENTINEL", "Risk analyst", "security", "Safety review"],
  ["NEXUS", "Virtual trading", "trading", "Order execution"],
  ["HELIOS", "Rewards", "launchpool", "Reward allocation"],
];
const example = {
  name: "Relay Grid",
  symbol: "GRID",
  idea: "Share unused computing power with independent developers.",
  market: "growth",
  size: 500,
  stake: 10000,
  supply: 1000000,
};
const scenarios = {
  growth: "Price breakout",
  selloff: "Sudden sell-off",
  freeze: "Freeze authority active",
  thin: "Low liquidity",
};
const fmt = (x: number) =>
  x.toLocaleString("en-US", { maximumFractionDigits: 6 });
const usd = (x: number) =>
  x.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  });
const face = (i: number) =>
  i === 0
    ? "/asterforge/studio/agent.webp"
    : "/asterforge/demo/" + crew[i][0] + "-240.webp";
export default function Simulation() {
  const [project, set] = useState(example),
    [version, restart] = useState(0),
    [result, save] = useState<any>(),
    [error, fail] = useState(""),
    [tick, seek] = useState(0),
    [play, run] = useState(true),
    [speed, rate] = useState(1),
    [claimed, claim] = useState(false),
    [editing, edit] = useState(false);
  useEffect(() => {
    let alive = true;
    const { market, supply, size, stake } = project;
    const query = new URLSearchParams({
      market,
      supply: String(supply),
      size: String(size),
      stake: String(stake),
    });
    api("simulation?" + query)
      .then((v) => {
        if (alive) save(v);
      })
      .catch((e) => {
        if (alive) fail(e.message);
      });
    return () => {
      alive = false;
    };
  }, [project, version]);
  useEffect(() => {
    if (!result || !play || tick >= 20 || editing) return;
    const timer = setTimeout(
      () => seek((n) => Math.min(20, n + 1)),
      1200 / speed,
    );
    return () => clearTimeout(timer);
  }, [result, play, tick, speed, editing]);
  function reset(next: typeof example) {
    set(next);
    restart((n) => n + 1);
    seek(0);
    run(true);
    save(undefined);
    fail("");
    claim(false);
    edit(false);
  }
  const idx = Math.min(4, Math.floor(tick / 4)),
    done = tick === 20,
    r = result,
    token = "$" + project.symbol,
    lock = r?.blocked || r?.entry?.error;
  const review = assessment({ name: project.name, idea: project.idea }, []);
  const messages: string[][] = r
    ? [
        [
          "Reading the product brief",
          project.idea,
          "Checking evidence of demand",
          review.decision + " · Continue as a hypothetical launch.",
        ],
        [
          "Building " + token + " on a virtual ledger",
          fmt(r.supply) + " tokens · 6 decimals",
          fmt(r.supply - r.reserve) + " outside the reward pool",
          fmt(r.reserve) + " " + token + " reserved for HELIOS · 10%",
        ],
        [
          "Checking mint and freeze permissions",
          r.market === "freeze"
            ? "Critical flag · Freeze authority retained"
            : "Mint and freeze authorities revoked",
          usd(r.liquidity) + " liquidity · " + usd(r.minimum) + " required",
          "Scenario score " +
            r.score +
            "/100 · " +
            (lock ? "Blocked · " + lock : "Eligible for virtual trading"),
        ],
        [
          "Evaluating a " + usd(r.size) + " virtual buy",
          lock
            ? "Buy rejected · " + lock
            : "Bought " +
              fmt(r.entry.qty) +
              " " +
              token +
              " at " +
              usd(r.prices[0]),
          lock ? "No exposure opened" : "Watching the 4% stop and 8% target",
          lock
            ? "Cash preserved · " + usd(r.cash)
            : (r.exit?.reason || "Position open") +
              " · Net P&L " +
              usd(r.pnl) +
              " · Costs " +
              usd(r.fees),
        ],
        [
          "Reading the separate 10% reward reserve",
          fmt(r.stake) + " virtual AFORGE staked for one day",
          "Your weight · " +
            fmt((100 * r.stake) / (r.stake + 90000)) +
            "% of the pool",
          fmt(r.reward) +
            " " +
            token +
            " allocated · independent of trading results",
        ],
      ]
    : [];
  const stage = crew[idx];
  return (
    <section className="af-sim">
      <div className="as-top">
        <div>
          <small>PUBLIC SIMULATION · NO WALLET</small>
          <h2>
            {project.name} <span>{token}</span>
          </h2>
        </div>
        <div className="as-controls">
          <button className="df-outline" onClick={() => edit(!editing)}>
            {editing ? "Close" : "Customize"}
          </button>
          <button
            aria-label="Restart"
            className="df-outline"
            onClick={() => reset(project)}
          >
            <PiArrowClockwise />
          </button>
          <button
            disabled={!r || editing}
            className="df-primary"
            onClick={() => (done ? reset(project) : run(!play))}
          >
            {play && !done ? <PiPauseFill /> : <PiPlayFill />}
            {done ? "Replay" : play ? "Pause" : "Resume"}
          </button>
          <select
            aria-label="Playback speed"
            value={speed}
            onChange={(e) => rate(+e.target.value)}
          >
            {[0.5, 1, 2, 4].map((v) => (
              <option key={v} value={v}>
                {v}×
              </option>
            ))}
          </select>
        </div>
      </div>
      {editing && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const d = new FormData(e.currentTarget);
            reset({
              name: String(d.get("name")).trim(),
              idea: String(d.get("idea")).trim(),
              symbol: String(d.get("symbol")).toUpperCase(),
              supply: Number(d.get("supply")),
              size: Number(d.get("size")),
              stake: Number(d.get("stake")),
              market: String(d.get("market")),
            });
          }}
        >
          <label>
            Project
            <input
              name="name"
              required
              maxLength={40}
              pattern=".*\S.*"
              defaultValue={project.name}
            />
          </label>
          <label>
            Ticker
            <input
              required
              pattern="[a-zA-Z0-9]{1,10}"
              name="symbol"
              defaultValue={project.symbol}
            />
          </label>
          <label>
            Brief
            <input
              name="idea"
              required
              maxLength={220}
              defaultValue={project.idea}
            />
          </label>
          <label>
            Token supply
            <input
              name="supply"
              type="number"
              min={10000}
              max={1000000000}
              required
              defaultValue={project.supply}
            />
          </label>
          <label>
            Virtual buy · USD
            <input
              name="size"
              type="number"
              min={10}
              max={1000}
              required
              defaultValue={project.size}
            />
          </label>
          <label>
            Stake · virtual AFORGE
            <input
              name="stake"
              type="number"
              min={0}
              max={100000}
              required
              defaultValue={project.stake}
            />
          </label>
          <label>
            Market
            <select name="market" defaultValue={project.market}>
              {Object.entries(scenarios).map(([v, t]) => (
                <option key={v} value={v}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <button className="df-primary">
            Run my scenario <PiArrowRight />
          </button>
        </form>
      )}
      <div className="as-team">
        {crew.map(([name, role], i) => (
          <button
            key={name}
            disabled={!r || editing}
            className={idx === i ? "current" : ""}
            onClick={() => {
              seek(i * 4);
              run(true);
            }}
          >
            <img src={face(i)} alt="" />
            <b>{name}</b>
            <span>{role}</span>
            <small>
              {tick >= (i + 1) * 4 ? (
                <>
                  <PiCheckCircleFill /> {i === 3 && lock ? "Blocked" : "Done"}
                </>
              ) : i === idx ? (
                r ? (
                  play && !editing ? (
                    "Working"
                  ) : (
                    "Paused"
                  )
                ) : (
                  "Loading"
                )
              ) : (
                "Waiting"
              )}
            </small>
          </button>
        ))}
      </div>
      <progress aria-label="Simulation progress" max={20} value={tick} />
      {error ? (
        <p role="alert">
          {error}{" "}
          <button className="df-outline" onClick={() => reset(project)}>
            Retry
          </button>
        </p>
      ) : !r ? (
        <p>Loading scenario…</p>
      ) : (
        <>
          <div className="as-board">
            <section>
              <div className="as-top">
                <small>{done ? "COMPLETE" : stage[0] + " · " + stage[3]}</small>
                <Link to={"/app/" + stage[2]}>
                  Open {stage[0]} <PiArrowRight />
                </Link>
              </div>
              <div className="as-log" aria-live="polite">
                {messages
                  .flat()
                  .slice(0, Math.min(20, tick + 1))
                  .slice(-5)
                  .reverse()
                  .map((line, i) => (
                    <div key={i}>
                      <b>{crew[Math.floor((Math.min(tick, 19) - i) / 4)][0]}</b>
                      <span>{line}</span>
                    </div>
                  ))}
              </div>
            </section>
            <section>
              <small>VIRTUAL PORTFOLIO · USD</small>
              <h2>
                {usd(
                  tick >= 15
                    ? r.cash
                    : tick >= 13 && !lock
                      ? r.capital - r.size
                      : r.capital,
                )}
              </h2>
              <p>
                {tick < 13
                  ? "Order size " + usd(r.size)
                  : lock
                    ? "Order blocked"
                    : tick < 15
                      ? "Position open"
                      : "Net P&L " + usd(r.pnl)}
              </p>
              <div className="as-plot">
                <svg
                  viewBox="0 0 280 60"
                  preserveAspectRatio="none"
                  role="img"
                  aria-label="Simulated price path"
                >
                  <polyline
                    points={r.prices
                      .slice(
                        0,
                        tick < 12 ? 1 : Math.min(8, 2 + (tick - 12) * 2),
                      )
                      .map(
                        (v: number, i: number) =>
                          i * 40 + "," + (36 - (v / r.prices[0] - 1) * 340),
                      )
                      .join(" ")}
                    fill="none"
                    stroke={r.market === "selloff" ? "#ff958d" : "#68e9bd"}
                    strokeWidth={2.5}
                  />
                </svg>
              </div>
              <p>
                {tick >= 7
                  ? fmt(r.reserve) + " " + token + " reserved"
                  : "Reward pool pending"}
              </p>
              {done && (
                <button
                  className="df-primary"
                  disabled={claimed || !r.reward}
                  onClick={() => claim(true)}
                >
                  {claimed ? "Credited " : "Claim "}
                  {fmt(r.reward)} virtual {token}
                </button>
              )}
              {claimed && (
                <p>
                  Virtual token balance · {fmt(r.reward)} {token}
                </p>
              )}
            </section>
          </div>
          <Manual
            key={version}
            r={r}
            token={token}
            lock={lock}
            pause={() => run(false)}
          />
          <div className="as-controls">
            {Object.entries(scenarios).map(([v, t]) => (
              <button
                key={v}
                className="df-outline"
                aria-pressed={v === project.market}
                onClick={() => reset({ ...project, market: v })}
              >
                {t}
              </button>
            ))}
          </div>
          <p>
            These are simulated tasks and prices. The agent walkthrough and your
            manual trade use separate virtual balances. Each run starts with
            $10,000 virtual cash. The reward example uses 90,000 other virtual
            AFORGE staked for one day. Nothing is signed, sent or redeemable.
          </p>
        </>
      )}
    </section>
  );
}

function Manual({
  r,
  token,
  lock,
  pause,
}: {
  r: any;
  token: string;
  lock?: string;
  pause: () => void;
}) {
  const [step, move] = useState(-1),
    [sold, close] = useState(false);
  const quote = r.manual[step];
  const automatic = !!quote?.reason;
  const closed = sold || automatic;
  return (
    <div className="as-trade">
      <div>
        <small>YOUR TURN · VIRTUAL TRADING</small>
        <h3>
          {closed
            ? quote.reason || "Sold"
            : step < 0
              ? "Trade " + token
              : fmt(r.entry.qty) + " " + token + " held"}
        </h3>
        <p>
          {lock
            ? "SENTINEL blocked this purchase · " + lock
            : closed
              ? "Cash " +
                usd(quote.cash) +
                " · Net P&L " +
                usd(quote.pnl) +
                " · Costs " +
                usd(quote.fees)
              : step < 0
                ? "Entry $" +
                  fmt(r.prices[0]) +
                  " · 4% stop · 8% target · Change your order in Customize"
                : "Price $" +
                  fmt(quote.price) +
                  " · P&L if sold " +
                  usd(quote.pnl)}
        </p>
      </div>
      <div className="as-controls">
        {step < 0 ? (
          <button
            disabled={!!lock || !r.manual.length}
            className="df-primary"
            onClick={() => {
              pause();
              move(0);
            }}
          >
            Buy {usd(r.size)} virtual
          </button>
        ) : closed ? (
          <button
            className="df-outline"
            onClick={() => {
              move(-1);
              close(false);
            }}
          >
            New trade
          </button>
        ) : (
          <>
            <button
              className="df-outline"
              disabled={step + 1 >= r.manual.length}
              onClick={() => move(step + 1)}
            >
              Next price
            </button>
            <button
              className="df-primary"
              disabled={!quote.filled}
              onClick={() => close(true)}
            >
              Sell all virtual
            </button>
          </>
        )}
      </div>
    </div>
  );
}
