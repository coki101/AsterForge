import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { api } from "../core-client";
import { Data, metric } from "./security";
const base = "/app/security";
function download(name: string, href: string) {
  const a = document.createElement("a");
  a.href = href;
  a.download = name;
  a.click();
}
function json(x: any) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(x, null, 2)], { type: "application/json" }),
  );
  download("sentinel.json", url);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
function png(r: any) {
  const c = document.createElement("canvas");
  c.width = 1500;
  c.height = 820;
  const g = c.getContext("2d")!;
  const bg = g.createLinearGradient(0, 0, 1450, 820);
  bg.addColorStop(0, "#241c47");
  bg.addColorStop(1, "#061327");
  g.fillStyle = bg;
  g.fillRect(0, 0, 1500, 820);
  function label(
    s: string,
    x: number,
    y: number,
    n = 30,
    color = "#edf6ff",
    width = 1340,
  ) {
    g.fillStyle = color;
    g.font = "600 " + n + "px sans-serif";
    g.fillText(s, x, y, width);
  }
  label(
    "ASTERFORGE    /    SENTINEL                                        SOLANA    •    " +
      r.observedAt,
    65,
    75,
    27,
    "#8acaff",
  );
  label(
    (r.metadata.symbol || "Token") +
      "    " +
      (r.score?.classification || "Insufficient data"),
    65,
    170,
    54,
  );
  label(r.mint, 65, 222, 28, "#c0c2e0");
  [
    ["Score", r.score?.score],
    ["Coverage %", r.score?.coverage],
    ["Liquidity USD", r.market.liquidity],
    ["Volume 24h", r.market.volume?.h24],
  ].forEach(([name, v], i) => {
    label(name, 65 + 350 * i, 312, 27, "#92a8f4");
    label(metric(v), 65 + 350 * i, 373, 43, "white", 306);
  });
  label("Sampled owners · % of total supply", 65, 462, 26, "#8acaff");
  (r.holders || []).slice(0, 5).forEach((x: any, i: number) => {
    label(
      x.owner.slice(0, 7) + "   " + metric(x.percent) + "%",
      65,
      515 + 40 * i,
      23,
    );
    g.fillStyle = "#608dff";
    g.fillRect(350, 493 + i * 40, (360 * x.percent) / 100, 22);
  });
  label(
    "Critical flags · " + (r.score?.criticalFlags.length ?? "—"),
    795,
    462,
    26,
    "#ffb399",
  );
  r.score?.criticalFlags
    .slice(0, 5)
    .forEach((x: any, i: number) => label(x.name, 795, 515 + 40 * i, 24));
  label(
    "Method " +
      (r.score?.methodologyVersion || "—") +
      "    •    Snapshot only    •    " +
      location.origin +
      "/report/" +
      r.id,
    65,
    765,
    21,
    "#a4b8db",
  );
  download("sentinel.png", c.toDataURL());
}
export function Actions({ r }: { r: any }) {
  const url = location.origin + "/report/" + r.id;
  const finding = r.score?.criticalFlags[0]?.name;
  const [draft, set] = useState(
    (
      (r.metadata.symbol || "Solana") +
      " · " +
      (finding
        ? finding +
          " flagged. Review controls before relying on market activity."
        : "Liquidity snapshot $" +
          metric(r.market.liquidity) +
          ". Watch for changes in depth and ownership.") +
      " Coverage " +
      (r.score?.coverage ?? "unknown") +
      "% · " +
      r.observedAt.slice(0, 10) +
      " " +
      url
    ).slice(0, 250),
  );
  return (
    <>
      <div className="snrow">
        <button onClick={() => navigator.clipboard.writeText(url)}>
          Copy report link
        </button>
        <button onClick={() => json(r)}>Save JSON</button>
        <button onClick={() => png(r)}>Download PNG</button>
        <button onClick={() => window.print()}>Print / Save PDF</button>
        <Link to={base + "/compare?mint=" + r.mint}>Compare Token</Link>
        <Link to={base + "/monitor?target=" + r.mint}>Watch token</Link>
      </div>
      <details>
        <summary>Draft for X or Pump.fun</summary>
        <textarea
          value={draft}
          maxLength={250}
          onChange={(e) => set(e.target.value)}
        />
        <button onClick={() => navigator.clipboard.writeText(draft)}>
          Copy draft
        </button>
        <a
          target="_blank"
          rel="noreferrer"
          href={
            "https://twitter.com/intent/tweet?text=" + encodeURIComponent(draft)
          }
        >
          Open X composer ↗
        </a>
      </details>
    </>
  );
}
export function Feed({
  mint,
  trending = false,
}: {
  mint?: string;
  trending?: boolean;
}) {
  const [rows, set] = useState<any[]>([]),
    [message, msg] = useState("Loading snapshots…");
  useEffect(() => {
    api<any[]>(
      "security/" +
        (mint
          ? "tokens/" + mint + "/history"
          : trending
            ? "trending"
            : "recent"),
    )
      .then((x) => {
        set(x);
        msg(
          x.length
            ? ""
            : "No observations in this window. Analyze a mint to begin.",
        );
      })
      .catch((e) => msg(e.message));
  }, [mint, trending]);
  const xs = rows
      .slice()
      .reverse()
      .filter(
        (x) => x.market.price != null && x.market.pair === rows[0].market.pair,
      ),
    ys = xs.map((x) => +x.market.price),
    lo = Math.min(...ys),
    hi = Math.max(...ys);
  return (
    <section>
      <h3>
        {mint
          ? "Stored snapshots"
          : trending
            ? "Trending · 1h volume among scans from the last 15 min"
            : "Recently analyzed"}
      </h3>
      {message}
      {mint && ys.length > 1 && (
        <>
          <p>
            Price USD · same pair · sequential snapshots · {metric(lo)} –{" "}
            {metric(hi)}
          </p>
          <svg viewBox="0 0 640 100" style={{ width: "100%" }}>
            <polyline
              fill="none"
              stroke="#52b5ff"
              strokeWidth="2"
              points={ys
                .map((y, i) =>
                  [
                    (i * 630) / (ys.length - 1) + 5,
                    92 - ((y - lo) / (hi - lo || 1)) * 84,
                  ].join(","),
                )
                .join(" ")}
            />
          </svg>
        </>
      )}
      {rows.map((x) => (
        <p key={x.id}>
          <Link to={"/report/" + x.id}>
            {x.symbol} {x.mint.slice(0, 9)}… ·{" "}
            {new Date(x.observed).toLocaleString()}
          </Link>{" "}
          · Score {x.score ?? "—"} · USD {metric(x.market.price)} ·{" "}
          {trending
            ? "1h volume $" + metric(x.market.volume?.h1)
            : "Liquidity $" + metric(x.market.liquidity)}{" "}
          · Top 10 {metric(x.top10)}%
        </p>
      ))}
    </section>
  );
}
export function Compare() {
  const [q, set] = useSearchParams(),
    ids = q.getAll("mint").slice(0, 5),
    [rows, show] = useState<any[]>([]),
    [value, edit] = useState(""),
    [period, range] = useState("h24"),
    [message, msg] = useState(""),
    [sort, order] = useState("score");
  useEffect(() => {
    let active = true;
    show([]);
    msg("");
    if (ids.length)
      api<any[]>("security/compare?" + q)
        .then((x) => {
          if (active) show(x);
        })
        .catch((e) => msg(e.message));
    return () => {
      active = false;
    };
  }, [q]);
  const list = rows
    .map((x) => ({
      mint: x.mint,
      id: x.id,
      score: x.assessment?.score,
      coverage: x.assessment?.coverage,
      flags: x.assessment?.criticalFlags?.length,
      cap: x.market?.marketCap,
      liquidity: x.market?.liquidity,
      volume: x.market?.volume?.[period],
      ratio24h: x.volumeToCap,
      top10: x.assessment?.holderConcentration,
      buyersSample: x.uniqueBuyers,
      related: x.assessment?.relatedHolderConcentration,
      developer: x.developer,
      mintRevoked: x.assessment?.mintAuthorityRevoked,
      freezeRevoked: x.assessment?.freezeAuthorityRevoked,
      asOf: x.assessment?.evaluatedAt,
      error: x.error,
    }))
    .sort((a: any, b: any) => (b[sort] ?? -1) - (a[sort] ?? -1));
  return (
    <section>
      <h2>Compare up to five tokens</h2>
      <form
        className="snrow"
        onSubmit={(e) => {
          e.preventDefault();
          if (!ids.includes(value.trim()))
            set({ mint: [...ids, value.trim()] });
          edit("");
        }}
      >
        <input
          required
          pattern="[1-9A-HJ-NP-Za-km-z]{32,44}"
          placeholder="Solana mint"
          value={value}
          onChange={(e) => edit(e.target.value)}
        />
        <button disabled={ids.length >= 5}>Add</button>
        <select value={period} onChange={(e) => range(e.target.value)}>
          {["m5", "h1", "h6", "h24"].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <select value={sort} onChange={(e) => order(e.target.value)}>
          {["score", "coverage", "cap", "liquidity", "volume", "top10"].map(
            (x) => (
              <option key={x}>{x}</option>
            ),
          )}
        </select>
      </form>
      {ids.map((id) => (
        <button
          key={id}
          onClick={() => set({ mint: ids.filter((x) => x !== id) })}
        >
          {id.slice(0, 8)} ×
        </button>
      ))}
      <button onClick={() => set({ mint: ids, t: String(Date.now()) })}>
        Refresh
      </button>
      <button onClick={() => json(list)}>Save comparison</button>
      <button onClick={() => navigator.clipboard.writeText(location.href)}>
        Copy link
      </button>
      {message}
      <div className="fg-grid">
        {list.map((x) => (
          <div key={x.mint}>
            <Link to={base + "/token/" + x.mint}>{x.mint.slice(0, 10)} ↗</Link>
            <Data v={x} />
          </div>
        ))}
      </div>
    </section>
  );
}
