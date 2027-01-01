import { useState, useRef } from "react";
import { Link } from "react-router";
import { api } from "../core-client";
export default function Graph({ r }: { r: any }) {
  const [selected, pick] = useState(
      new URLSearchParams(location.search).get("node") || "",
    ),
    [search, set] = useState(""),
    [extra, add] = useState<any[]>([]),
    [kind, filter] = useState("all"),
    [hide, toggle] = useState(false),
    [hours, range] = useState(0),
    [message, msg] = useState("");
  const [zoom, z] = useState(1),
    [pan, move] = useState([0, 0]),
    drag = useRef<number[] | null>(null),
    svg = useRef<SVGSVGElement>(null);
  const edges = [
    ...new Map(
      [...(r.relationships || []), ...extra].map((e: any) => [
        [e.signature, e.from, e.to, e.raw, e.mint].join("/"),
        e,
      ]),
    ).values(),
  ].filter(
    (e) =>
      (kind === "all" || e.mint === kind) &&
      (!hours || Date.now() / 1000 - e.time < hours * 3600),
  );
  const holders = new Map<string, any>(
    (r.holders || []).map((x: any) => [x.owner, x]),
  );
  const pool = (id: string) =>
    holders.get(id)?.infrastructure ||
    r.pools?.some((x: any) => x.pairAddress === id) ||
    id === r.launch?.curve;
  const ids = [
    ...new Set<string>([
      ...holders.keys(),
      ...edges.flatMap((x) => [x.from, x.to]),
    ]),
  ].filter(
    (id) => !(hide && (pool(id) || holders.get(id)?.role === "Off-curve")),
  );
  const pos = (id: string) => {
    const i = ids.indexOf(id),
      a = i * 2.4,
      d = 185 * Math.sqrt((i + 0.5) / ids.length);
    return [330 + 1.44 * d * Math.cos(a), 222 + d * Math.sin(a)];
  };
  const links = edges.filter((x) => x.from === selected || x.to === selected);
  const h = holders.get(selected);
  const group = r.clusters?.find((x: any) => x.members.includes(selected));
  return (
    <>
      <div className="snrow">
        <input
          placeholder="Find address"
          value={search}
          onChange={(e) => {
            set(e.target.value);
            pick(ids.find((id) => id.includes(e.target.value)) || "");
          }}
        />
        <button onClick={() => z(Math.min(6, zoom * 1.3))}>+</button>
        <button onClick={() => z(Math.max(0.4, zoom / 1.3))}>−</button>
        <button
          onClick={() => {
            z(1);
            move([0, 0]);
            pick("");
          }}
        >
          Reset
        </button>
        <select value={kind} onChange={(e) => filter(e.target.value)}>
          <option value="all">All transfers</option>
          <option value="SOL">SOL</option>
          {r.mint && <option value={r.mint}>Token</option>}
        </select>
        <select onChange={(e) => range(+e.target.value)}>
          <option value="0">Full sample</option>
          <option value="1">1h</option>
          <option value="24">24h</option>
          <option value="168">7d</option>
        </select>
        <button onClick={() => toggle(!hide)}>
          {hide ? "Show all" : "Hide pools & off-curve"}
        </button>
        <button
          onClick={() => {
            const a = document.createElement("a");
            a.href =
              "data:image/svg+xml;charset=utf-8," +
              encodeURIComponent(
                new XMLSerializer().serializeToString(svg.current!),
              );
            a.download = "sentinel.svg";
            a.click();
          }}
        >
          Save SVG
        </button>
      </div>
      <svg
        ref={svg}
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 660 450"
        style={{
          width: "100%",
          maxHeight: 510,
          background: "#0b1020",
          touchAction: "none",
        }}
        onPointerDown={(e) => {
          drag.current = [e.clientX, e.clientY, ...pan];
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (d && e.buttons) {
            const scale = 660 / e.currentTarget.getBoundingClientRect().width;
            move([
              d[2] + (e.clientX - d[0]) * scale,
              d[3] + (e.clientY - d[1]) * scale,
            ]);
          }
        }}
        onPointerUp={() => (drag.current = null)}
      >
        <g
          transform={
            "translate(" +
            (pan[0] + 330) +
            " " +
            (pan[1] + 222) +
            ") scale(" +
            zoom +
            ") translate(-330 -222)"
          }
        >
          {edges.map(
            (x, i) =>
              ids.includes(x.from) &&
              ids.includes(x.to) && (
                <line
                  key={i}
                  x1={pos(x.from)[0]}
                  y1={pos(x.from)[1]}
                  x2={pos(x.to)[0]}
                  y2={pos(x.to)[1]}
                  stroke={links.includes(x) ? "#fff" : "#6685b4"}
                  strokeWidth={Math.min(
                    6,
                    edges.filter((y) => y.from === x.from && y.to === x.to)
                      .length,
                  )}
                />
              ),
          )}
          {ids.map((id) => (
            <g
              key={id}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter") pick(id);
              }}
              onClick={() => pick(id)}
              transform={"translate(" + pos(id).join(" ") + ")"}
              style={{ cursor: "pointer" }}
            >
              <title>{id}</title>
              <circle
                r={7 + Math.sqrt(holders.get(id)?.percent || 0) * 3}
                stroke={selected === id ? "white" : "#0b1020"}
                strokeWidth="2"
                fill={
                  pool(id)
                    ? "#efb363"
                    : group?.members.includes(id)
                      ? "#41e6bc"
                      : holders.has(id)
                        ? "#348bff"
                        : "#a489ff"
                }
              />
              <text fill="white" textAnchor="middle" fontSize="9" y="3">
                {id.slice(0, 5)}
              </text>
            </g>
          ))}
        </g>
      </svg>
      <p>
        {ids.length} nodes · {edges.length} sampled transfers. Blue = sampled
        owners, amber = infrastructure, violet = counterparties, green =
        connected group. Node size reflects supply. Links do not establish
        common control.
      </p>
      {selected && (
        <>
          <strong>{selected}</strong>
          <p>
            {h?.role || "Unknown"} · {h?.percent ?? "—"}% · Group sample{" "}
            {group?.samplePercent ?? "—"}%
          </p>
          <div className="snrow">
            <Link to={"/app/security/wallet/" + selected}>Wallet ↗</Link>
            <a href={"https://solscan.io/account/" + selected}>Solscan</a>
            <button onClick={() => navigator.clipboard.writeText(selected)}>
              Copy address
            </button>
            <button
              onClick={() =>
                navigator.clipboard.writeText(
                  location.origin +
                    location.pathname +
                    "?node=" +
                    selected +
                    "#Bubble%20Map",
                )
              }
            >
              Copy view
            </button>
            <button
              onClick={async () => {
                try {
                  const w = await api<any>("security/wallets/" + selected);
                  add([...extra, ...w.relationships].slice(-100));
                  msg(w.relationships.length + " sampled transfers");
                } catch (cause) {
                  const e =
                    cause instanceof Error ? cause : new Error(String(cause));
                  msg(e.message);
                }
              }}
            >
              Expand wallet
            </button>
            {message}
          </div>
          {links.map((x, i) => (
            <p key={i}>
              <a href={"https://solscan.io/tx/" + x.signature}>
                {x.from.slice(0, 8)} → {x.to.slice(0, 8)} · {x.raw} raw {x.mint}{" "}
                · slot {x.slot}
              </a>
            </p>
          ))}
        </>
      )}
    </>
  );
}
