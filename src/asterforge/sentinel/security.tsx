import { Ledger, LP, Bundle, Outcomes } from "./evidence";
import { Feed, Actions, Compare } from "./reports";
import { Monitor } from "./monitor";
import { useSession } from "../core-client";
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { api } from "../core-client";
import { identity } from "../public-config";
import Graph from "./graph";
import "../forge/forge.css";
import "./sentinel.css";
const base = "/app/security";
export function Data({ v }: { v: any }) {
  if (v == null) return <span>Unavailable</span>;
  if (typeof v !== "object")
    return (
      <>
        {typeof v === "string" && /^https:\/\//.test(v) ? (
          <a href={v} target="_blank" rel="noreferrer">
            {v}
          </a>
        ) : (
          String(v)
        )}
      </>
    );
  if (!Object.keys(v).length) return <>No observations</>;
  return (
    <dl>
      {Object.entries(v).map(([k, x]: any) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>
            {typeof x === "object" && x !== null ? (
              <details open={Array.isArray(v) && v.length < 12}>
                <summary>
                  {x.name ||
                    x.owner ||
                    x.source ||
                    x.dexId ||
                    x.signature?.slice(0, 16) ||
                    "Details"}
                </summary>
                <Data v={x} />
              </details>
            ) : k === "signature" ? (
              <a href={"https://solscan.io/tx/" + x}>{x}</a>
            ) : (
              <Data v={x} />
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
export function metric(n: any) {
  return n == null
    ? "—"
    : Number(n).toLocaleString("en-US", { maximumSignificantDigits: 7 });
}
export default function Security() {
  const loc = useLocation(),
    nav = useNavigate();
  const [, , section, mode, key] = loc.pathname.split("/");
  const user = useSession();
  const report = loc.pathname.startsWith("/report/");
  const [val, set] = useState(""),
    [r, result] = useState<any>(),
    [busy, wait] = useState(false),
    [error, err] = useState(""),
    [status, info] = useState(""),
    [refresh, reload] = useState(0);
  const tab =
    loc.hash === "#testnet"
      ? "Overview"
      : decodeURIComponent(loc.hash.slice(1)) || "Overview";
  const wallet = ["wallet", "developer"].includes(mode);
  useEffect(() => {
    let live = true;
    result(null);
    err("");
    info("");
    wait(false);
    const input = report ? (section === "solana" ? mode : section) : key;
    if (!input) return;
    wait(true);
    if (wallet || (report && section !== "solana")) {
      api(
        "security/" +
          (wallet ? mode + "s/" : "reports/") +
          encodeURIComponent(input),
      )
        .then((x) => live && result(x))
        .catch((e) => live && err(e.message))
        .finally(() => live && wait(false));
      return () => {
        live = false;
      };
    }
    const source = new EventSource(
      "/api/v1/security/analyze/" +
        encodeURIComponent(input) +
        "?stream=1" +
        (refresh ? "&refresh=1" : ""),
    );
    function end() {
      source.close();
      wait(false);
    }
    source.onmessage = (e) => {
      const { event, data } = JSON.parse(e.data);
      if (event.endsWith("completed")) {
        result(data);
        end();
      }
      if (event.endsWith("failed")) {
        err(data);
        end();
      }
      if (event.endsWith("progress"))
        info((s: string) => s + " " + data.source + " · " + data.status + " ");
    };
    source.onerror = () => {
      err("Analysis interrupted. Retry when the service is available.");
      end();
    };
    return () => source.close();
  }, [loc.pathname, refresh]);
  const path = base + "/token/";
  const fields: any = r
    ? {
        Overview: {
          metadata: r.metadata,
          program: r.program,
          standard: r.standard,
          rawSupply: r.info?.supply,
          decimals: r.info?.decimals,
          market: r.market,
        },
        "Risk Analysis": {
          assessment: r.score,
          checks: r.authorities,
          extensions: r.extensions,
        },
        Holders: { distribution: r.distribution, positions: r.holders },
        "Bubble Map": null,
        Developer: r.creator,
        Liquidity: r.liquidity,
        "Early Buyers": r["early-buyers"],
        "Market Activity": r.volume || r.market,
        Evidence: r.evidence,
        History: r.history,
      }
    : {};
  return (
    <div className="forge sentinel">
      <section className="fg-intro">
        <strong>SENTINEL · SOLANA MAINNET</strong>
        <h2>Know the risks before you trade.</h2>
        <p>
          Explore token ownership, liquidity, wallet relationships and on-chain
          activity across Solana.
        </p>
        <form
          className="snrow"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              const m = await api<any>(
                "security/analyze/resolve?input=" +
                  encodeURIComponent(val.trim()),
              );
              nav(path + m.mint);
            } catch (cause) {
              const e =
                cause instanceof Error ? cause : new Error(String(cause));
              err(e.message);
            }
          }}
        >
          <input
            required
            placeholder="Paste a Solana token address or supported token URL"
            value={val}
            onChange={(e) => set(e.target.value)}
          />
          <button>Analyze Token</button>
        </form>
        <div className="snrow">
          <Link to={path + identity.ca}>Analyze ASTERF</Link>
          <Link to={base}>Scanner</Link>
          <Link to={base + "/compare"}>Compare Tokens</Link>
          <Link to={base + "/monitor"}>Monitor</Link>
          <Link to={base + "/verification"}>Project Verification</Link>
          {["wallet", "developer"].map((k) => (
            <button
              key={k}
              onClick={() =>
                /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(val.trim())
                  ? nav(base + "/" + k + "/" + val.trim())
                  : err("Enter an address first")
              }
            >
              {k === "wallet" ? "Wallet Intelligence" : "Developer History"}
            </button>
          ))}
        </div>
      </section>
      {mode === "verification" && <Proof key={user?.id || "guest"} />}
      {!mode && !report && (
        <div className="fg-grid">
          <Feed />
          <Feed trending />
          <Outcomes />
        </div>
      )}
      {mode === "monitor" && <Monitor key={user?.id || "guest"} />}
      {mode === "compare" && <Compare />}
      {busy && (
        <section role="status">
          Reading evidence… {status}
          <button onClick={() => nav(base)}>Cancel</button>
        </section>
      )}
      {error && (
        <section role="alert">
          {error} <button onClick={() => reload(refresh + 1)}>Retry</button>
        </section>
      )}
      {r && wallet && (
        <section>
          <h2>
            {mode === "wallet" ? "Wallet Intelligence" : "Developer History"}
          </h2>
          <Ledger key={r.address} address={r.address} wallet />
          <Graph r={r} />
          <Data v={r} />
        </section>
      )}
      {r?.mint && (
        <section>
          <div className="snrow">
            {r.metadata.image?.startsWith("https://cdn.dexscreener.com/") && (
              <img
                width="50"
                referrerPolicy="no-referrer"
                src={r.metadata.image}
                alt=""
              />
            )}
            <h2>
              {r.metadata.name || "Solana token"} {r.metadata.symbol}
            </h2>
            <button onClick={() => navigator.clipboard.writeText(r.mint)}>
              Copy CA
            </button>
            <button
              onClick={() =>
                report ? nav(path + r.mint) : reload(refresh + 1)
              }
            >
              Analyze Again
            </button>
          </div>
          <code>{r.mint}</code>
          <Actions key={r.id} r={r} />
          <small>
            Public snapshot · retained within the most recent 1,500 reports.
            Save a copy for long-term use.
          </small>
          <p>
            Snapshot · {new Date(r.observedAt).toLocaleString()} · Slot{" "}
            {r.slot ?? "—"}
          </p>
          {r.score && (
            <>
              <h3>
                Sentinel Score · {r.score.score ?? "—"} / 100 ·{" "}
                {r.score.classification}
              </h3>
              <p>
                Data coverage {r.score.coverage}% · Method{" "}
                {r.score.methodologyVersion} · {r.score.criticalFlags.length}{" "}
                critical flags · {r.assessment.executionPolicy} at observation
              </p>
              {r.score.criticalFlags.map((x: any) => (
                <p key={x.name} style={{ color: "#ffad99" }}>
                  {x.name} — {x.reason}
                </p>
              ))}
              <small>
                Coverage measures evaluated rule weights, not the percentage of
                holders sampled. Preliminary rules, not an investment
                recommendation.
              </small>
            </>
          )}
          <div className="snmetrics">
            {Object.entries({
              "Price USD": r.market.price,
              "Market cap": r.market.marketCap,
              "Liquidity USD": r.market.liquidity,
              "Volume 24h": r.market.volume?.h24,
            }).map(([k, v]) => (
              <div key={k}>
                {k}
                <strong>{metric(v)}</strong>
              </div>
            ))}
          </div>
          <div className="snrow">
            {Object.keys(fields).map((k) => (
              <Link
                aria-current={k === tab ? "page" : undefined}
                key={k}
                to={loc.pathname + loc.search + "#" + encodeURIComponent(k)}
              >
                {k}
              </Link>
            ))}
          </div>
          {tab === "Developer" && r.launch?.curveCreator && (
            <Link to={base + "/developer/" + r.launch.curveCreator}>
              Inspect curve creator ↗
            </Link>
          )}
          {tab === "Liquidity" && (
            <>
              <Depth mint={r.mint} />
              <LP key={r.mint} r={r} />
            </>
          )}
          {tab === "Early Buyers" && <Bundle mint={r.mint} />}
          {(tab === "Developer" ||
            tab === "Early Buyers" ||
            tab === "Market Activity") && (
            <Ledger key={r.mint} address={r.mint} />
          )}
          {tab === "History" ? (
            <Feed mint={r.mint} />
          ) : tab === "Bubble Map" ? (
            <Graph r={r} />
          ) : (
            <Data v={fields[tab]} />
          )}
        </section>
      )}
    </div>
  );
}
function Depth({ mint }: { mint: string }) {
  const [amount, set] = useState("100"),
    [v, result] = useState<any>();
  return (
    <>
      <form
        className="snrow"
        onSubmit={async (e) => {
          e.preventDefault();
          result("Requesting quote…");
          try {
            result(
              await api(
                "security/tokens/" +
                  mint +
                  "/depth?amount=" +
                  encodeURIComponent(amount),
              ),
            );
          } catch (cause) {
            const e = cause instanceof Error ? cause : new Error(String(cause));
            result(e.message);
          }
        }}
      >
        <label>
          USDC{" "}
          <input
            list="sizes"
            type="number"
            min={1}
            max={999999}
            required
            value={amount}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        <datalist id="sizes">
          {[10, 50, 100, 250, 500, 1000].map((x) => (
            <option key={x} value={x} />
          ))}
        </datalist>
        <button>Check price impact</button>
      </form>
      {v && <Data v={v} />}
    </>
  );
}
function Proof() {
  const [projects, list] = useState<any[]>([]),
    [id, set] = useState(
      new URLSearchParams(location.search).get("project") || "",
    ),
    [branch, setBranch] = useState(""),
    [commit, pin] = useState(""),
    [entry, setEntry] = useState(""),
    [repo, edit] = useState(""),
    [data, result] = useState<any>();
  useEffect(() => {
    api<any[]>("security/verification")
      .then(list)
      .catch((e) => result(e.message));
  }, []);
  async function review(method: string) {
    result("Reading project evidence…");
    try {
      result(
        await api<any>(
          "security/verification/" + id,
          method,
          method === "POST" ? { repo, commit, entry, branch } : undefined,
        ),
      );
    } catch (cause) {
      const e = cause instanceof Error ? cause : new Error(String(cause));
      result(e.message);
    }
  }
  return (
    <section>
      <h2>Proof of Development</h2>
      <p>
        Sign in with Phantom to assess your Studio projects. Project Trust
        measures product evidence independently of token risk.
      </p>
      <div className="snrow">
        <select
          value={id}
          onChange={(e) => {
            set(e.target.value);
            result(null);
          }}
        >
          <option value="">Select workspace</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title} · v{p.revision}
            </option>
          ))}
        </select>
        <input
          placeholder="Optional GitHub owner/repository"
          value={repo}
          onChange={(e) => edit(e.target.value)}
        />
        <input
          placeholder="Optional Git branch"
          value={branch}
          onChange={(e) => setBranch(e.target.value)}
        />
        <input
          placeholder="Full Git commit SHA"
          value={commit}
          onChange={(e) => pin(e.target.value.trim())}
        />
        <input
          placeholder="JS/TS entry · blank for HTML"
          value={entry}
          onChange={(e) => setEntry(e.target.value.trim())}
        />
        {["POST", "GET", "DELETE"].map((m, i) => (
          <button
            disabled={!projects.some((p) => p.id === id)}
            key={m}
            onClick={() => review(m)}
          >
            {["Verify evidence", "Last review", "Withdraw review"][i]}
          </button>
        ))}
      </div>
      {data?.score != null && <h3>Project Trust · {data.score} / 100</h3>}
      <Data v={data} />
    </section>
  );
}
