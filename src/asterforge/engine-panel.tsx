import { Link } from "react-router";
import { Studio } from "./studio";
import { useEffect, useState } from "react";
import { api, restore } from "./core-client";
import { identity } from "./public-config";
type Tool = {
  label: string;
  path: string;
  fields: string[];
  method?: "GET" | "DELETE";
  project?: boolean;
};
const tools: Record<string, Tool[]> = {
  prometheus: [
    {
      label: "Create project",
      path: "projects",
      fields: ["title", "description"],
    },
    {
      label: "Save venture brief",
      path: "forge/ideas",
      fields: ["problem", "audience", "solution"],
      project: true,
    },
    {
      label: "Research public discussions",
      path: "forge/discussions",
      fields: ["query"],
      project: true,
    },
    {
      label: "Find related repositories",
      path: "forge/research",
      fields: ["query"],
      project: true,
    },
    {
      label: "Build a plan with Sentinel",
      path: "forge/plan",
      fields: [],
      project: true,
    },
    {
      label: "Publish to community",
      path: "forge/publish",
      fields: ["summary"],
      project: true,
    },
    {
      label: "Remove publication and responses",
      path: "forge/publish",
      method: "DELETE",
      fields: [],
      project: true,
    },
    {
      label: "Community and feedback",
      path: "forge/community",
      method: "GET",
      fields: [],
    },
    {
      label: "Project responses",
      path: "forge/participants",
      method: "GET",
      fields: [],
      project: true,
    },
    {
      label: "Start isolated OpenHands task",
      path: "workspaces",
      fields: ["goal"],
      project: true,
    },
    {
      label: "Development history",
      path: "workspaces",
      method: "GET",
      fields: [],
    },
  ],
  sentinel: [
    {
      label: "Review SPL authorities and concentration",
      path: "security",
      fields: ["mint", "network"],
    },
    {
      label: "Inspect token accounts",
      path: "security/wallet",
      fields: ["wallet", "network"],
    },
    {
      label: "Verify latest public commit",
      path: "security/repository",
      fields: ["repo"],
    },
  ],
  genesis: [
    {
      label: "Prepare DBC pool · Devnet",
      path: "launchpad",
      fields: ["mint", "config", "name", "symbol", "uri"],
    },
    {
      label: "Monitor DBC pool",
      path: "launchpad",
      fields: ["pool", "network"],
    },
    {
      label: "Plan token allocations",
      path: "launchpad/allocations",
      fields: ["mint", "allocations"],
    },
    {
      label: "My DAMM v2 positions · Devnet",
      path: "launchpad/liquidity",
      fields: ["pool"],
    },
    {
      label: "Prepare DAMM v2 liquidity · Devnet",
      path: "launchpad/liquidity",
      fields: [
        "pool",
        "position",
        "operation",
        "liquidity",
        "limitA",
        "limitB",
      ],
    },
  ],
  nexus: [
    { label: "Market snapshot", path: "markets", fields: ["mint"] },
    {
      label: "Jupiter quote",
      path: "trading/quote",
      fields: ["mint", "quote", "amount"],
    },
    {
      label: "Evaluate a strategy",
      path: "trading/strategy",
      fields: ["mint", "entry", "stop", "target"],
    },
    {
      label: "My on-chain portfolio",
      path: "portfolio",
      fields: [],
      method: "GET",
    },
    {
      label: "Set price alert",
      path: "markets/alerts",
      fields: ["mint", "direction", "threshold"],
    },
    {
      label: "My price alerts",
      path: "markets/alerts",
      method: "GET",
      fields: [],
    },
  ],
  helios: [
    {
      label: "Devnet staking receipts",
      path: "staking",
      method: "GET",
      fields: ["pool"],
    },
    {
      label: "Prepare deposit · Devnet",
      path: "staking",
      fields: ["pool", "amount", "seconds"],
    },
    {
      label: "Prepare withdrawal · Devnet",
      path: "staking",
      fields: ["pool", "receipt"],
    },
    {
      label: "Prepare claim · Devnet",
      path: "staking",
      fields: ["pool", "receipt"],
    },
    {
      label: "Calculate Devnet rewards",
      path: "rewards",
      fields: ["pool", "total"],
    },
    {
      label: "Save pool preference",
      path: "staking/preferences",
      fields: ["pool", "enabled"],
    },
    {
      label: "Pool preferences",
      path: "staking/preferences",
      method: "GET",
      fields: [],
    },
  ],
};
const labels: Record<string, string> = {
  limitA: "Token A raw limit · max add / min remove",
  limitB: "Token B raw limit · max add / min remove",
  liquidity: "Liquidity delta in protocol units",
  repo: "GitHub owner/repository",
  threshold: "USD threshold",
  allocations:
    "One wallet and basis points per line, separated by a space. Total 10,000.",
  amount: "Amount in smallest units",
  total: "Reward budget in smallest units",
  mint: "Token mint",
  config: "Meteora configuration address",
  pool: "Pool address",
  quote: "Output mint",
  entry: "Entry in USD",
  stop: "Stop in USD",
  target: "Target in USD",
  uri: "HTTPS metadata URL",
  seconds: "Lock duration in seconds",
  receipt: "Deposit receipt address",
  goal: "Development task",
  query: "Search terms",
  summary: "Public description",
};
type Project = { id: string; title: string };
type Publication = {
  project: string;
  title: string;
  summary: string;
  votes: string;
  followers: string;
  mine: boolean;
  comments: { text: string; id: string }[];
  moderate: boolean;
};
type Build = { id: string; status: string; goal: string; result?: string };
export function EnginePanel({
  agent,
  worker,
  quotes,
  studio,
  ai,
}: {
  agent: string;
  worker: boolean;
  quotes: boolean;
  studio: boolean;
  ai: boolean;
}) {
  const options = (tools[agent] || []).filter((t) => {
    if (t.path === "workspaces") return studio && worker;
    if (t.path === "forge/plan") return ai && worker;
    if (t.path === "trading/quote") return quotes;
    if (t.path === "markets/alerts" && !t.method) return worker;
    return true;
  });
  const [index, select] = useState(0),
    [projects, list] = useState<Project[]>([]),
    [project, choose] = useState(""),
    [busy, wait] = useState(false),
    [error, tell] = useState(""),
    [result, save] = useState<unknown>(null);
  const tool = options[index];
  useEffect(() => {
    if (agent === "prometheus")
      api<Project[]>("projects?limit=100")
        .then(list)
        .catch((e) => tell(e.message));
  }, [agent]);
  if (!tool) return null;
  async function send(
    path: string,
    body: Record<string, unknown>,
    method = "POST",
  ) {
    wait(true);
    tell("");
    save(null);
    try {
      const query = new URLSearchParams(
        Object.entries(body).map(([k, v]) => [k, String(v)]),
      );
      const response = await api<unknown>(
        method === "GET" ? path + "?" + query : path,
        method,
        method === "GET" ? undefined : body,
        crypto.randomUUID(),
      );
      if (path === "projects") {
        const p = response as Project;
        list((prev) => [p, ...prev]);
        choose(p.id);
        await restore();
      }
      if (path === "markets/alerts" && method === "DELETE")
        save(await api("markets/alerts"));
      else if (path === "forge/interact" || path === "forge/moderation")
        save(await api("forge/community"));
      else if (path.startsWith("workspaces/")) save(await api("workspaces"));
      else save(response);
    } catch (e) {
      tell(e instanceof Error ? e.message : "Operation unavailable");
    } finally {
      wait(false);
    }
  }
  return (
    <section className="df-panel df-info af-core-tools">
      <h3>{agent.toUpperCase()} · Tools</h3>
      {agent === "prometheus" && (
        <Link className="df-primary" to="/app/forge">
          Open THE FORGE
        </Link>
      )}
      {agent === "prometheus" && <Studio remote={studio && worker} />}
      <fieldset disabled={busy}>
        <select
          aria-label="Operation"
          value={index}
          onChange={(e) => {
            select(Number(e.target.value));
            save(null);
            tell("");
          }}
        >
          {options.map((t, i) => (
            <option value={i} key={t.label}>
              {t.label}
            </option>
          ))}
        </select>
        <form
          key={index}
          onSubmit={(e) => {
            e.preventDefault();
            const data: Record<string, unknown> = Object.fromEntries(
              new FormData(e.currentTarget),
            );
            if (tool.project) data.project = project;
            if (tool.path === "launchpad/allocations")
              data.allocations = String(data.allocations)
                .trim()
                .split(/\n/)
                .map((line) => {
                  const [wallet, bps] = line.trim().split(/\s+/);
                  return { wallet, bps: Number(bps) };
                });
            if (tool.path === "staking/preferences" && !tool.method) {
              data.pools = [data.pool];
              data.enabled = data.enabled === "on";
              delete data.pool;
            }
            if (tool.path === "workspaces" && !tool.method) {
              if (
                !confirm(
                  "Send this task to the configured isolated OpenHands server?",
                )
              )
                return;
              data.approved = true;
            }
            if (
              tool.path === "forge/publish" &&
              !confirm(
                tool.method === "DELETE"
                  ? "Remove this publication and all community responses?"
                  : "Publish the project title and description to signed-in members?",
              )
            )
              return;
            if (tool.path === "staking" && !tool.method)
              data.action = ["", "deposit", "withdraw", "claim"][index];
            void send(tool.path, data, tool.method);
          }}
        >
          {tool.project && (
            <label>
              Project
              <select
                value={project}
                required
                onChange={(e) => choose(e.target.value)}
              >
                <option value="">Select a project</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </label>
          )}
          {tool.fields.map((f) => (
            <label key={f}>
              {f === "mint" && agent === "genesis"
                ? "Fresh mint public key · never enter a private key"
                : labels[f] || f}
              {f === "operation" ? (
                <select name={f}>
                  <option>add</option>
                  <option>remove</option>
                </select>
              ) : f === "enabled" ? (
                <input type="checkbox" name={f} />
              ) : f === "direction" ? (
                <select name={f}>
                  <option>above</option>
                  <option>below</option>
                </select>
              ) : f === "network" ? (
                <select name={f}>
                  <option>mainnet-beta</option>
                  <option>devnet</option>
                </select>
              ) : [
                  "allocations",
                  "goal",
                  "problem",
                  "audience",
                  "solution",
                  "summary",
                  "description",
                ].includes(f) ? (
                <textarea
                  name={f}
                  required
                  maxLength={f === "summary" ? 800 : 4000}
                />
              ) : (
                <input
                  name={f}
                  required
                  defaultValue={
                    f === "mint" && agent !== "genesis" ? identity.ca : ""
                  }
                />
              )}
            </label>
          ))}
          <button className="df-primary">
            {busy ? "Working…" : tool.label}
          </button>
        </form>
        <p role="status">{error}</p>
        {tool.path === "forge/community" && Array.isArray(result)
          ? (result as Publication[]).map((p) => (
              <article key={p.project}>
                <h3>{p.title}</h3>
                <p>{p.summary}</p>
                <p>
                  {p.votes} votes · {p.followers} followers
                </p>
                {!p.mine &&
                  ["vote", "follow", "comment", "waitlist", "collaborate"].map(
                    (kind) => (
                      <span key={kind}>
                        <button
                          onClick={() => {
                            const content = ["comment", "collaborate"].includes(
                              kind,
                            )
                              ? prompt("Message")
                              : "";
                            if (content !== null)
                              void send("forge/interact", {
                                target: p.project,
                                kind,
                                content,
                              });
                          }}
                        >
                          {kind}
                        </button>
                        <button
                          onClick={() =>
                            send("forge/interact", {
                              target: p.project,
                              kind,
                              remove: true,
                            })
                          }
                        >
                          Undo {kind}
                        </button>
                      </span>
                    ),
                  )}
                {p.comments.map(({ id, text }) => (
                  <p key={id}>
                    {text}{" "}
                    {p.moderate && (
                      <button
                        onClick={() => {
                          if (confirm("Remove this comment?"))
                            void send(
                              "forge/moderation",
                              { target: p.project, comment: id },
                              "DELETE",
                            );
                        }}
                      >
                        Remove
                      </button>
                    )}
                  </p>
                ))}
              </article>
            ))
          : tool.path === "markets/alerts" && Array.isArray(result)
            ? result.map((a) => (
                <p key={a.id}>
                  {a.body.mint} · {a.body.direction} {a.body.threshold} USD ·{" "}
                  {a.error || a.price || "Pending"}{" "}
                  {a.active ? (
                    <button
                      onClick={() =>
                        send("markets/alerts", { id: a.id }, "DELETE")
                      }
                    >
                      Cancel alert
                    </button>
                  ) : (
                    "Closed"
                  )}
                </p>
              ))
            : tool.path === "workspaces" && Array.isArray(result)
              ? (result as Build[]).map((j) => (
                  <div key={j.id}>
                    <p>
                      {j.goal} · {j.status}
                    </p>
                    <p>{j.result}</p>
                    {["running", "idle", "queued"].includes(j.status) && (
                      <button
                        onClick={() => send("workspaces/pause", { id: j.id })}
                      >
                        Pause
                      </button>
                    )}
                    {[
                      "paused",
                      "waiting_for_confirmation",
                      "unavailable",
                    ].includes(j.status) && (
                      <button
                        onClick={() => send("workspaces/resume", { id: j.id })}
                      >
                        {j.status === "paused" ? "Resume" : "Refresh status"}
                      </button>
                    )}
                  </div>
                ))
              : result != null && (
                  <details open>
                    <summary>Result</summary>
                    <pre
                      style={{
                        whiteSpace: "pre-wrap",
                        overflowWrap: "anywhere",
                        maxHeight: 360,
                        overflow: "auto",
                      }}
                    >
                      {JSON.stringify(result, null, 2)}
                    </pre>
                    <button
                      onClick={() =>
                        navigator.clipboard
                          .writeText(JSON.stringify(result, null, 2))
                          .catch(() => tell("Clipboard unavailable"))
                      }
                    >
                      Copy result
                    </button>
                  </details>
                )}
      </fieldset>
    </section>
  );
}
