import { ventureText } from "#/asterforge/venture-text";
import { Link, useLocation, useNavigate } from "react-router";
import { PiShieldCheck } from "react-icons/pi";
import { inspect } from "./screening";
import { Modal } from "./common";

import { miningLabels } from "#/asterforge/demo/miningLabels";
import { useEffect, useRef, useState } from "react";
import { type Props, Coin, Pairs, Tabs, duration, pct } from "./mining";
import { preset, token, type Config, type Pool } from "./economy-schema";
import {
  issue,
  listing,
  findPool,
  fmt,
  units,
  reserve,
  active,
  liquid,
  price,
} from "./pools";
import { categories, money } from "./data";
import { deal, ensure, log, settle } from "./engine";
import { change, useSimulation } from "./store";
const steps = ["Identity", "Tokenomics", "Launch", "Review"];
const sections = [
  "Overview",
  "Create Token",
  "Active Launches",
  "Upcoming",
  "Graduated",
  "My Projects",
  "History",
  "Drafts",
];
function Distribution({ c }: { c: Config }) {
  const parts = [c.public, c.lp, 10, c.team, c.treasury],
    colors = ["#fbb457", "#64c4fb", "#c693ff", "#50e2af", "#a6a6b9"];
  let offset = 0;
  return (
    <div className="df-eco-split">
      <svg viewBox="0 0 42 42" aria-label="Token distribution">
        {parts.map((n, i) => {
          const start = offset;
          offset += n;
          return (
            <circle
              key={i}
              cx="21"
              cy="21"
              r="15.9155"
              fill="none"
              stroke={colors[i]}
              strokeWidth="6"
              strokeDasharray={Math.max(0, Math.min(100, n)) + " 100"}
              strokeDashoffset={-start}
            />
          );
        })}
      </svg>
      <Pairs
        rows={[
          "Public",
          "Liquidity",
          "Staking · locked",
          "Team",
          "Treasury",
        ].map((k, i) => [k, parts[i] + "%"])}
      />
    </div>
  );
}
function Wizard({
  s,
  a,
  exit,
  draft,
  stored,
  initial,
  review,
}: Props & {
  exit: () => void;
  draft?: Config;
  stored: boolean;
  initial?: { name: string; description: string };
  review: boolean;
}) {
  const [step, go] = useState(review ? 3 : stored ? 0 : -1),
    [c, set] = useState(
      () =>
        draft ?? {
          ...preset("", initial?.name || ""),
          description: initial?.description || "",
        },
    ),
    [mode, select] = useState("Manual"),
    [error, fail] = useState("");
  const write = (key: keyof Config, v: string | number) =>
    set((old) => ({ ...old, [key]: v }));
  function field(key: keyof Config, title: string, options?: string[]) {
    const number = typeof c[key] === "number";
    return (
      <label key={key}>
        {title}
        {options ? (
          <select value={c[key]} onChange={(ev) => write(key, ev.target.value)}>
            {options.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        ) : (
          <input
            type={number ? "number" : "text"}
            min={0}
            step={key === "price" ? 0.000001 : 1}
            value={c[key]}
            onChange={(ev) =>
              write(
                key,
                number
                  ? Number(ev.target.value)
                  : key === "symbol"
                    ? ev.target.value.toUpperCase()
                    : ev.target.value,
              )
            }
          />
        )}
      </label>
    );
  }
  async function upload(f?: File) {
    if (!f) return;
    if (
      f.size > 2e6 ||
      !["image/png", "image/jpeg", "image/webp"].includes(f.type)
    ) {
      fail("Use a PNG, JPEG or WebP under 2 MB");
      return;
    }
    try {
      const img = await createImageBitmap(f, {
          resizeWidth: 96,
          resizeHeight: 96,
        }),
        canvas = document.createElement("canvas");
      canvas.width = 96;
      canvas.height = 96;
      canvas.getContext("2d")!.drawImage(img, 0, 0);
      img.close();
      write("logo", canvas.toDataURL("image/webp", 0.82));
      fail("");
    } catch {
      fail("Invalid logo");
    }
  }
  async function save(asDraft: boolean) {
    const checked = token.safeParse(c);
    if (!checked.success) {
      fail(
        checked.error.issues
          .map((i) => i.path.join(".") + " " + i.message)
          .join(" · "),
      );
      return;
    }
    const ok = await change((xDraft) => {
      const x = xDraft;
      const e = x.economy;
      if (stored && draft) {
        const index = e.drafts.findIndex((d) => d.symbol === draft.symbol);
        ensure(index >= 0, "Draft changed");
        e.drafts.splice(index, 1);
      }
      if (asDraft) {
        ensure(
          e.drafts.length < 20 && !e.drafts.some((d) => d.symbol === c.symbol),
          "Duplicate draft or draft limit",
        );
        e.drafts.push(checked.data);
      } else
        issue(
          x,
          x.agents.find((t) => t.id === a.id)!,
          checked.data,
        );
    });
    if (ok) exit();
  }
  if (step === -1)
    return (
      <div className="af-quick">
        <p>{ventureText.chooseANameAndTickerYouCanReviewTheAllocat}</p>
        <label>
          {ventureText.tokenName}
          <input
            maxLength={32}
            placeholder={ventureText.projectName}
            value={c.name}
            onChange={(e) => write("name", e.target.value)}
          />
        </label>
        <label>
          {ventureText.ticker}
          <input
            maxLength={8}
            placeholder="TOKEN"
            value={c.symbol}
            onChange={(e) =>
              write(
                "symbol",
                e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""),
              )
            }
          />
        </label>
        {c.symbol && !/^[A-Z]/.test(c.symbol) && (
          <small>{ventureText.startYourTickerWithALetter}</small>
        )}
        <label>
          {ventureText.descriptionOptional}
          <input
            maxLength={160}
            value={c.description}
            onChange={(e) => write("description", e.target.value)}
          />
        </label>
        <small>
          {ventureText.testnet2}
          {fmt(c.supply)}
          {ventureText.textTokens10Helios} {money(c.liquidity * 100)}
          {ventureText.textVirtualLiquidity}
        </small>
        <div className="df-eco-flex">
          <button onClick={() => go(0)}>{ventureText.customize}</button>
          <button
            className="df-eco-cta"
            disabled={!c.name.trim() || !/^[A-Z][A-Z0-9]{0,7}$/.test(c.symbol)}
            onClick={() => go(3)}
          >
            {ventureText.reviewToken}
          </button>
        </div>
      </div>
    );
  return (
    <div className="df-eco-wizard">
      <section className="df-panel df-eco-box">
        <Tabs
          values={steps}
          value={steps[step]}
          set={(v) => go(steps.indexOf(v))}
        />
        <h3>
          0{step + 1}
          {miningLabels.label04}
          {steps[step]}
        </h3>
        {step === 0 && (
          <>
            <Tabs
              values={["Manual", "Assisted"]}
              value={mode}
              set={(v) => {
                select(v);
                if (v === "Assisted")
                  set({
                    ...c,
                    liquidity: Math.max(
                      10,
                      Math.floor(Math.min(a.limit, a.cash) / 500),
                    ),
                    wallet: 5,
                    transaction: 2,
                    lock: 900,
                    vesting: 86400,
                    description: "Community-led " + c.category + " on Solana.",
                  });
              }}
            />
            <small>
              {miningLabels.solana}{" "}
              {mode === "Manual"
                ? miningLabels.configureYourSimulatedToken
                : miningLabels.localTemplateBasedOnYourBudgetAllFields}
            </small>
            <div className="df-eco-fields">
              {field(miningLabels.name, miningLabels.tokenName)}
              {field(miningLabels.symbol, miningLabels.tokenSymbol)}
              {field(miningLabels.description, miningLabels.descriptionAlt)}
              {field(
                miningLabels.category,
                miningLabels.categoryAlt,
                categories,
              )}
              {field(miningLabels.website, miningLabels.websiteHttps)}
              {field(miningLabels.twitter, miningLabels.twitterXHttpsXCom)}
            </div>
            <label>
              {miningLabels.tokenLogo}
              <input
                type="file"
                accept="image/png,image/webp,image/jpeg"
                onChange={(ev) => void upload(ev.target.files?.[0])}
              />
            </label>
            <button onClick={() => write("logo", "")}>
              {miningLabels.useTickerEmblem}
            </button>
          </>
        )}
        {step === 1 && (
          <>
            <p>{miningLabels.allocate90FreelyHELIOSReceivesTheOther1}</p>
            <div className="df-eco-fields">
              {field(
                miningLabels.supply,
                miningLabels.totalSupplyMultiplesOf100,
              )}
              {field(miningLabels.price, miningLabels.initialPriceUSDC)}
              {field(miningLabels.liquidity, miningLabels.initialLiquidityUSDC)}
              {field(miningLabels.public, miningLabels.publicAlt)}
              {field(miningLabels.lp, miningLabels.liquidityAlt)}
              {field(miningLabels.team, miningLabels.teamAlt)}
              {field(miningLabels.treasury, miningLabels.treasuryAlt)}
              <label>
                {miningLabels.miningRewardsAlt}
                <input disabled value="10% · Locked" />
              </label>
            </div>
            <details>
              <summary>{miningLabels.advancedFeesAndVesting}</summary>
              <div className="df-eco-fields">
                {field(miningLabels.vesting, miningLabels.teamVestingSeconds)}
                {field(miningLabels.creator, miningLabels.creatorFee)}
                {field(miningLabels.buy, miningLabels.buyFee)}
                {field(miningLabels.sell, miningLabels.sellFee)}
              </div>
            </details>
          </>
        )}
        {step === 2 && (
          <>
            <div className="df-eco-flex">
              {[
                miningLabels.conservative,
                miningLabels.balanced,
                miningLabels.growth,
                miningLabels.custom,
              ].map((v, i) => (
                <button
                  key={v}
                  onClick={() =>
                    i === 3
                      ? go(2)
                      : set({
                          ...c,
                          type: (
                            [
                              "Fixed Price",
                              "Bonding Curve",
                              "Fair Launch",
                            ] as const
                          )[i],
                          duration: [3600, 900, 300][i],
                          wallet: [2, 10, 20][i],
                          transaction: [1, 3, 5][i],
                          lock: [3600, 600, 300][i],
                        })
                  }
                >
                  {v}
                </button>
              ))}
            </div>
            <div className="df-eco-fields">
              {field(miningLabels.type, miningLabels.launchType, [
                miningLabels.fairLaunch,
                miningLabels.bondingCurve,
                miningLabels.fixedPrice,
                miningLabels.presale,
              ])}
              {field(
                miningLabels.delay,
                miningLabels.scheduleInSeconds0Instant,
              )}
              {field(miningLabels.duration, miningLabels.miningDurationSeconds)}
              {field(miningLabels.frequency, miningLabels.releaseEverySeconds)}
            </div>
            <details>
              <summary>{miningLabels.advancedLimitsAndLocks}</summary>
              <div className="df-eco-fields">
                {field(miningLabels.target, miningLabels.graduation)}
                {field(miningLabels.wallet, miningLabels.maxWallet)}
                {field(miningLabels.transaction, miningLabels.maxTransaction)}
                {field(miningLabels.lock, miningLabels.liquidityLockSeconds)}
                {field(miningLabels.cliff, miningLabels.claimCliffSeconds)}
              </div>
            </details>
          </>
        )}
        {step === 3 && (
          <>
            <p>{c.description}</p>
            <Pairs
              rows={[
                ["Launch", c.type],
                ["Starts", c.delay ? duration(c.delay) : "Instant"],
                ["Reward period", duration(c.duration)],
                ["Rewards every", c.frequency + "s"],
                ["Claim cliff", duration(c.cliff)],
                ["Liquidity lock", duration(c.lock)],
                ["Team vesting", duration(c.vesting)],
                [
                  "Creator / buy / sell",
                  [c.creator, c.buy, c.sell].join(" / ") + "%",
                ],
                [
                  "Wallet / transaction",
                  c.wallet + "% / " + c.transaction + "%",
                ],
                ["Graduation", c.target + "%"],
              ]}
            />
            <small>
              {miningLabels.virtualLaunchOnlyScheduledLaunchesRequi}
            </small>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="df-eco-flex">
          <button onClick={exit}>{miningLabels.cancel}</button>
          {step === 3 && !stored && !review && (
            <button onClick={() => go(-1)}>
              {ventureText.editNameOrTicker}
            </button>
          )}
          <button onClick={() => save(true)}>{miningLabels.saveDraft}</button>
          {step > 0 && (
            <button onClick={() => go(step - 1)}>{miningLabels.back}</button>
          )}
          {step < 3 ? (
            <button className="df-eco-cta" onClick={() => go(step + 1)}>
              {miningLabels.continue}
            </button>
          ) : (
            <button className="df-eco-cta" onClick={() => save(false)}>
              {c.delay ? miningLabels.scheduleLaunch : miningLabels.launchToken}
            </button>
          )}
        </div>
      </section>
      <section className="df-panel df-eco-box">
        <small>{miningLabels.lIVEPREVIEWSOLANA}</small>
        <div className="df-eco-flex">
          <Coin c={c} />
          <h3>{c.name}</h3>
          <b>${c.symbol}</b>
        </div>
        <Distribution c={c} />
        <Pairs
          rows={[
            ["Allocated", c.public + c.lp + c.team + c.treasury + 10 + "%"],
            ["Supply", fmt(c.supply)],
            ["Price", "$" + c.price],
            ["Liquidity", money(c.liquidity * 100)],
            ["To HELIOS", fmt(c.supply / 10)],
          ]}
        />
        {c.public + c.lp + c.team + c.treasury !== 90 && (
          <p role="alert">{miningLabels.totalMustEqual100}</p>
        )}
        {c.liquidity * 100 > Math.min(a.limit, a.cash) && (
          <p role="alert">{miningLabels.exceedsAvailableLaunchBudget}</p>
        )}
      </section>
    </div>
  );
}
export function Launches({ s, a }: Props) {
  const loc = useLocation(),
    navigate = useNavigate();
  const plan = token.safeParse(loc.state?.plan);
  const initial =
    typeof loc.state?.brief?.name === "string" &&
    typeof loc.state.brief.description === "string"
      ? loc.state.brief
      : undefined;
  const [tab, set] = useState(sections[0]),
    [draft, edit] = useState<Config>(),
    [open, show] = useState(
      !!initial ||
        plan.success ||
        new URLSearchParams(loc.search).has("create"),
    ),
    e = s.economy;
  const received = useRef(false);
  const { now } = useSimulation();
  useEffect(() => {
    if (!initial || !now || received.current) return;
    received.current = true;
    void change((state) => {
      log(
        state,
        null,
        "Brief received",
        "PROMETHEUS to GENESIS · Token design",
      );
      Object.assign(state.events[0], { agent: "PROMETHEUS", role: "Builder" });
    });
  }, [initial, now]);
  function select(v: string) {
    if (v === sections[1]) {
      edit(undefined);
      show(true);
    } else set(v);
  }
  function close() {
    show(false);
    edit(undefined);
    if (
      initial ||
      plan.success ||
      new URLSearchParams(loc.search).has("create")
    )
      navigate("/app/launchpad?view=testnet", { replace: true, state: null });
  }
  const requested = new URLSearchParams(loc.search).get("pool");
  const pools = e.pools.filter((p) => {
    if (requested && tab === sections[0]) return String(p.id) === requested;
    const x = listing(s, p);
    return [
      !p.cancelled && (active(p) || liquid(x) || !p.opened),
      false,
      liquid(x),
      !p.cancelled && !p.opened,
      p.graduated,
      p.manual && x.owner === a.id,
      true,
      false,
    ][sections.indexOf(tab)];
  });
  function action(p: Pool, n: number) {
    void change((xDraft) => {
      const x = xDraft;
      const current = findPool(x, p.id),
        item = listing(x, current),
        owner = x.agents.find((t) => t.id === item.owner)!;
      if (n) deal(x, owner, item, n, true);
      else {
        ensure(
          !current.opened || x.time >= current.opened + current.c.lock,
          "Liquidity still locked",
        );
        settle(x, owner, item);
      }
    });
  }
  return (
    <div className="df-eco-economy" data-role="Launchpad">
      <div className="df-eco-banner df-panel">
        <div>
          <h3>{miningLabels.label10OfEveryLaunchGoesToMiners}</h3>
          <p>{miningLabels.gENESISReservesTheTokensHELIOSDistribut}</p>
        </div>
        <button
          aria-pressed={e.auto}
          onClick={() =>
            change((xDraft) => {
              const x = xDraft;
              x.economy.auto = !x.economy.auto;
              log(x, a, "Autonomous launches", x.economy.auto ? "On" : "Off");
            })
          }
        >
          {miningLabels.autonomous}
          {e.auto ? miningLabels.on : miningLabels.off}
        </button>
      </div>
      <Tabs values={sections} value={tab} set={select} />
      {requested && (
        <button onClick={() => navigate("/app/launchpad?view=testnet")}>
          {ventureText.showAllLaunches}
        </button>
      )}
      {open && (
        <Modal
          title={draft ? ventureText.editDraft : ventureText.createToken}
          close={close}
        >
          <Wizard
            s={s}
            a={a}
            stored={!!draft}
            initial={initial}
            review={plan.success}
            draft={draft ?? plan.data}
            exit={close}
          />
        </Modal>
      )}
      {tab === "Drafts" ? (
        <section className="df-panel df-eco-box">
          {!e.drafts.length && miningLabels.noSavedDrafts}
          {e.drafts.map((c) => (
            <button
              key={c.symbol}
              onClick={() => {
                edit(c);
                show(true);
              }}
            >
              {miningLabels.edit}
              {c.name} · {c.symbol}
            </button>
          ))}
        </section>
      ) : (
        <div className="df-eco-projects">
          {!pools.length && <p>{miningLabels.noProjectsInThisView}</p>}
          {pools.map((p) => {
            const x = listing(s, p),
              c = p.c,
              status = p.cancelled
                ? x.stage === "Failed"
                  ? miningLabels.failed
                  : miningLabels.cancelled
                : !p.opened
                  ? miningLabels.scheduled
                  : x.stage === "Curve"
                    ? x.round
                      ? miningLabels.active
                      : miningLabels.launching
                    : x.stage === "Settled"
                      ? miningLabels.completed
                      : x.stage;
            return (
              <section key={p.id} className="df-panel df-eco-box">
                <div className="df-eco-flex">
                  <Coin c={c} />
                  <div>
                    <h3>{x.name}</h3>
                    <small>
                      {x.symbol} · {x.category}
                    </small>
                  </div>
                  <strong>{status}</strong>
                </div>
                {liquid(x) && (
                  <Link
                    data-verdict={inspect(s, p).verdict}
                    to="/app/security?view=testnet"
                  >
                    <PiShieldCheck />
                    <strong>
                      {s.desk.enabled
                        ? !s.desk.reports.some((r) => r.id === p.id)
                          ? miningLabels.sentinelWaiting
                          : miningLabels.sentinelPrefix +
                            inspect(s, p).verdict +
                            " · " +
                            inspect(s, p).score +
                            "/100"
                        : miningLabels.sentinelOff}
                    </strong>
                  </Link>
                )}
                <Pairs
                  rows={[
                    [
                      "Market cap",
                      money(Math.round(price(x, c) * 100 * c.supply)),
                    ],
                    ["Liquidity", money(x.locked)],
                    ["Volume", money(x.volume)],
                    [
                      "Holders",
                      p.bids.filter((v, i) => v || p.claimed[i] > p.sold[i])
                        .length + Number(!!x.held),
                    ],
                  ]}
                />
                <small>
                  {c.type} · {pct(x.sold, 10000)}
                  {miningLabels.sold}
                </small>
                <progress max={10000} value={x.sold} />
                <small>
                  {miningLabels.mining}
                  {pct(p.issued, reserve(p))} ·{" "}
                  {p.cancelled
                    ? miningLabels.inactive
                    : p.opened
                      ? duration(c.duration - p.elapsed)
                      : miningLabels.startsIn +
                        duration(Math.max(0, p.at - s.time))}
                </small>
                <progress
                  className="df-eco-purple"
                  max={reserve(p)}
                  value={p.issued}
                />
                <details>
                  <summary>{miningLabels.projectDetails}</summary>
                  <p>{c.description}</p>
                  <Distribution c={c} />
                  <Pairs
                    rows={[
                      ["Staking reserve", units(reserve(p))],
                      [
                        "Team unlock",
                        duration(
                          Math.max(0, (p.opened || p.at) + c.vesting - s.time),
                        ),
                      ],
                      ["Price", "$" + price(x, c).toFixed(6)],
                      ["Your lots", x.held],
                      ["Tokens per lot", fmt((c.public * c.supply) / 1e6)],
                    ]}
                  />
                  {c.website} {c.twitter}
                </details>
                {x.owner === a.id &&
                  !p.cancelled &&
                  (!p.opened || liquid(x)) && (
                    <div className="df-eco-flex">
                      {p.opened > 0 && (
                        <>
                          <button onClick={() => action(p, 1)}>
                            {miningLabels.buyLot}
                          </button>
                          <button
                            disabled={!x.held}
                            onClick={() => action(p, -1)}
                          >
                            {miningLabels.sellLot}
                          </button>
                        </>
                      )}
                      <button
                        disabled={!!p.opened && s.time < p.opened + c.lock}
                        onClick={() => action(p, 0)}
                      >
                        {p.opened
                          ? miningLabels.settle
                          : miningLabels.cancelLaunch}
                      </button>
                    </div>
                  )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
