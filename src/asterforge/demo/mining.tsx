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
  listing,
  findPool,
  reserve,
  stake,
  pending,
  styles,
  sum,
  valuation,
  sellRewards,
  score,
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
function Board({ s, map }: { s: State; map: Map<number, number[]> }) {
  const [sort, set] = useState("Top Miners"),
    [query, search] = useState(""),
    [page, move] = useState(0),
    e = s.economy;
  const rows = e.people
    .map((u, i) => ({
      u,
      i,
      earned: sum(e.pools.map((p) => valuation(s, p, p.earned[i]))),
      pools: [...map.values()].filter((w) => w[i]).length,
    }))
    .sort((a, b) =>
      sort === "Top Earners"
        ? b.earned - a.earned
        : sort === "Recent Stakers"
          ? b.u.changed - a.u.changed
          : b.u.stake - a.u.stake,
    );
  const total = sum(rows.map((r) => r.u.stake)),
    rank = rows.findIndex((r) => !r.i) + 1,
    filtered = rows.filter(
      (r) =>
        r.u.name.toLowerCase().includes(query.toLowerCase()) &&
        (sort !== "My Position" || !r.i),
    );
  return (
    <section className="df-panel df-eco-box">
      <h3>
        {miningLabels.minersLeaderboard}
        {rank}
        {miningLabels.you}
      </h3>
      <Tabs
        values={["Top Miners", "Recent Stakers", "Top Earners", "My Position"]}
        value={sort}
        set={(v) => {
          set(v);
          move(0);
          search("");
        }}
      />
      <input
        type="search"
        placeholder={miningLabels.searchSimulatedMiners}
        value={query}
        onChange={(ev) => {
          search(ev.target.value);
          move(0);
        }}
      />
      <div className="df-eco-table">
        {filtered.slice(page * 8, page * 8 + 8).map((r) => (
          <div key={r.i}>
            <b>#{rows.indexOf(r) + 1}</b>
            <span className={"df-eco-avatar df-eco-hue" + (r.i % 6)}>
              {r.u.name[0]}
            </span>
            <span>
              {r.u.name}
              <small>
                {styles[r.u.profile]} ·{" "}
                {r.u.stake ? miningLabels.active : miningLabels.idle}
              </small>
            </span>
            <span>
              {fmt(r.u.stake)}
              <small>
                {miningLabels.staked}
                {pct(r.u.stake, total)}
              </small>
            </span>
            <span>
              {r.pools}
              {miningLabels.pools}
            </span>
            <span>
              {money(r.earned)}
              <small>{miningLabels.estEarned}</small>
            </span>
          </div>
        ))}
      </div>
      <div className="df-eco-flex">
        <button disabled={!page} onClick={() => move(page - 1)}>
          {miningLabels.previous}
        </button>
        {page + 1} / {Math.max(1, Math.ceil(filtered.length / 8))}
        <button
          disabled={8 * (page + 1) >= filtered.length}
          onClick={() => move(page + 1)}
        >
          {miningLabels.next}
        </button>
      </div>
    </section>
  );
}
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
        <Link to="/app/launchpool?view=testnet">
          {miningLabels.claimTokensInMiningCenter}
        </Link>
      )}
    </section>
  );
}
export function Mining({ s, a }: Props) {
  const [mode, set] = useState("Stake"),
    [amount, enter] = useState(""),
    [tab, show] = useState("Active pools"),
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
    void change((xDraft) => {
      const x = xDraft;
      if (p) claim(x, findPool(x, p.id));
      else
        for (const item of x.economy.pools)
          if (available(x, item)) claim(x, item);
    }).then((ok) => {
      if (ok) tell("Claimed · View your reward portfolio in Trading Terminal");
    });
  }
  return (
    <div className="df-eco-economy" data-role="Mining">
      {e.migrated && (
        <p>{miningLabels.upgradedFromEquipmentMiningPreviousCash}</p>
      )}
      <div className="df-eco-banner df-panel">
        <Portrait avatar={a.avatar} />
        <div>
          <h3>
            {a.name}
            {miningLabels.miningStaking}
          </h3>
          <p>
            {miningLabels.stake}
            {project.ticker}
            {miningLabels.onceShare10OfEachLaunchClaimTheNewToken}
          </p>
        </div>
        <b>
          {live.length}
          {miningLabels.activePools}
        </b>
      </div>
      <div className="df-eco-stats">
        {[
          [miningLabels.totalStakedAlt, fmt(total)],
          [miningLabels.myStake, fmt(u.stake)],
          [
            miningLabels.pendingRewards,
            money(rewardValue(s)) + miningLabels.est,
          ],
          [miningLabels.activeStakers, e.people.filter((v) => v.stake).length],
        ].map(([k, v]) => (
          <div key={k} className="df-panel">
            <small>{k}</small>
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      <div className="df-eco-layout">
        <section className="df-panel df-eco-box">
          <h3>{miningLabels.stakeEarn}</h3>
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
          <Pairs
            rows={[
              ["Est. network share", pct(u.stake + delta, total + delta)],
              ["Eligible pools", [...map.values()].filter((w) => w[0]).length],
            ]}
          />
          <button
            className="df-eco-cta"
            disabled={
              !(
                Number(amount) > 0 &&
                Number(amount) <= max &&
                Number.isInteger(delta)
              )
            }
            onClick={() =>
              change((x) => stake(x, delta)).then((ok) => {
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
              })
            }
          >
            {mode}
            {miningLabels.tokens}
          </button>
          <label>
            {miningLabels.miningStrategy}
            <select
              value={u.mode}
              onChange={(ev) => {
                const v = ev.target.value;
                void change((xDraft) => {
                  const x = xDraft;
                  x.economy.miner = a.id;
                  x.economy.people[0].mode = v as typeof u.mode;
                  x.agents.find((t) => t.id === a.id)!.strategy = v;
                  log(x, a, "Strategy", v);
                });
              }}
            >
              {modes.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
          <small>
            {u.mode === modes[0]
              ? miningLabels.equalSplitAcrossAllActivePools
              : u.mode === modes[1]
                ? miningLabels.selectPoolsBelowStakeIsSplitEquallyAcro
                : miningLabels.topTwoByLiquidityVolumeAndPublicShareAd}{" "}
            {miningLabels.managedBy}
            {miner(s)?.name} · {miner(s)?.status}
          </small>
          <button disabled={!ready.length} onClick={() => redeem()}>
            {miningLabels.claimAll}
            {ready.length})
          </button>
          {message && (
            <small role="status">
              <PiCheckCircle />
              {message}
            </small>
          )}
          <Link to="/app/trading?view=testnet">
            {miningLabels.rewardPortfolio}
          </Link>
        </section>
        <div className="df-eco-stack">
          <Tabs
            values={["Active pools", "All rewards", "Leaderboard"]}
            value={tab}
            set={show}
          />
          {tab === "Leaderboard" ? (
            <Board s={s} map={map} />
          ) : (
            e.pools
              .filter((p) => (tab === "Active pools" ? active(p) : p.opened))
              .map((p) => {
                const w = map.get(p.id) ?? [],
                  c = p.c,
                  selected = u.selected.includes(p.id);
                return (
                  <section key={p.id} className="df-panel df-eco-box">
                    <div className="df-eco-flex">
                      <Coin c={c} />
                      <div>
                        <h3>{c.name}</h3>
                        <small>
                          {c.symbol} · {c.category}
                        </small>
                      </div>
                      <strong>
                        {active(p)
                          ? duration(c.duration - p.elapsed)
                          : miningLabels.completed}
                      </strong>
                    </div>
                    <progress value={p.issued} max={reserve(p)} />
                    <small>
                      {pct(p.issued, reserve(p))}
                      {miningLabels.distributed} {w.filter(Boolean).length}
                      {miningLabels.miners} {pct(w[0] || 0, sum(w))}
                      {miningLabels.yours}
                    </small>
                    <div className="df-eco-flex">
                      <b>
                        {units(available(s, p))} {c.symbol}
                      </b>
                      <button
                        disabled={!available(s, p)}
                        onClick={() => redeem(p)}
                      >
                        {miningLabels.claim}
                      </button>
                      {u.mode === modes[1] && active(p) && (
                        <button
                          aria-pressed={selected}
                          onClick={() =>
                            change((xDraft) => {
                              const x = xDraft;
                              const user = x.economy.people[0];
                              user.selected = user.selected.includes(p.id)
                                ? user.selected.filter((id) => id !== p.id)
                                : [...user.selected, p.id];
                            })
                          }
                        >
                          {selected
                            ? miningLabels.remove
                            : miningLabels.selectPool}
                        </button>
                      )}
                    </div>
                    <details>
                      <summary>{miningLabels.viewDetails}</summary>
                      <Pairs
                        rows={[
                          ["Supply", fmt(c.supply)],
                          ["Mining allocation · 10%", units(reserve(p))],
                          ["Distributed", units(p.issued)],
                          ["Remaining", units(reserve(p) - p.issued)],
                          ["My stake", fmt(w[0] || 0)],
                          ["Accruing", units(p.accrued[0])],
                          ["Locked", units(pending(p) - available(s, p))],
                          ["Claimed", units(p.claimed[0])],
                          ["Release interval", c.frequency + "s"],
                          ["Smart score", score(s, p).toFixed(1)],
                          ["Market", listing(s, p).stage],
                        ]}
                      />
                    </details>
                  </section>
                );
              })
          )}
          {tab === "Active pools" && !live.length && (
            <Link to="/app/launchpad">
              {miningLabels.noActivePoolsCreateALaunch}
            </Link>
          )}
        </div>
        <section className="df-panel df-eco-box">
          <h3>{miningLabels.liveDistribution}</h3>
          <small>{miningLabels.simulatedParticipantsUTC}</small>
          {s.events
            .filter(
              (t) =>
                t.role === "Mining" ||
                (t.role === "Launchpad" && t.title.startsWith("Launched")),
            )
            .slice(0, 12)
            .map((t) => (
              <div className="df-eco-event" key={t.id}>
                <span
                  className={
                    "df-eco-avatar df-eco-hue" + (t.title.charCodeAt(0) % 6)
                  }
                >
                  {t.title[0]}
                </span>
                <div>
                  <b>{t.title}</b>
                  <small>
                    {t.detail} ·{" "}
                    {new Date(t.at * 1000).toISOString().slice(11, 19)}
                  </small>
                </div>
              </div>
            ))}
        </section>
      </div>
    </div>
  );
}
