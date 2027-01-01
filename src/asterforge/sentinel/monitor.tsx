import { useEffect, useState } from "react";
import { api } from "../core-client";
import { Data } from "./security";
export function Monitor() {
  const [target, set] = useState(
      new URLSearchParams(location.search).get("target") || "",
    ),
    [rows, list] = useState<any[]>([]),
    [rule, select] = useState("Critical flags"),
    [minutes, freq] = useState(0),
    [n, threshold] = useState(0),
    [evidence, show] = useState<any>();
  const load = () =>
    api<any[]>("security/alerts")
      .then(list)
      .catch((e) => show(e.message));
  useEffect(() => {
    void load();
    const timer = setInterval(() => {
      if (!document.hidden) void load();
    }, 60000);
    return () => clearInterval(timer);
  }, []);
  async function action(w: any, part: string, method = "POST") {
    try {
      show("Updating…");
      if (part === "/check" && w.kind === "token")
        await api("security/analyze/" + w.target, "POST", {});
      const data = await api<any>(
        "security/alerts" + (w ? "/" + w.id : "") + part,
        method,
        ["POST", "PATCH"].includes(method)
          ? { target, rule, minutes, threshold: n }
          : undefined,
      );
      show(data);
      await load();
    } catch (cause) {
      const e = cause instanceof Error ? cause : new Error(String(cause));
      show(e.message);
    }
  }
  return (
    <section>
      <h2>Private watchlist & alerts</h2>
      <p>
        Sign in with Phantom. First observation sets a baseline. Checks run
        while the worker is awake, one due target per minute. Up to 10 rules.
        Threshold is a change in points, SOL or percent where applicable. Large
        transfers use percentage of supply. Creator sell signals are inferred.
      </p>
      <form
        className="snrow"
        onSubmit={(e) => {
          e.preventDefault();
          action(null, "");
        }}
      >
        <input
          required
          value={target}
          onChange={(e) => set(e.target.value)}
          placeholder="Mint or wallet address"
        />
        <select value={rule} onChange={(e) => select(e.target.value)}>
          {[
            "Critical flags",
            "Authorities",
            "Supply",
            "Liquidity %",
            "Score drop",
            "Top 10",
            "Volume %",
            "Metadata",
            "Curve",
            "Top owners",
            "Large transfers",
            "Creator sell signal",
            "Wallet SOL",
            "Wallet positions",
          ].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <label>
          Threshold{" "}
          <input
            type="number"
            step="any"
            min={0}
            value={n}
            onChange={(e) => threshold(+e.target.value)}
          />
        </label>
        <select value={minutes} onChange={(e) => freq(+e.target.value)}>
          {[0, 15, 60, 360, 1440].map((x) => (
            <option key={x} value={x}>
              {x ? x + " minutes" : "On demand"}
            </option>
          ))}
        </select>
        <button>Create alert</button>
      </form>
      {rows.map((w) => (
        <article key={w.id}>
          <strong>
            {w.rule} · {w.target}
          </strong>
          <p>
            {w.minutes ? w.minutes + " min" : "On demand"} · Δ {w.threshold} ·
            Last checked {w.updated || "Pending"} · {w.status}{" "}
            {w.minutes && !w.paused
              ? " · Next due " + new Date(w.due).toLocaleString()
              : ""}
          </p>
          <details>
            <summary>Recent attempts</summary>
            <Data v={w.attempts} />
          </details>
          <p>Changes are retained separately.</p>

          <button disabled={w.paused} onClick={() => action(w, "/check")}>
            Check now
          </button>
          <button onClick={() => action(w, "", "PATCH")}>
            Apply threshold & frequency
          </button>
          <button onClick={() => action(w, w.paused ? "/resume" : "/pause")}>
            {w.paused ? "Resume" : "Pause"}
          </button>
          <button onClick={() => action(w, "/history", "GET")}>History</button>
          <button onClick={() => action(w, "", "DELETE")}>Delete</button>
        </article>
      ))}
      <Data v={evidence} />
    </section>
  );
}
