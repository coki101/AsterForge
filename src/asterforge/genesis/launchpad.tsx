import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { api, useSession } from "../core-client";
import "./styles.css";
import { preset, token } from "../demo/economy-schema";
const root = "/app/launchpad",
  initial = {
    name: "",
    symbol: "",
    description: "",
    website: "",
    image: "",
    community: "",
    uri: "",
    supply: "1000000000",
    decimals: 6,
    team: 5,
    migration: 20,
    rewardDays: 30,
    rewardCliff: 0,
    periods: 10,
    cliff: 90,
    target: 100,
    fee: 100,
  };
const steps = [
  "Identity",
  "Token",
  "Tokenomics",
  "Curve",
  "Security",
  "Review",
];
const request = (path: string, data?: any) =>
  api<any>("launchpad/" + path, data ? "POST" : "GET", data);
const pretty = (x: any) => <pre>{JSON.stringify(x, null, 2)}</pre>;
function amount(v: string, d: number) {
  const s = v.padStart(d + 1, "0");
  return (
    BigInt(s.slice(0, -d)).toLocaleString("en-US") +
    ("." + s.slice(-d)).replace(/0+$/, "").replace(/\.$/, "")
  );
}
function Economics({ p, r }: { p: any; r: any }) {
  if (!r) return null;
  const prices = r.model?.prices.map(Number),
    last = prices?.[20],
    m = r.model;
  return (
    <section>
      <h3>Fixed supply · {amount(r.total, p.decimals)}</h3>
      <div className="gx-row">
        <div
          className="gx-pie"
          style={{
            background:
              "conic-gradient(#a58aff 0 " +
              (90 - p.team - p.migration) +
              "%, #65cdff 0 " +
              (90 - p.team) +
              "%,#ffb958 0 90%,#53e4ba 0)",
          }}
        />
        <div>
          {Object.entries(r.allocations).map(([k, v], i) => (
            <p
              key={k}
              style={{ color: ["#a58aff", "#65cdff", "#ffb958", "#53e4ba"][i] }}
            >
              {k.toUpperCase()} ·{" "}
              {[90 - p.team - p.migration, p.migration, p.team, 10][i]}% ·{" "}
              {amount(String(v), p.decimals)}
            </p>
          ))}
        </div>
      </div>
      {m && (
        <>
          <h3>DBC → DAMM v2 · {p.target} SOL</h3>
          <svg
            viewBox="0 0 440 118"
            role="img"
            aria-label="SOL price by quote reserve"
          >
            <path stroke="#514d70" d="M5 5V110H435" fill="none" />
            <polyline
              fill="none"
              stroke="#ad98ff"
              strokeWidth="3"
              points={prices
                .map(
                  (n: number, i: number) =>
                    5 + i * 21.5 + "," + (110 - (103 * n) / last),
                )
                .join(" ")}
            />
          </svg>
          <p>
            Start {(prices[0] / 1e21).toPrecision(5)} →{" "}
            {(last / 1e21).toPrecision(5)} SOL per token · Initial FDV{" "}
            {((prices[0] * Number(p.supply)) / 1e21).toPrecision(5)} SOL
          </p>
          <p>
            SDK curve {amount(m.soldRaw, p.decimals)} · Migration{" "}
            {amount(m.migrationRaw, p.decimals)} · Before fees{" "}
            {amount(m.residualBeforeFeesRaw, p.decimals)}
          </p>
          {!m.matched && (
            <p>
              Protocol rounding differs from the target allocation. Official
              launch blocked.
            </p>
          )}
        </>
      )}
      {r.warning && <p>{r.warning}</p>}
      <strong>HELIOS · 10% planned · See pool record for receipts</strong>
      <details>
        <summary>Team vesting after migration</summary>
        {r.vesting.length
          ? r.vesting.map((v: any) => (
              <p key={v.daysAfterMigration}>
                Day {v.daysAfterMigration} · {amount(v.raw, p.decimals)}
              </p>
            ))
          : "No team allocation"}
      </details>
    </section>
  );
}
export default function Launchpad() {
  const { pathname, search } = useLocation(),
    user = useSession();
  return (
    <Workspace
      key={
        pathname +
        new URLSearchParams(
          [...new URLSearchParams(search)].filter(([k]) => k !== "view"),
        ).toString() +
        user?.id
      }
    />
  );
}
function Workspace() {
  const user = useSession(),
    loc = useLocation(),
    nav = useNavigate(),
    query = new URLSearchParams(loc.search);
  const page = loc.pathname.split("/")[3] || "",
    publicPath = /^\/(launch|token)\//.test(loc.pathname);
  const edit = ["create", "advanced"].includes(page),
    mine = ["drafts", "creator", "my"].includes(page),
    single = publicPath || page.length === 36;
  const [p, set] = useState<any>(() => {
      const brief = loc.state?.brief;
      return edit &&
        typeof brief?.name === "string" &&
        typeof brief.description === "string"
        ? {
            ...initial,
            name: brief.name.slice(0, 32),
            description: brief.description.slice(0, 160),
          }
        : initial;
    }),
    [r, result] = useState<any>(),
    [row, load] = useState<any>(),
    [list, show] = useState<any[]>([]),
    [logos, images] = useState<any[]>([]),
    [sources, source] = useState<any[]>([]),
    [notice, msg] = useState(""),
    [busy, wait] = useState(false),
    [step, go] = useState(0),
    [out, output] = useState<any>(),
    [text, write] = useState(""),
    [thread, open] = useState(""),
    [refresh, reload] = useState(0),
    [history, historySet] = useState<any[]>([]);
  const run = async (fn: () => Promise<any>) => {
    msg("");
    wait(true);
    try {
      await fn();
    } catch (cause) {
      const e = cause instanceof Error ? cause : new Error(String(cause));
      msg(e.message);
    } finally {
      wait(false);
    }
  };
  function assign(x: any) {
    load(x);
    set(x.draft);
  }
  function patch(x: any) {
    if (row?.chain) {
      msg("Linked project locked. Duplicate it to make changes.");
      return;
    }
    set({ ...p, ...x });
    result(null);
    output(null);
  }
  useEffect(() => {
    void run(async () => {
      if (edit) {
        if (user) {
          const all = await request("sources");
          source(all);
          images(await request("assets"));
          const project = all.find((x: any) => x.id === query.get("project"));
          if (project)
            patch({
              project: project.id,
              name: project.title.slice(0, 32),
              description: project.description || "",
            });
        }
        if (query.get("id"))
          assign(
            await request("drafts/" + encodeURIComponent(query.get("id")!)),
          );
      } else if (mine && !user) {
        return;
      } else if (single) {
        const x = await request(
          loc.pathname.startsWith("/token/")
            ? "token/" + loc.pathname.split("/")[2]
            : "launches/" + (page || loc.pathname.split("/")[2]),
        );
        load(x);
        set(x.plan);
        result(x.review);
      } else
        show(
          await request(
            mine
              ? "drafts"
              : page === "admin"
                ? "admin"
                : "discover/" + page + loc.search,
          ),
        );
    });
  }, [refresh]);
  useEffect(() => {
    if (!edit) return;
    let active = true;
    const timer = setTimeout(
      () =>
        request("tokenomics/calculate", p)
          .then((x) => {
            if (active) result(x);
          })
          .catch((e) => {
            if (active) result({ error: e.message });
          }),
      420,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [p]);
  const act = (label: string, fn: () => Promise<any>, disabled = false) => (
    <button disabled={busy || disabled} onClick={() => void run(fn)}>
      {label}
    </button>
  );
  const field = (k: string, label: string, type = "text") => (
    <label key={k}>
      {label}
      <input
        type={type}
        value={p[k] ?? ""}
        onChange={(e) =>
          patch({
            [k]:
              type === "number"
                ? Number(e.target.value)
                : k === "symbol"
                  ? e.target.value.toUpperCase()
                  : e.target.value,
          })
        }
      />
    </label>
  );
  async function save() {
    if (query.get("id") && !row) throw Error("Draft unavailable");
    const saved = await request("drafts" + (row ? "/" + row.id : ""), {
      revision: row?.revision,
      plan: p,
    });
    assign(saved);
    msg("Saved · revision " + saved.revision);
    return saved;
  }
  const social =
    (kind: string, remove = false) =>
    async () => {
      await request("community/" + row.id, { kind, note: text, remove });
      write("");
      reload(refresh + 1);
    };
  const tab = (label: string, path: string) => (
    <Link to={root + path}>{label}</Link>
  );
  const valid = r && !r.error;
  const plan = token.safeParse({
    ...preset(p.symbol, p.name),
    description: (p.description || "").slice(0, 160),
    supply: Number(p.supply),
    team: p.team,
    lp: p.migration,
    treasury: 0,
    public: 90 - p.team - p.migration,
    vesting: p.cliff * 86400,
    duration: Math.max(10, p.rewardDays * 86400),
    cliff: p.rewardCliff * 86400,
    buy: p.fee / 100,
    sell: p.fee / 100,
  });

  return (
    <div className="gx">
      <section className="df-panel">
        <small>GENESIS / AI LAUNCHPAD</small>
        <h2>Launch your project on Solana</h2>
        <p>
          Plan distribution, inspect the curve and publish your project.
          Financial execution is disabled.
        </p>
        <div className="gx-row">
          {tab("Create Token", "?view=testnet&create=1")}
          {user && tab("Launch Project", "/create?forge=1")}
          {tab("Advanced", "/advanced")}
          {tab("Explore Launches", "?view=tools")}
          {user && tab("My Launches", "/creator")}
          {user && tab("Drafts", "/drafts")}
          {tab("Analytics", "/analytics")}
          {user?.roles.some((x) =>
            ["Moderator", "Administrator"].includes(x),
          ) && tab("Moderation", "/admin")}
        </div>
      </section>
      {!edit && !single && (
        <details>
          <summary>External Meteora pool · Read only</summary>
          <PoolReader act={act} />
        </details>
      )}
      {!user && (
        <p>
          Use Advanced to design a Testnet launch. Phantom is required for
          private cloud drafts and public publishing.
        </p>
      )}
      <div role="status">{busy ? "Connecting…" : notice}</div>
      {edit ? (
        <>
          <div className="gx-row">
            {steps.map((s, i) => (
              <button key={s} aria-pressed={i === step} onClick={() => go(i)}>
                {i + 1} · {s}
              </button>
            ))}
          </div>
          <div className="gx-grid">
            <section>
              <h3>
                {steps[step]} · {row ? "Revision " + row.revision : "New draft"}
              </h3>
              {step === 0 && (
                <>
                  <label>
                    Import from The Forge or Studio
                    <select
                      value={p.project || ""}
                      onChange={(e) => {
                        const x = sources.find((y) => y.id === e.target.value);
                        patch({
                          project: x?.id,
                          name: x?.title.slice(0, 32) || "",
                          description: x?.description || "",
                        });
                      }}
                    >
                      <option value="">Independent launch</option>
                      {sources.map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.title} {x.studio ? "· Studio v" + x.studio : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                  {field("name", "Project name · 32 bytes")}
                  {field("symbol", "Ticker · A–Z / 0–9")}
                  <label>
                    Description
                    <textarea
                      value={p.description}
                      onChange={(e) => patch({ description: e.target.value })}
                    />
                  </label>
                  {field("image", "Logo URL · HTTPS")}
                  {user && (
                    <label>
                      Public image from Files · up to 1 MiB
                      <select
                        value=""
                        onChange={(e) => {
                          if (e.target.value)
                            patch({
                              image:
                                location.origin +
                                "/api/v1/launchpad/assets/" +
                                e.target.value,
                            });
                        }}
                      >
                        <option value="">Select an existing logo</option>
                        {logos.map((x) => (
                          <option key={x.id} value={x.id}>
                            {x.name}
                          </option>
                        ))}
                      </select>
                      <Link to="/app/settings?view=core">
                        Upload files in Settings
                      </Link>
                    </label>
                  )}
                  {field("sector", "Project sector · public")}
                  {field("website", "Website")}
                  {field("community", "Community URL")}
                  {field(
                    "uri",
                    "Metadata URI · verify immutability separately",
                  )}
                  {act(
                    "Ask GENESIS for a proposal",
                    async () => {
                      const t = await api<any>("conversations", "POST", {
                        title: "GENESIS · " + p.name,
                      });
                      open(t.id);
                      await api(
                        "runs",
                        "POST",
                        {
                          conversation: t.id,
                          prompt:
                            "Suggest a name, ticker, description and risks. Keep HELIOS at 10%. No return claims. " +
                            JSON.stringify(p).slice(0, 2900),
                          steps: [{ agent: "genesis", action: "chat" }],
                        },
                        crypto.randomUUID(),
                      );
                      msg("Queued. Review the response before editing.");
                    },
                    !user,
                  )}
                  {thread &&
                    act("Read agent reply", async () => {
                      const answers = await api<any[]>(
                        "messages?conversation=" + thread,
                      );
                      output(
                        answers.find((x) => x.role === "assistant")?.content ||
                          "No reply yet. Check agent history.",
                      );
                    })}
                </>
              )}
              {step === 1 && (
                <>
                  <p>
                    Devnet · SPL · Fixed supply · SOL quote · Immutable metadata
                  </p>
                  {field("supply", "Whole tokens")}
                  {field("decimals", "Decimals · 6–9", "number")}
                  <p>Creator · {user?.wallet || "Sign in"}</p>
                </>
              )}
              {step === 2 && (
                <>
                  {field("migration", "Migration %", "number")}
                  {field("team", "Team %", "number")}
                  {field("cliff", "Cliff in days", "number")}
                  {field(
                    "rewardDays",
                    "HELIOS · Final unlock day (0 for immediate)",
                    "number",
                  )}
                  {field(
                    "rewardCliff",
                    "HELIOS · First unlock day (0 for linear)",
                    "number",
                  )}
                  <p>
                    Days from the reserve receipt. Equal positive days release
                    everything at the cliff. Otherwise the linear share
                    accumulates during the wait.
                  </p>
                  {field("periods", "30-day vesting periods", "number")}
                  <p>
                    HELIOS is fixed at 1,000 bps. The rest goes to the curve.
                  </p>
                </>
              )}
              {step === 3 && (
                <>
                  <div className="gx-row">
                    {["Standard", "Progressive", "Community"].map((s, i) => (
                      <button
                        key={s}
                        onClick={() =>
                          patch({
                            target: [100, 200, 50][i],
                            migration: [20, 15, 25][i],
                            team: [5, 5, 0][i],
                          })
                        }
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                  {field("target", "Custom threshold · SOL", "number")}
                  {field(
                    "fee",
                    "Trading fee · bps, collected in SOL",
                    "number",
                  )}
                  <p>
                    Planned permanent LP lock 100% · DAMM v2 25 bps. No platform
                    fees activated.
                  </p>
                  {act("Estimate fee split", async () => {
                    const gross = prompt("Gross fees in raw units"),
                      mandatory = prompt("Mandatory fees in the same units");
                    output(
                      await request("fees/estimate", { gross, mandatory }),
                    );
                  })}
                </>
              )}
              {step === 4 && (
                <>
                  <p>
                    Official status blocked until receiver, authority
                    revocation, actual migration and vault receipt are verified.
                  </p>
                  {p.project && (
                    <Link to="/app/security/verification">
                      Review development evidence
                    </Link>
                  )}
                  {valid && pretty(r.blockers)}
                  {row?.proof && (
                    <details>
                      <summary>Last SENTINEL project review</summary>
                      {pretty(row.proof)}
                    </details>
                  )}
                  {row &&
                    act("Check saved plan", async () =>
                      output(
                        await request("drafts/" + row.id + "/validate", {}),
                      ),
                    )}
                </>
              )}
              {step === 5 && (
                <>
                  <h3>
                    {p.name} · {p.symbol}
                  </h3>
                  <p>{p.description}</p>
                  <p>
                    Testnet carries over the name, ticker, first 160 description
                    characters, supply, allocation, cliff, reward period and
                    whole-percent fees. Review local pricing, limits and timing
                    separately. No funds move.
                  </p>
                  {valid && plan.success ? (
                    <Link
                      className="df-primary"
                      to="/app/launchpad?view=testnet"
                      state={{ plan: plan.data }}
                    >
                      Review in Testnet →
                    </Link>
                  ) : (
                    <p>
                      Testnet requires a name, 1–8 character ticker starting
                      with a letter, 10,000–1B tokens in multiples of 100,
                      whole-percent fees and schedules up to 365 days.
                    </p>
                  )}
                  <p>
                    Publishing shares all launch fields and your wallet. It does
                    not issue a token.
                  </p>
                  {act(
                    "Publish project page",
                    async () => {
                      if (
                        !confirm("Make launch details and your wallet public?")
                      )
                        return;
                      const x = row?.chain ? row : await save();
                      assign(
                        await request("drafts/" + x.id + "/publish", {
                          revision: x.revision,
                          confirm: true,
                        }),
                      );
                      msg("Project page published");
                    },
                    !user || !valid || !p.name || !p.symbol || !p.description,
                  )}
                  {row?.published_at && (
                    <>
                      <Link to={"/launch/" + row.id}>Public page</Link>
                      <a
                        target="_blank"
                        rel="noreferrer"
                        href={
                          "/api/v1/launchpad/launches/" + row.id + "/metadata"
                        }
                      >
                        Metadata JSON
                      </a>
                      {act("Unpublish", async () =>
                        assign(
                          await request("drafts/" + row.id + "/withdraw", {
                            revision: row.revision,
                          }),
                        ),
                      )}
                    </>
                  )}
                  {row && (
                    <Chain
                      row={row}
                      act={act}
                      output={output}
                      assign={assign}
                      dirty={JSON.stringify(p) !== JSON.stringify(row.draft)}
                    />
                  )}
                </>
              )}
              {r?.error && <p role="alert">{r.error}</p>}
              <div className="gx-row">
                {step > 0 && <button onClick={() => go(step - 1)}>Back</button>}
                {act("Save draft", save, !valid || !user || !!row?.chain)}
                {step < 5 && (
                  <button onClick={() => go(step + 1)}>Continue →</button>
                )}
              </div>
              {row &&
                act("Version history", async () =>
                  historySet(await request("drafts/" + row.id + "/history")),
                )}
              {history.map((x) => (
                <p key={x.created + x.kind}>
                  {x.kind} · {new Date(x.created).toLocaleString()}{" "}
                  {x.payload.plan && (
                    <button onClick={() => patch(x.payload.plan)}>
                      Load v{x.payload.revision}
                    </button>
                  )}
                </p>
              ))}
            </section>
            <div>{valid && <Economics p={p} r={r} />}</div>
          </div>
        </>
      ) : single ? (
        row && (
          <>
            <section>
              <h2>
                {p.name} · {p.symbol}
              </h2>
              <p>{p.description}</p>
              <p>Creator · {row.wallet}</p>
              {p.image && (
                <img src={p.image} alt="" referrerPolicy="no-referrer" />
              )}
              {p.website && (
                <a href={p.website} target="_blank" rel="noreferrer">
                  External website ↗
                </a>
              )}
              {p.community && (
                <a href={p.community} target="_blank" rel="noreferrer">
                  Community ↗
                </a>
              )}
              {row.assessment && (
                <details>
                  <summary>SENTINEL · Latest stored assessment</summary>
                  {pretty(row.assessment)}
                </details>
              )}
              {row.chain?.network === "mainnet-beta" &&
                act("Read NEXUS market", async () =>
                  output(
                    await api(
                      "trading/handoff?origin=genesis&mint=" +
                        row.chain.mint +
                        "&pool=" +
                        (row.chain.graduatedPool || row.chain.pool),
                    ),
                  ),
                )}
              {user &&
                row.chain?.network === "mainnet-beta" &&
                act("Jupiter · indicative SOL quote", async () => {
                  const amount = prompt("Amount in lamports");
                  if (amount)
                    output(
                      await api("trading/quotes", "POST", {
                        input: "So11111111111111111111111111111111111111112",
                        output: row.chain.mint,
                        amount,
                      }),
                    );
                })}
              {row.chain ? (
                pretty(row.chain)
              ) : (
                <p>Project listing · No verified issuance</p>
              )}
              {row.chain?.network === "mainnet-beta" && (
                <>
                  <Link to={"/report/solana/" + row.chain.mint}>SENTINEL</Link>
                  <Link to={"/app/trading?mint=" + row.chain.mint}>NEXUS</Link>
                </>
              )}
            </section>
            <Economics p={p} r={r} />
            <section>
              <h3>
                Community · {row.votes} votes · {row.followers} followers
              </h3>
              {user && (
                <>
                  {["vote", "follow", "waitlist"].map((k) => (
                    <span key={k}>
                      {act(k, social(k))}
                      {act("Undo " + k, social(k, true))}
                    </span>
                  ))}
                  <textarea
                    placeholder="Comment or private report"
                    value={text}
                    onChange={(e) => write(e.target.value)}
                  />
                  {act("Comment", social("comment"))}
                  {act("Report", social("report"))}
                </>
              )}
              {row.comments.map((x: any) => (
                <p key={x.created}>
                  {x.wallet.slice(0, 8)} · {x.body}
                </p>
              ))}
            </section>
          </>
        )
      ) : (
        <>
          <div className="gx-row">
            {tab("Featured", "/featured")}
            {tab("Upcoming", "/upcoming")}
            {tab("New", "/new")}
            {tab("Trending", "/trending")}
            {tab("Community picks", "/picks")}
            {tab("Graduated", "/graduated")}
          </div>
          <h3>
            {page || "Explore"} · {list.length} results
          </h3>
          {page === "analytics" && (
            <p>
              Current sample · {list.filter((x) => x.chain).length} verified
              pool links · {list.reduce((n, x) => n + x.followers, 0)} follows
            </p>
          )}
          {!mine && page !== "admin" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                nav(root + "?q=" + encodeURIComponent(text));
              }}
            >
              <input
                placeholder="Find name or ticker"
                value={text}
                onChange={(e) => write(e.target.value)}
              />
            </form>
          )}
          {!busy && !list.length && (
            <section>
              No matching projects yet. {tab("Start a project", "/create")}
            </section>
          )}
          <div className="gx-grid">
            {list.map((x, i) => {
              const a = x.draft || x.plan;
              return (
                <section key={x.id + i}>
                  {a?.image && (
                    <img
                      alt=""
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      src={a.image}
                    />
                  )}
                  <h3>
                    {a?.name || x.name || "Untitled"} {a?.symbol}
                  </h3>
                  <p>{a?.description || x.note}</p>
                  {page === "admin" ? (
                    ["hide", "restore", "feature", "unfeature"].map(
                      (action) => (
                        <span key={action}>
                          {act(action, async () => {
                            await request("admin/" + x.id, { action });
                            reload(refresh + 1);
                          })}
                        </span>
                      ),
                    )
                  ) : mine ? (
                    <>
                      <p>
                        {x.published_at ? "Published" : "Draft"} ·{" "}
                        {x.interested} interested
                      </p>
                      {tab("Manage", "/create?id=" + x.id)}
                      {act("Duplicate", async () => {
                        await request("drafts/" + x.id + "/duplicate", {});
                        reload(refresh + 1);
                      })}
                    </>
                  ) : (
                    <>
                      <p>
                        {x.wallet.slice(0, 8)} ·{" "}
                        {new Date(x.published_at).toLocaleDateString()} ·{" "}
                        {x.votes} votes · {x.followers} followers
                      </p>
                      <p>
                        {x.chain?.state || "Upcoming · Unverified"} · HELIOS{" "}
                        {x.chain?.reserve || "planned"}
                      </p>
                      <Link to={"/launch/" + x.id}>Open project →</Link>
                    </>
                  )}
                </section>
              );
            })}
          </div>
        </>
      )}
      {out && pretty(out)}
    </div>
  );
}
function PoolReader({ act }: any) {
  const [pool, input] = useState(""),
    [network, select] = useState("mainnet-beta"),
    [data, set] = useState<any>();
  return (
    <section>
      <label>
        Cluster
        <select
          value={network}
          onChange={(e) => {
            select(e.target.value);
            set(null);
          }}
        >
          <option>mainnet-beta</option>
          <option>devnet</option>
        </select>
      </label>
      <input
        placeholder="DBC pool address"
        value={pool}
        onChange={(e) => {
          input(e.target.value);
          set(null);
        }}
      />
      {act("Read pool, liquidity and fees", async () =>
        set(
          await request(
            "pools?network=" +
              network +
              "&pool=" +
              encodeURIComponent(pool.trim()),
          ),
        ),
      )}
      {data && (
        <>
          <progress max="10000" value={data.progressBps || 0} />
          {pretty(data)}
        </>
      )}
    </section>
  );
}
function Chain({ row, act, output, assign, dirty }: any) {
  const [b, set] = useState<any>({ network: "devnet" });
  const input = (key: string, label: string) => (
    <label>
      {label}
      <input
        value={b[key] || ""}
        onChange={(e) => set({ ...b, [key]: e.target.value.trim() })}
      />
    </label>
  );
  const call = (op: string, stage?: string) => async () => {
    const path = "drafts/" + row.id;
    const data = await request(path + "/" + op, {
      ...b,
      revision: row.revision,
      stage,
    });
    if (op !== "prepare") assign(await request(path));
    output(data);
  };
  return (
    <details>
      <summary>Devnet instructions and recovery</summary>
      <p>
        Only public keys and confirmed transaction signatures. Never enter
        private keys. Preparation requires the configured HELIOS authority. No
        signing or broadcast.
      </p>
      {dirty && <p>Save changes first.</p>}
      {!row.chain ? (
        <>
          <label>
            Network
            <select
              value={b.network}
              onChange={(e) => set({ network: e.target.value })}
            >
              <option>devnet</option>
              <option value="mainnet-beta">Mainnet · Verify only</option>
            </select>
          </label>
          {b.network === "devnet" && (
            <>
              {input("config", "New DBC config public key")}
              <label>
                <input
                  type="checkbox"
                  checked={!!b.acceptRounding}
                  onChange={(e) =>
                    set({ ...b, acceptRounding: e.target.checked })
                  }
                />
                I reviewed the SDK allocations and rounding.
              </label>
              {act(
                "Prepare unsigned config",
                call("prepare", "config"),
                dirty || !b.acceptRounding,
              )}
              {input("configSignature", "Finalized config signature")}
              {input("mint", "Fresh SPL mint public key")}
              {act(
                "Prepare unsigned pool",
                call("prepare", "pool"),
                dirty || !b.acceptRounding,
              )}
            </>
          )}
          {input("pool", "Existing DBC pool")}
          {input("signature", "Finalized creation signature")}
          {act(
            "Link verified pool and unpublish for review",
            call("reconcile"),
            dirty || !b.signature || !b.pool,
          )}
        </>
      ) : (
        <>
          {pretty(row.chain)}
          {act("Refresh pool and fees", call("reconcile"))}
          {input("signature", "Finalized leftover withdrawal signature")}
          {act(
            "Verify HELIOS deposit",
            call("verify"),
            !row.chain.graduatedPool || !b.signature,
          )}
        </>
      )}
    </details>
  );
}
