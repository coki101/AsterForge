import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import { PiCoins, PiChartPie, PiLockKey } from "react-icons/pi";
import { api, useSession } from "../core-client";
import "../genesis/styles.css";
import "./mining.css";
const root = "/app/launchpool";
const tabs = [
  "Overview",
  "Stake",
  "Positions",
  "Rewards",
  "Strategies",
  "Calculator",
  "History",
  "Leaderboard",
];
const show = (x: unknown) => <pre>{JSON.stringify(x, null, 2)}</pre>;
const date = (v: any) => new Date(Number(v) * 1000).toLocaleString();
function format(n: any, d = 0) {
  if (n == null) return "—";
  const s = String(n).padStart(d + 1, "0");
  return (
    BigInt(s.slice(0, s.length - d)).toLocaleString("en-US") +
    (d ? ("." + s.slice(-d)).replace(/0+$/, "").replace(/\.$/, "") : "")
  );
}
export default function Mining({ summary = false }: { summary?: boolean }) {
  const u = useSession(),
    loc = useLocation();
  return <Panel key={loc.pathname + u?.id} summary={summary} />;
}
function Panel({ summary }: { summary: boolean }) {
  const u = useSession(),
    page = useLocation().pathname.split("/")[3] || "overview";
  const [data, set] = useState<any>({}),
    [error, msg] = useState(""),
    [busy, wait] = useState(false),
    [out, output] = useState<any>(),
    [refresh, rerun] = useState(0),
    [days, period] = useState("all");
  const [selected, choose] = useState<string[]>([]);
  const [prefs, edit] = useState<any>({}),
    [amount, write] = useState(""),
    [seconds, duration] = useState(""),
    [ref, reference] = useState(""),
    [sig, signature] = useState("");
  useEffect(() => {
    let alive = true;
    const paths: Record<string, string> = summary
      ? { stats: "helios/statistics" }
      : {
          stats: "helios/statistics",
          catalog: "launchpool",
          pool: u ? "staking/positions" : "staking/pool",
        };
    if (u) {
      paths.wallet = "staking/balance";
      if (summary) paths.dashboard = "helios/dashboard";
      else {
        paths.prefs = "helios/preferences";
        paths.portfolio = "helios/portfolio";
        if (page === "history") paths.history = "staking/history";
      }
    }
    if (page === "leaderboard")
      paths.leaders = "helios/leaderboard?days=" + days;
    for (const [key, path] of Object.entries(paths)) {
      api<any>(path)
        .then((value) => {
          if (alive) {
            if (key === "prefs") edit(value);
            set((x: any) => ({ ...x, [key]: value }));
          }
        })
        .catch((e) => {
          if (alive) {
            set((x: any) => ({ ...x, [key]: undefined }));
            msg(e.message);
          }
        });
    }
    return () => {
      alive = false;
    };
  }, [refresh, days]);
  const post = (label: string, path: string, body: any, disabled = false) => (
    <button
      disabled={busy || disabled}
      onClick={async () => {
        wait(true);
        msg("");
        output(null);
        try {
          const x = await api<any>(path, "POST", body);
          output(x);
          if (x.id) reference(x.id);
          if (path.endsWith("reconcile") || path.endsWith("preferences"))
            rerun(refresh + 1);
        } catch (cause) {
          const e = cause instanceof Error ? cause : new Error(String(cause));
          msg(e.message);
        } finally {
          wait(false);
        }
      }}
    >
      {label}
    </button>
  );
  const a = data.pool || {},
    w = data.wallet,
    all = data.catalog || [],
    rewards = data.portfolio || [],
    s = data.stats;
  const eligible = all.filter((x: any) =>
    prefs.strategy === "Selective"
      ? prefs.selections.includes(x.id)
      : prefs.strategy === "Smart"
        ? !x.reason && x.graduated && x.score >= prefs.minScore
        : prefs.strategy === "Sector"
          ? prefs.sectors.includes(x.sector)
          : true,
  );
  const detail = page.length === 36;
  const tile = (key: string, value: any) => (
    <div key={key}>
      <small>{key.replaceAll("_", " ").toUpperCase()}</small>
      <b>{value ?? "—"}</b>
    </div>
  );
  const metrics = (
    <div className="hm-metrics">
      {tile("ASTERF · Mainnet", format(w?.amount, w?.decimals))}
      {summary ? (
        Object.entries(data.dashboard || {}).map(([k, v]) => tile(k, v))
      ) : (
        <>
          {tile("Access", w?.levels?.join(" · "))}
          {tile("Staked · Devnet", format(a.total, a.decimals))}
          {tile(
            "Current share",
            a.shareBps != null ? Number(a.shareBps) / 100 + "%" : null,
          )}
          {tile("Reward assets", data.portfolio?.length)}
          {tile("Snapshots", s?.observations)}
        </>
      )}
      {tile("Closed snapshots", s?.epochs)}
    </div>
  );
  if (summary)
    return (
      <section className="gx hm">
        <h3>Ecosystem activity</h3>
        {metrics}
        <div>
          <Link to={root}>Open Launchpool →</Link>
          <Link to="/app/trading/portfolio">NEXUS Portfolio →</Link>
        </div>
      </section>
    );
  return (
    <div className="gx hm">
      <section>
        <small>
          <PiCoins /> HELIOS / MINING CENTER
        </small>
        <h2>ASTERF Launchpool</h2>
        <p>
          Explore project reserves and your time-weighted participation. Mainnet
          is read-only. Deposits and claims cannot be broadcast here.
        </p>
        {metrics}
        <div className="gx-row">
          {tabs.map((t) => (
            <Link
              aria-current={page === t.toLowerCase() ? "page" : undefined}
              key={t}
              to={root + (t === "Overview" ? "" : "/" + t.toLowerCase())}
            >
              {t}
            </Link>
          ))}
        </div>
      </section>
      <div role="status">{busy ? "Preparing…" : error}</div>
      {!u && <p>Sign in with Phantom to see your positions and allocations.</p>}
      {out && (
        <section>
          <button onClick={() => output(null)}>Dismiss</button>
          {show(out)}
        </section>
      )}
      {(page === "overview" || detail) && (
        <>
          <h3>Project reserves · {prefs.strategy || "All"} </h3>
          <div className="gx-grid">
            {(detail ? all.filter((x: any) => x.id === page) : eligible).map(
              (x: any) => (
                <section key={x.id}>
                  <small>
                    {x.status} · {x.network || "Pre-launch"}
                  </small>
                  <h3>
                    {x.name} · {x.symbol}
                  </h3>
                  <p>
                    {x.sector || "Unclassified"} · {x.phase || "Not issued"}
                  </p>
                  <p>
                    Unlock window · day {x.reward_cliff ?? 0} to{" "}
                    {x.reward_days ?? 30} after receipt
                  </p>
                  <p>HELIOS target 10% · {x.reserve || "Not funded"}</p>
                  <p>
                    Received raw units {x.amount || "—"} · Participants{" "}
                    {x.participants ?? "—"}
                  </p>
                  <p>
                    SENTINEL {x.score ?? "—"} · {x.reason || "Review available"}
                  </p>
                  <Link to={"/launch/" + x.id}>GENESIS</Link>
                  {!detail && <Link to={root + "/" + x.id}>Distribution</Link>}
                  {x.network === "mainnet-beta" && (
                    <>
                      <Link to={"/report/solana/" + x.mint}>SENTINEL</Link>
                      <Link to={"/app/trading?mint=" + x.mint}>NEXUS</Link>
                    </>
                  )}
                  {detail && show(x)}
                  {u?.roles.includes("Administrator") && x.signature && (
                    <>
                      {post(
                        "Reconcile reserve",
                        "helios/reserves/" + x.id + "/reconcile",
                        {},
                      )}
                      {x.root &&
                        post(
                          "Inspect multisig proposal",
                          "helios/reserves/" + x.id + "/proposal",
                          {},
                        )}
                    </>
                  )}
                </section>
              ),
            )}
          </div>
          {((!eligible.length && !detail) ||
            (detail && !all.some((x: any) => x.id === page))) && (
            <section>
              No matching public launches.{" "}
              <Link to="/app/launchpad">Explore GENESIS</Link>
            </section>
          )}
        </>
      )}
      {["stake", "positions"].includes(page) && (
        <section>
          <h3>
            <PiLockKey /> Devnet staking
          </h3>
          {!a.configured ? (
            <p>
              Awaiting an approved Devnet pool and mint. Mainnet ASTERF cannot
              be deposited here.
            </p>
          ) : (
            <>
              <p>
                Pool {a.pool} · Mint {a.mint}
              </p>
              <p>
                Vault {format(a.totalRaw, a.decimals)} · Available{" "}
                {format(a.balance, a.decimals)}
              </p>
              {page === "stake" && u && (
                <>
                  <label>
                    Deposit · raw units
                    <input
                      inputMode="numeric"
                      value={amount}
                      onChange={(e) => write(e.target.value)}
                    />
                  </label>
                  {[25, 50, 75, 100].map((n) => (
                    <button
                      key={n}
                      onClick={() =>
                        write(String((BigInt(a.balance) * BigInt(n)) / 100n))
                      }
                    >
                      {n === 100 ? "MAX" : n + "%"}
                    </button>
                  ))}
                  <label>
                    Lock seconds · {a.minSeconds}–{a.maxSeconds}
                    <input
                      value={seconds}
                      onChange={(e) => duration(e.target.value)}
                    />
                  </label>
                  {a.periods?.map((t: any) => (
                    <button
                      key={t.days}
                      disabled={!t.weight || !t.days}
                      onClick={() => duration(String(t.days * 86400))}
                    >
                      {t.days}d ·{" "}
                      {t.weight ? Number(t.weight) / 1e9 + "×" : "Unavailable"}
                    </button>
                  ))}
                  {post(
                    "Prepare deposit",
                    "staking/deposit/prepare",
                    { amount, seconds },
                    !a.preparation,
                  )}
                </>
              )}
              {a.positions?.map((x: any) => (
                <section key={x.receipt}>
                  <h3>
                    {format(x.raw, a.decimals)} · unlock {date(x.unlockSeconds)}
                  </h3>
                  <p>
                    {x.receipt} · Weight {x.effective}
                  </p>
                  {post(
                    "Prepare full withdrawal",
                    "staking/withdraw/prepare",
                    { receipt: x.receipt },
                    !a.preparation ||
                      Date.now() < Number(x.unlockSeconds) * 1000,
                  )}
                  {post(
                    "Native staking rewards",
                    "staking/claim/prepare",
                    { receipt: x.receipt },
                    !a.preparation,
                  )}
                </section>
              ))}
              {!a.preparation && <p>Unsigned preparation is locked.</p>}
              {u && (
                <details>
                  <summary>Reconcile a finalized operation</summary>
                  <input
                    placeholder="Preparation ID"
                    value={ref}
                    onChange={(e) => reference(e.target.value)}
                  />
                  <input
                    placeholder="Transaction signature"
                    value={sig}
                    onChange={(e) => signature(e.target.value)}
                  />
                  {post("Verify signature", "staking/reconcile", {
                    id: ref,
                    signature: sig,
                  })}
                </details>
              )}
            </>
          )}
        </section>
      )}
      {page === "strategies" && prefs.strategy && (
        <section>
          <h3>Mining preferences</h3>
          <p>
            Filters affect discovery only. Each verified distribution uses all
            eligible stake independently.
          </p>
          {["Auto", "Selective", "Smart", "Sector"].map((strategy) => (
            <button
              key={strategy}
              aria-pressed={strategy === prefs.strategy}
              onClick={() => edit({ ...prefs, strategy })}
            >
              {strategy}
            </button>
          ))}
          {prefs.strategy === "Selective" &&
            all.map((x: any) => (
              <button
                key={x.id}
                aria-pressed={prefs.selections.includes(x.id)}
                onClick={() =>
                  edit({
                    ...prefs,
                    selections: prefs.selections.includes(x.id)
                      ? prefs.selections.filter((i: string) => i !== x.id)
                      : [...prefs.selections, x.id],
                  })
                }
              >
                {x.name}
              </button>
            ))}
          {prefs.strategy === "Smart" && (
            <label>
              Minimum score for graduated projects passing NEXUS policy
              <input
                type="number"
                min="83"
                max="100"
                value={prefs.minScore}
                onChange={(e) =>
                  edit({ ...prefs, minScore: Number(e.target.value) })
                }
              />
            </label>
          )}
          {prefs.strategy === "Sector" && (
            <label>
              Project sectors · comma separated
              <input
                defaultValue={prefs.sectors.join(", ")}
                onChange={(e) =>
                  edit({
                    ...prefs,
                    sectors: e.target.value
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
              />
            </label>
          )}
          <label>
            <input
              type="checkbox"
              checked={prefs.leaderboard}
              onChange={(e) =>
                edit({ ...prefs, leaderboard: e.target.checked })
              }
            />
            Share my abbreviated address and stake on the leaderboard
          </label>
          {post("Save preferences", "helios/preferences", prefs)}
        </section>
      )}
      {page === "rewards" && (
        <section>
          <h3>Reward portfolio</h3>
          <p>
            Allocations are shown in raw units. Reconcile each asset against
            finalized on-chain records before preparing a claim.
          </p>
          {!rewards.length && <p>No allocations found.</p>}
          {!!rewards.length && (
            <button
              onClick={() =>
                choose(
                  rewards
                    .filter((x: any) => Number(x.verified?.claimable) > 0)
                    .map((x: any) => x.launch),
                )
              }
            >
              Select all last observed available
            </button>
          )}
          {rewards.map((x: any) => (
            <section key={x.launch}>
              <small>
                {x.network} · {x.policy}
              </small>
              <h3>{x.mint}</h3>
              <label>
                <input
                  type="checkbox"
                  checked={selected.includes(x.launch)}
                  onChange={(e) =>
                    choose(
                      e.target.checked
                        ? [...selected, x.launch]
                        : selected.filter((id) => id !== x.launch),
                    )
                  }
                />{" "}
                Include in batch
              </label>
              <Link to={root + "/" + x.launch}>View distribution</Link>
              <a
                href={
                  "https://solscan.io/tx/" + x.signature + "?cluster=devnet"
                }
                target="_blank"
                rel="noreferrer"
              >
                Reserve on Solscan
              </a>
              <p>
                Unlocked {x.verified?.unlocked ?? "—"} · Locked{" "}
                {x.verified?.locked ?? "—"}
              </p>
              <p>
                Allocation {x.share.raw} · Claimed {x.verified?.claimed ?? "—"}{" "}
                · Last observed available {x.verified?.claimable ?? "—"}
              </p>
              <p>
                {x.mode || "Linear"} · First unlock {date(x.cliff ?? x.start)} →{" "}
                {date(x.finish)}
              </p>
              <progress
                max={100}
                value={Math.min(
                  100,
                  Date.now() / 1000 < Number(x.cliff ?? x.start)
                    ? 0
                    : x.start === x.finish
                      ? 100
                      : Math.max(
                          0,
                          (100 * (Date.now() / 1000 - x.start)) /
                            (x.finish - x.start),
                        ),
                )}
              />
              <details>
                <summary>Funding and proof</summary>
                {show(x)}
              </details>
              {post("Reconcile", "rewards/reconcile", { launch: x.launch })}
              {post(
                "Prepare claim",
                "rewards/" + x.launch + "/claim/prepare",
                {},
                !a.claimPreparation || !Number(x.verified?.claimable),
              )}
            </section>
          ))}
          {Array.from({ length: Math.ceil(selected.length / 4) }, (_, i) => (
            <div key={i}>
              {post(
                "Prepare Claim All · batch " + (i + 1),
                "rewards/claim-all/prepare",
                { launches: selected.slice(i * 4, i * 4 + 4) },
                !a.claimPreparation,
              )}
            </div>
          ))}
        </section>
      )}
      {page === "history" && (
        <section>
          <h3>Account activity</h3>
          {data.history?.map((x: any) => (
            <details key={x.reference}>
              <summary>
                {x.kind} · {new Date(x.created).toLocaleString()}
              </summary>
              {show(x)}
            </details>
          ))}
          {!data.history?.length && "No recorded activity."}
        </section>
      )}
      {page === "calculator" && <Calculator />}
      {page === "leaderboard" && (
        <section>
          <h3>Opt-in leaderboard · current Devnet stake</h3>
          <p>Filter by deposit age. Only recent snapshots are included.</p>
          {["7", "30", "90", "all"].map((x) => (
            <button key={x} aria-pressed={x === days} onClick={() => period(x)}>
              {x === "all" ? "All" : x + "d"}
            </button>
          ))}
          {data.leaders?.map((x: any, i: number) => (
            <p key={i}>
              {i + 1} · {x.alias} · {x.amount} raw units · since {date(x.since)}
            </p>
          ))}
          {!data.leaders?.length && <p>No eligible entries.</p>}
        </section>
      )}
    </div>
  );
}
function Calculator() {
  const [inputs, set] = useState<Record<string, string>>({
    cliff: "0",
    finish: "30",
  });
  const fields = {
    mine: "Your ASTERF stake",
    total: "Total ASTERF stake including yours",
    days: "Your days of participation",
    window: "Distribution window · days",
    weight: "Your effective multiplier · basis points (1× = 10000)",
    supply: "Project supply · raw units",
    cliff: "First unlock day",
    finish: "Final unlock day",
    elapsed: "Days since reserve receipt",
    price: "Optional hypothetical USD per whole reward token",
    decimals: "Reward token decimals",
  };
  let result;
  try {
    const n = (k: string) => {
      if (!/^\d{1,20}$/.test(inputs[k])) throw Error();
      return BigInt(inputs[k]);
    };
    const mine = n("mine"),
      total = n("total"),
      days = n("days"),
      windowDays = n("window"),
      weight = n("weight"),
      supply = n("supply"),
      elapsed = n("elapsed"),
      cliff = n("cliff"),
      finish = n("finish"),
      d = n("decimals");
    if (
      !mine ||
      !days ||
      !weight ||
      !supply ||
      total < mine ||
      days > windowDays ||
      supply % 10n ||
      supply >= 2n ** 64n ||
      cliff > finish ||
      finish > 3650n ||
      d > 9n
    )
      throw Error();
    const a = mine * days * weight,
      b = (total - mine) * windowDays * 10000n,
      reserve = supply / 10n,
      reward = (reserve * a) / (a + b),
      shareBps = Number((a * 10000n) / (a + b)),
      vested =
        elapsed < cliff
          ? 0n
          : elapsed >= finish
            ? reward
            : (reward * elapsed) / finish;
    result = (
      <>
        <h3>Hypothetical allocation · {format(reward, Number(d))}</h3>
        <progress max="10000" value={shareBps} />
        <p>
          Share {shareBps / 100}% · Reserve {format(reserve, Number(d))}
        </p>
        <p>
          Unlocked {format(vested, Number(d))} · Locked{" "}
          {format(reward - vested, Number(d))}
        </p>
        {inputs.price && Number(inputs.price) > 0 && (
          <p>
            Hypothetical value USD{" "}
            {(
              (Number(reward) / 10 ** Number(d)) *
              Number(inputs.price)
            ).toFixed(2)}
          </p>
        )}
      </>
    );
  } catch {
    result = (
      <p>
        Enter whole units and a supply divisible by ten. Participation cannot
        exceed the window.
      </p>
    );
  }
  return (
    <section>
      <h3>
        <PiChartPie /> Reward calculator
      </h3>
      <p>
        Manual scenario. Other participants are assumed to remain at 1× for the
        entire window. Linear accrual with an optional cliff. Rounding
        remainders excluded.
      </p>
      <div className="gx-grid">
        {Object.entries(fields).map(([k, v]) => (
          <label key={k}>
            {v}
            <input
              type="number"
              min="0"
              onChange={(e) => set({ ...inputs, [k]: e.target.value })}
            />
          </label>
        ))}
      </div>
      {result}
    </section>
  );
}
