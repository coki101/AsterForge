import { useState } from "react";
import { Stats, get, fmt } from "./terminal";
export function Export({ data }: any) {
  return (
    <button
      onClick={() => {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(
          new Blob([JSON.stringify(data, null, 2)], {
            type: "application/json",
          }),
        );
        a.download = "nexus.json";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      }}
    >
      Export JSON
    </button>
  );
}
export default function Portfolio({ s, mint, run, post }: any) {
  const [ledger, show] = useState<any[]>([]),
    positions = Object.values<any>(s.positions || []);
  const history = async () => show(await get("paper/history"));
  const trade = (key: string, action: string, fraction = 1) =>
    run(async () => {
      await post("paper/" + action, { mint: key, fraction });
      await history();
    });
  const unrealized = positions.some((p) => Date.now() - p.markAt > 60000)
    ? null
    : positions.reduce((n, p) => n + p.mark * p.qty - p.cost, 0);
  return (
    <article>
      <h2>Paper portfolio · virtual USD</h2>
      <small>
        Pool marks with estimated fees, slippage and size impact. Exits depend
        on an active scanner. No wallet trades.
      </small>
      {s.cash == null ? (
        <button onClick={() => post("paper/accounts")}>
          Create virtual account · {fmt(s.limits.capital)} USD
        </button>
      ) : (
        <>
          <Stats
            values={{
              Cash: s.cash,
              Realized: s.realized,
              "Open P&L": unrealized,
              Equity:
                unrealized == null
                  ? null
                  : s.limits.capital + s.realized + unrealized,
              "Costs USD": s.fees,
              "Closed lots": s.trades,
            }}
          />
          <div className="nxrow">
            <button onClick={() => trade(mint, "orders")}>
              Enter selected setup
            </button>
            <button
              onClick={() => post("paper/auto", { enabled: !s.paperAuto })}
            >
              Automatic virtual entries · {s.paperAuto ? "ON" : "OFF"}
            </button>
            <button
              onClick={() => post("risk/emergency-stop", { halted: !s.halted })}
            >
              {s.halted ? "Resume entries" : "Stop new entries"}
            </button>
          </div>
          {positions.map((p) => (
            <div key={p.mint}>
              {p.mint}
              <Stats
                values={{
                  Units: p.qty,
                  Cost: p.cost,
                  Mark: p.mark,
                  Stop: p.stop,
                  Target: p.target,
                }}
              />
              <button onClick={() => trade(p.mint, "close", 0.5)}>
                Close half
              </button>
              <button onClick={() => trade(p.mint, "close")}>Close all</button>
            </div>
          ))}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (
                confirm(
                  "Clear virtual positions and restart accounting? Order history is retained.",
                )
              )
                void post("paper/reset", {
                  confirm: true,
                  capital: Number(new FormData(e.currentTarget).get("capital")),
                });
            }}
          >
            <label>
              New capital
              <input
                type="number"
                name="capital"
                min={10}
                defaultValue={s.limits.capital}
              />
            </label>
            <button>Reset account</button>
          </form>
        </>
      )}
      <button onClick={() => run(history)}>Recent orders & rejections</button>
      {!!ledger.length && (
        <>
          <Export data={ledger} />
          <pre>{JSON.stringify(ledger, null, 2)}</pre>
        </>
      )}
    </article>
  );
}
