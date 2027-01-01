import { ventureText as copy } from "../venture-text";
import { miningLabels } from "#/asterforge/demo/miningLabels";
import { useState } from "react";
import {
  PiAtom,
  PiPlanet,
  PiHexagon,
  PiDiamondsFour,
  PiWaves,
  PiStack,
  PiChartPieSlice,
  PiCheckCircle,
} from "react-icons/pi";
import { Link } from "react-router";
import { type Pool, type Config, modes, policies } from "./economy-schema";
import { type State, type Agent, ensure, log } from "./engine";
import {
  weights,
  active,
  available,
  claim,
  fmt,
  units,
  findPool,
  reserve,
  stake,
  pending,
  sum,
  valuation,
  sellRewards,
  miner,
} from "./pools";
import { project, money } from "./data";
import { change } from "./store";
import { Portrait } from "./common";
export type Props = { s: State; a: Agent };
export const duration = (n: number) =>
  n >= 86400
    ? Math.ceil(n / 86400) + "d"
    : n >= 3600
      ? Math.floor(n / 3600) + "h " + Math.floor((n % 3600) / 60) + "m"
      : Math.floor(n / 60) + "m " + (n % 60) + "s";
export const pct = (n: number, d: number) =>
  (d ? (100 * n) / d : 0).toFixed(2) + "%";
export function Coin({ c }: { c: Config }) {
  const seed = [...c.symbol].reduce((n, v) => n * 31 + v.charCodeAt(0), 0),
    Icon = [
      PiAtom,
      PiPlanet,
      PiHexagon,
      PiDiamondsFour,
      PiWaves,
      PiStack,
      PiChartPieSlice,
    ][seed % 7];
  return (
    <span className={"df-eco-coin df-eco-hue" + (seed % 6)}>
      {c.logo ? <img alt="" src={c.logo} /> : <Icon />}
    </span>
  );
}
export function Tabs({
  values,
  value,
  set,
}: {
  values: readonly string[];
  value: string;
  set: (v: string) => void;
}) {
  return (
    <div className="df-eco-tabs">
      {values.map((v) => (
        <button key={v} aria-pressed={value === v} onClick={() => set(v)}>
          {v}
        </button>
      ))}
    </div>
  );
}
export function Pairs({ rows }: { rows: (string | number)[][] }) {
  return (
    <div className="df-eco-pairs">
      {rows.map(([k, v]) => (
        <div key={k}>
          <span>{k}</span>
          <b>{v}</b>
        </div>
      ))}
    </div>
  );
}
export const rewardValue = (s: State) =>
  sum(s.economy.pools.map((p) => valuation(s, p, pending(p))));
export function Portfolio({ s, a }: { s: State; a?: Agent }) {
  const e = s.economy,
    [policy, set] = useState<string>(e.policy),
    [sell, setSell] = useState(e.sell),
    [compound, setCompound] = useState(e.reinvest);
  return (
    <section className="df-eco-economy df-panel df-eco-box" data-role="Trading">
      <h3>{miningLabels.rewardPortfolioNEXUS}</h3>
      <p>{miningLabels.claimedTokensStayInYourWalletUntilYouCh}</p>
      {a && (
        <>
          <Tabs
            values={policies}
            value={policy}
            set={(v) => {
              set(v);
              const i = policies.indexOf(v as typeof e.policy);
              setSell([0, 100, 50, 0, 30][i]);
              setCompound([0, 0, 0, 100, 20][i]);
            }}
          />
          <div className="df-eco-flex">
            <b>
              {miningLabels.hold}
              {100 - sell - compound}%
            </b>
            {[sell, compound].map((v, i) => (
              <label key={i}>
                {i ? miningLabels.reinvest : miningLabels.sellAlt}
                <input
                  type="number"
                  min="0"
                  max="100"
                  disabled={policy !== policies[4]}
                  value={v}
                  onChange={(ev) =>
                    (i ? setCompound : setSell)(Number(ev.target.value))
                  }
                />
              </label>
            ))}
            <button
              className="df-eco-cta"
              onClick={() =>
                change((xDraft) => {
                  const x = xDraft;
                  ensure(
                    [sell, compound].every(
                      (v) => Number.isInteger(v) && v >= 0,
                    ) && sell + compound <= 100,
                    "Check percentages",
                  );
                  Object.assign(x.economy, {
                    sell,
                    reinvest: compound,
                    policy,
                    trader: a.id,
                  });
                  for (const p of x.economy.pools) p.processed = p.claimed[0];
                  log(x, a, "Reward strategy", policy);
                })
              }
            >
              {miningLabels.applyToFutureClaims}
            </button>
          </div>
          <small>
            {miningLabels.activeAlt}
            {e.policy} · {e.sell}
            {miningLabels.toTreasury}
            {e.reinvest}
            {miningLabels.toStakingAt0101ConversionCostSaleInclud}
          </small>
        </>
      )}
      {e.pools
        .filter((p) => p.claimed[0])
        .map((p) => (
          <div className="df-eco-flex" key={p.id}>
            <Coin c={p.c} />
            <b>{p.c.symbol}</b>
            {units(p.claimed[0] - p.sold[0])}
            {miningLabels.held}
            {units(p.sold[0])}
            {miningLabels.sold}{" "}
            <span>
              {money(valuation(s, p, p.claimed[0] - p.sold[0]))}
              {miningLabels.est}
            </span>
            <button
              disabled={p.sold[0] === p.claimed[0]}
              onClick={() =>
                change((x) =>
                  ensure(
                    sellRewards(x, findPool(x, p.id), 0, true),
                    "Sale unavailable. Check trading agent, liquidity or presale.",
                  ),
                )
              }
            >
              {miningLabels.sellBalance}
            </button>
          </div>
        ))}
      {!e.pools.some((p) => p.claimed[0]) && (
        <Link to="/app/staking">{miningLabels.claimTokensInMiningCenter}</Link>
      )}
    </section>
  );
}
export function Mining({ s, a }: Props) {
  const [mode, set] = useState("Stake"),
    [amount, enter] = useState(""),
    [busy, wait] = useState(false),
    [message, tell] = useState("");
  const e = s.economy,
    u = e.people[0],
    live = e.pools.filter(active),
    map = weights(s),
    max = mode === "Stake" ? u.balance : u.stake,
    total = sum(e.people.map((v) => v.stake)),
    delta = (mode === "Stake" ? 1 : -1) * Number(amount),
    ready = e.pools.filter((p) => available(s, p));
  function redeem(p?: Pool) {
    if (busy) return;
    wait(true);
    void change((xDraft) => {
      const x = xDraft;
      if (p) claim(x, findPool(x, p.id));
      else
        for (const item of x.economy.pools)
          if (available(x, item)) claim(x, item);
    }).then((ok) => {
      wait(false);
      if (ok) tell("Rewards claimed · View in Portfolio");
    });
  }
  return (
    <div className="df-eco-economy" data-role="Mining">
      <div className="df-eco-banner df-panel">
        <Portrait avatar="HELIOS" />
        <div>
          <h3>{copy.heliosTitle}</h3>
          <p>{copy.stakingHelp}</p>
        </div>
      </div>
      {(s.paused || miner(s)?.status !== "Active") && (
        <div className="df-panel df-eco-flex">
          <span>{copy.rewardsPaused}</span>
          <button
            onClick={() =>
              change((state) => {
                state.paused = false;
                const m = miner(state);
                if (m) m.status = "Active";
              })
            }
          >
            {copy.resume}
          </button>
        </div>
      )}
      <div className="df-eco-layout af-stake">
        <section className="df-panel df-eco-box">
          <small>{miningLabels.myStake}</small>
          <h2>
            {fmt(u.stake)} {project.ticker}
          </h2>
          <Tabs
            values={["Stake", "Unstake"]}
            value={mode}
            set={(v) => {
              set(v);
              enter("");
            }}
          />
          <label>
            {miningLabels.available}
            {fmt(max)} {project.ticker}
            <input
              type="number"
              min="1"
              max={max}
              placeholder="0"
              aria-label={miningLabels.stakeAmount}
              value={amount}
              onChange={(ev) => enter(ev.target.value)}
            />
          </label>
          <div className="df-eco-flex">
            {[25, 50, 75, 100].map((n) => (
              <button
                key={n}
                onClick={() => enter(String(Math.floor((max * n) / 100)))}
              >
                {n === 100 ? "MAX" : n + "%"}
              </button>
            ))}
          </div>
          <small>
            {copy.stakeShare} {pct(u.stake, total)} · {live.length}{" "}
            {copy.launchCount}
          </small>
          <button
            className="df-eco-cta"
            disabled={
              busy ||
              !(
                Number(amount) > 0 &&
                Number(amount) <= max &&
                Number.isInteger(delta)
              )
            }
            onClick={() => {
              wait(true);
              void change((x) => stake(x, delta)).then((ok) => {
                wait(false);
                if (ok) {
                  enter("");
                  tell(
                    mode +
                      " complete · " +
                      fmt(Math.abs(delta)) +
                      " " +
                      project.ticker,
                  );
                }
              });
            }}
          >
            {mode}
            {miningLabels.tokens}
          </button>

          {u.mode !== modes[0] && (
            <button
              onClick={() =>
                change((state) => {
                  state.economy.people[0].mode = modes[0];
                  state.economy.miner = a.id;
                  const m = miner(state);
                  if (m) m.strategy = modes[0];
                })
              }
            >
              {copy.allLaunches}
            </button>
          )}
          {message && (
            <small role="status">
              <PiCheckCircle /> {message}
            </small>
          )}
          <Link to="/app/treasury">{miningLabels.rewardPortfolio}</Link>
        </section>
        <section className="df-panel df-eco-box">
          <div className="df-eco-flex">
            <h3>{copy.rewardTitle}</h3>
            <button
              className="df-eco-cta"
              disabled={busy || !ready.length}
              onClick={() => redeem()}
            >
              {copy.claimReady} ({ready.length})
            </button>
          </div>
          <small>
            {!u.stake
              ? copy.noStake
              : !live.length
                ? copy.noLaunches
                : copy.stakeStatus}
          </small>
          {e.pools
            .filter((p) => active(p) || pending(p) || p.claimed[0])
            .sort(
              (l, r) =>
                Number(!!available(s, r)) - Number(!!available(s, l)) ||
                Number(active(r)) - Number(active(l)) ||
                r.at - l.at,
            )
            .map((p) => (
              <div className="af-reward" key={p.id}>
                <div className="df-eco-flex">
                  <Coin c={p.c} />
                  <strong>{p.c.symbol}</strong>
                  <b>{units(available(s, p))}</b>
                  <button
                    disabled={busy || !available(s, p)}
                    onClick={() => redeem(p)}
                  >
                    {miningLabels.claim}
                  </button>
                </div>
                <small>
                  {copy.allocated} {fmt(map.get(p.id)?.[0] || 0)}{" "}
                  {project.ticker} · {copy.settled} {units(p.claimed[0])}{" "}
                  {p.c.symbol}
                </small>
                {pending(p) > available(s, p) && (
                  <small>
                    {copy.unlocks} {duration(p.opened + p.c.cliff - s.time)}
                  </small>
                )}
                {active(p) && (
                  <progress
                    value={p.issued}
                    max={reserve(p)}
                    aria-label={copy.distributed}
                  />
                )}
              </div>
            ))}
        </section>
      </div>
    </div>
  );
}
