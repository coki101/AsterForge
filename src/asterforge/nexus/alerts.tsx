import { useState } from "react";
import { get } from "./terminal";
export default function Alerts({ s, mint, post, run }: any) {
  const [events, set] = useState<any[]>([]);
  return (
    <article>
      <h3>Scanner alerts</h3>
      <small>
        Active contracts only · one rule per direction, metric and mint. Save
        again to replace. Volume and delta use sampled trades.
      </small>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          void post("alerts/save", {
            mint,
            metric: f.get("metric"),
            above: f.get("direction") === "above",
            threshold: Number(f.get("threshold")),
            cooldown: Number(f.get("cooldown")),
          });
        }}
      >
        <select name="metric">
          {["price", "change", "volume", "delta", "liquidity", "score"].map(
            (k) => (
              <option key={k}>{k}</option>
            ),
          )}
        </select>
        <select name="direction">
          <option>above</option>
          <option>below</option>
        </select>
        <label>
          Threshold
          <input type="number" step="any" name="threshold" required />
        </label>
        <label>
          Cooldown (s)
          <input type="number" name="cooldown" min={60} defaultValue={300} />
        </label>
        <button>Save alert</button>
      </form>
      {s.alerts?.map((r: any) => (
        <div className="nxrow" key={r.id}>
          {r.mint.slice(0, 8)} · {r.metric} {r.above ? "≥" : "≤"} {r.threshold}
          <button onClick={() => post("alerts/toggle", { id: r.id })}>
            {r.paused ? "Resume" : "Pause"}
          </button>
          <button onClick={() => post("alerts/delete", { id: r.id })}>
            Delete
          </button>
        </div>
      ))}
      <button onClick={() => run(async () => set(await get("alerts/history")))}>
        Alert history
      </button>
      {events.map((e) => (
        <p key={e.id}>
          {new Date(e.created).toLocaleString()} · {e.mint} · {e.data.metric}{" "}
          {e.data.value}
        </p>
      ))}
    </article>
  );
}
