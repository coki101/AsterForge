import { useEffect, useState } from "react";
import { get, fmt, Details, Stats } from "./terminal";
import { Export } from "./portfolio";
export function Battle() {
  const [data, set] = useState<any>(),
    [offset, page] = useState(0),
    [error, report] = useState("");
  useEffect(() => {
    let active = true;
    const sync = () =>
      get("battles?offset=" + offset)
        .then((v) => {
          if (active) {
            set(v);
            report("");
          }
        })
        .catch((e) => {
          if (active) report(e.message);
        });
    void sync();
    const id = setInterval(() => {
      if (!document.hidden) void sync();
    }, 45000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [offset]);
  return (
    <article>
      <h2>AI Battle · {data?.season}</h2>
      <p>
        {error ||
          (!data?.at
            ? "Awaiting first worker cycle"
            : new Date(data.at).toLocaleString() +
              " — " +
              new Date(data.end).toLocaleString())}
      </p>
      <small>
        Forward observations · same market per round · ranked by realized
        virtual P&amp;L after estimated costs. Open positions excluded. No
        wallet trades. WHALE requires a tracked cohort.
      </small>
      <div className="tokens">
        {data?.players
          ?.slice()
          .sort((a: any, b: any) => b.realized - a.realized)
          .map((p: any) => (
            <article key={p.strategy.name}>
              <strong>{p.strategy.name}</strong>
              <h3>{fmt(p.realized)} USD</h3>
              {p.last || "WAITING"}
              <small>
                {p.trades} closed · {fmt(p.fees)} costs
              </small>
              <Details label="Rules and portfolio" value={p} />
            </article>
          ))}
      </div>
      <h3>Public log · {fmt(data?.cycles)} market rounds</h3>
      {data?.events?.map((e: any) => (
        <Details
          key={e.id}
          label={
            new Date(e.created).toLocaleString() +
            " · " +
            (e.data.mint || e.data.error)
          }
          value={e.data}
        />
      ))}
      <button disabled={!offset} onClick={() => page(offset - 25)}>
        Newer
      </button>
      <button
        disabled={data?.events?.length !== 25}
        onClick={() => page(offset + 25)}
      >
        Older
      </button>
    </article>
  );
}
export function Replay({ s, data, run }: any) {
  const [results, show] = useState<any[]>([]),
    feed = data?.feed,
    bars = feed?.bars.filter((x: any) => x.finalized);
  if (feed?.reference || data?.direct)
    return (
      <article>
        Replay requires stored pool candles. Reference candles are for chart
        analysis only.
      </article>
    );
  if (!bars?.length || feed.seconds < 60 || feed.seconds > 86400)
    return (
      <article>
        Load minute, hour or daily history below to replay closed bars.
      </article>
    );
  return (
    <article>
      <h2>Historical replay</h2>
      <small>
        Pool {feed.pool} · {bars.length} closed bars · choose 55–500. Uses{" "}
        {s.guest ? "Testnet" : "saved"} risk and costs. Fill at subsequent open.
        Historical risk checks can leave no eligible observations.
      </small>
      <form
        key={feed.frame + feed.pool}
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          void run(async () => {
            const r = await get("backtests", {
              mint: feed.mint,
              pool: feed.pool,
              seconds: feed.seconds,
              config: { ...s.strategy, name: fd.get("name") },
              risk: s.limits,
              from: Number(fd.get("from")),
              to: Number(fd.get("to")),
              strict: fd.has("strict"),
              delay: Number(fd.get("delay")),
            });
            show([r, ...results]);
          });
        }}
      >
        <select name="name">
          <option>MOMENTUM</option>
          <option>SWING</option>
          <option>SHIELD</option>
        </select>
        {["from", "to"].map((k) => (
          <label key={k}>
            {k}
            <select
              name={k}
              defaultValue={k === "from" ? bars[0].time : bars.at(-1).time}
            >
              {bars.map((b: any) => (
                <option key={b.time} value={b.time}>
                  {new Date(b.time * 1000).toLocaleString()}
                </option>
              ))}
            </select>
          </label>
        ))}
        <label>
          Delay bars
          <input type="number" name="delay" min={1} max={10} defaultValue={1} />
        </label>
        <label>
          Require historical SENTINEL
          <input type="checkbox" name="strict" defaultChecked />
        </label>
        <button>Run replay</button>
      </form>
      <button
        onClick={() =>
          run(async () =>
            show((await get("backtests/history")).map((e: any) => e.data)),
          )
        }
      >
        Compare saved runs
      </button>
      {results.map((r, i) => (
        <div key={i}>
          <strong>
            {r.params.config.name} · {r.mode}
          </strong>
          <Stats
            values={{
              "Closed P&L": r.net,
              "Closed trades": r.trades.length,
              "DD %": r.maxDD,
              "Win %": r.winRate,
              "Profit factor": r.profitFactor,
              "Risk reports": r.covered,
              Gaps: r.gaps,
            }}
          />
          {r.trades.length > 0 && (
            <Playback
              key={JSON.stringify([r.params, r.first, r.last, r.net])}
              trades={r.trades}
            />
          )}
          <Details label="Parameters & trades" value={r} />
          <Export data={r} />
        </div>
      ))}
    </article>
  );
}

function Playback({ trades }: { trades: any[] }) {
  const [step, advance] = useState(0),
    [speed, rate] = useState(1),
    [playing, play] = useState(false);
  useEffect(() => {
    if (!playing) return;
    if (step >= trades.length) {
      play(false);
      return;
    }
    const timer = setTimeout(
      () => advance((x) => Math.min(x + 1, trades.length)),
      1200 / speed,
    );
    return () => clearTimeout(timer);
  }, [playing, step, speed, trades]);
  const last = trades[step - 1];
  return (
    <details
      onToggle={(e) => {
        if (!e.currentTarget.open) play(false);
      }}
    >
      <summary>
        Replay closed trades · {step}/{trades.length}
      </summary>
      <button
        onClick={() => {
          if (step === trades.length) advance(0);
          play(!playing);
        }}
      >
        {playing ? "Pause" : step && step < trades.length ? "Resume" : "Play"}
      </button>
      <input
        aria-label="Closed trade"
        type="range"
        min="0"
        max={trades.length}
        value={step}
        onChange={(e) => {
          play(false);
          advance(+e.target.value);
        }}
      />
      <select
        aria-label="Playback speed"
        value={speed}
        onChange={(e) => rate(+e.target.value)}
      >
        {[0.5, 1, 2, 4].map((v) => (
          <option key={v} value={v}>
            {v}×
          </option>
        ))}
      </select>
      {last && (
        <p>
          {new Date(last.exitTime * 1000).toISOString()} · {fmt(last.open)} →{" "}
          {fmt(last.exit)} · Cumulative P&amp;L{" "}
          {fmt(trades.slice(0, step).reduce((n, t) => n + t.net, 0))} USD
        </p>
      )}
    </details>
  );
}
