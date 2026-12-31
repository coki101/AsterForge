import { randomUUID } from "#/utils/random-uuid";
import { useState, useEffect } from "react";
import { Link } from "react-router";
import {
  PiRobot,
  PiFolderSimple,
  PiPulse,
  PiClock,
  PiPlus,
  PiMinus,
  PiArrowsOut,
  PiArrowsIn,
  PiCaretRight,
  PiChartLine,
  PiShieldCheck,
} from "react-icons/pi";
import { team, Face } from "./team";
import { Spark, Modal } from "./demo/common";
import type { State, Entry } from "./demo/schema";
import { active } from "./demo/pools";

const positions = [
  [12, 51],
  [35, 51],
  [58, 51],
  [86, 31],
  [86, 71],
];
const curves = [
  "M120 510H350",
  "M350 510H580",
  "M580 510H655C760 510 716 310 816 310H860",
  "M580 510H655C760 510 716 710 816 710H860",
];
function drafts() {
  const results: { name: string; url: string }[] = [];
  try {
    for (const key of Object.keys(sessionStorage)
      .filter((k) => /^af-idea(:[a-f0-9-]{36})?$/.test(k))
      .reverse()) {
      const b = JSON.parse(sessionStorage.getItem(key) || "{}");
      if (typeof b?.idea === "string" && b.idea.trim())
        results.push({
          name: String(b.name || b.idea).slice(0, 32),
          url: "/app/forge/create?draft=" + (key.split(":")[1] || "local"),
        });
    }
  } catch {
    return results;
  }
  return results;
}
export function Command({
  s,
  projects = false,
}: {
  s: State;
  projects?: boolean;
}) {
  const [zoom, scale] = useState(1),
    [full, expand] = useState(false),
    [selected, select] = useState<Entry>(),
    [filter, choose] = useState("");
  const [history, record] = useState<number[][]>([]);
  const [items] = useState(drafts);
  const idea = items[0]?.name;
  const [next] = useState(randomUUID);
  const pools = s.economy.pools.filter((p) => !p.cancelled);
  const values = [
    s.paused
      ? 0
      : s.agents.filter((a) => a.status === "Active").length +
        Number(s.desk.enabled),
    pools.filter((p) => active(p) && !p.graduated).length,
    s.events.length,
    pools.filter((p) => !p.opened).length,
  ];
  const key = values.join(",");
  useEffect(() => {
    record((h) => [...h.slice(-29), key.split(",").map(Number)]);
  }, [key]);
  useEffect(() => {
    function esc(e: KeyboardEvent) {
      if (e.key === "Escape") expand(false);
    }
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);
  const events = s.events.filter((e) => !filter || e.role === filter);
  return (
    <div className="venture board">
      <div className="title row">
        <h1>{projects ? "Projects" : "Command center"}</h1>
        <Link className="right btn" to={"/app/forge/create?draft=" + next}>
          <PiPlus /> New project
        </Link>
      </div>
      {!projects && (
        <>
          <div className="stats">
            {[PiRobot, PiFolderSimple, PiPulse, PiClock].map((Icon, j) => (
              <div className="stat panel" key={j}>
                <div className="row">
                  <Icon />
                  {
                    [
                      "Active agents",
                      "Active launches",
                      "Recent events",
                      "Scheduled",
                    ][j]
                  }
                </div>
                <div className="val">
                  {values[j]}
                  {!j && <small> / {s.agents.length + 1}</small>}
                </div>
                {history.length > 1 && (
                  <div
                    className="trend"
                    style={{ color: team[[3, 0, 2, 1][j]][3] }}
                  >
                    <Spark values={history.map((v) => v[j])} />
                  </div>
                )}
              </div>
            ))}
          </div>
          <div className="middle">
            <div className={"panel map" + (full ? " expanded" : "")}>
              <div className="ph row">
                <h2>Agent workflow</h2>
                <select
                  aria-label="Filter activity by agent"
                  value={filter}
                  onChange={(e) => choose(e.target.value)}
                >
                  <option value="">All agents</option>
                  {team.map(([n, , , , role]) => (
                    <option key={role} value={role}>
                      {n}
                    </option>
                  ))}
                </select>
                <span className="right live row">
                  {s.paused ? (
                    "Paused"
                  ) : (
                    <>
                      <em />
                      Live
                    </>
                  )}
                </span>
                <button
                  aria-label="Toggle fullscreen"
                  onClick={() => expand(!full)}
                >
                  {full ? <PiArrowsIn /> : <PiArrowsOut />}
                </button>
              </div>
              <div className="dots" />
              <div className="viewport">
                <div
                  className="network"
                  style={{ width: zoom * 100 + "%", height: zoom * 100 + "%" }}
                >
                  <svg
                    className="wires"
                    viewBox="0 0 1000 1000"
                    preserveAspectRatio="none"
                    fill="none"
                    aria-hidden
                  >
                    {curves.map((d, i) => (
                      <path
                        key={d}
                        d={d}
                        vectorEffect="non-scaling-stroke"
                        stroke={team[i === 3 ? 4 : i][3]}
                        strokeWidth="1.5"
                      />
                    ))}
                  </svg>
                  {team.map(([name, task, url, color, role], j) => {
                    const agent = s.agents.find(
                      (a) => a.role === role && a.status !== "Archived",
                    );
                    const ev = s.events.find((e) => e.role === role);
                    const label =
                      j === 0
                        ? idea
                          ? "Brief saved"
                          : task
                        : s.paused
                          ? "Paused"
                          : j === 2
                            ? s.desk.enabled
                              ? ev?.title || "Ready"
                              : "Off"
                            : agent?.status === "Active"
                              ? agent.task
                              : agent?.status || "Offline";
                    return (
                      <Link
                        key={name}
                        className="node"
                        data-recent={
                          !s.paused && ev?.id === s.events[0]?.id && !!ev
                        }
                        to={"/app/" + url}
                        style={{
                          left: positions[j][0] + "%",
                          top: positions[j][1] + "%",
                          opacity: filter && filter !== role ? 0.45 : 1,
                        }}
                        title={label}
                      >
                        <Face id={j} size={94} />
                        <b style={{ color }}>{name}</b>
                        <small>{label}</small>
                      </Link>
                    );
                  })}
                </div>
              </div>
              <div className="row zoom">
                <button
                  aria-label="Zoom out"
                  onClick={() => scale(Math.max(0.8, zoom - 0.2))}
                >
                  <PiMinus />
                </button>
                <button onClick={() => scale(1)}>
                  {Math.round(zoom * 100)}%
                </button>
                <button
                  aria-label="Zoom in"
                  onClick={() => scale(Math.min(2, zoom + 0.2))}
                >
                  <PiPlus />
                </button>
              </div>
            </div>
            <div className="panel activity">
              <div className="ph row">
                <h2>Live activity</h2>
              </div>
              {events.slice(0, 5).map((e) => (
                <button className="event" key={e.id} onClick={() => select(e)}>
                  <em
                    style={{
                      background:
                        team.find((t) => t[4] === e.role)?.[3] || "#aaa",
                    }}
                  />
                  <span>
                    <b>
                      {e.agent} · {e.title}
                    </b>
                    <small>{e.detail || e.asset || e.role}</small>
                  </span>
                  <small>{Math.floor((s.time - e.at) / 60) || "<1"}m</small>
                </button>
              ))}
              {!events.length && <p>No events for this agent yet.</p>}
              <Link to="/app/activity">
                View all activity <PiCaretRight />
              </Link>
            </div>
          </div>
        </>
      )}
      <div className="panel">
        <div className="ph row">
          <h2>{projects ? "Testnet projects" : "Active projects"}</h2>
          <Link
            className="right"
            to={projects ? "/app/forge" : "/app/projects"}
          >
            {projects ? "Open The Forge" : "View projects"} <PiCaretRight />
          </Link>
        </div>
        {items.slice(0, projects ? undefined : 1).map((item) => (
          <Link className="project" key={item.url} to={item.url}>
            <span className="row">
              <b className="pulse">
                <PiPulse />
              </b>
              {item.name}
            </span>
            <span>Project brief</span>
            <span>Local draft</span>
            <span className="row">
              <Face id={0} size={33} /> PROMETHEUS
            </span>
            <PiCaretRight />
          </Link>
        ))}
        {pools
          .filter((p) => projects || (active(p) && !p.graduated))
          .slice(0, projects ? undefined : idea ? 1 : 2)
          .map((p) => (
            <Link
              className="project"
              to={"/app/launchpad?view=testnet&pool=" + p.id}
              key={p.id}
            >
              <span className="row">
                <b className="pulse">
                  <PiChartLine />
                </b>
                <span>
                  {p.c.name}
                  <small>{p.c.symbol}</small>
                </span>
              </span>
              <span className="row">
                <PiShieldCheck />
                {p.graduated
                  ? "Graduated"
                  : active(p)
                    ? "Active"
                    : p.opened
                      ? "Closed"
                      : "Scheduled"}
              </span>
              <span>{p.c.type}</span>
              <span className="row">
                <Face id={1} size={33} /> GENESIS
              </span>
              <PiCaretRight />
            </Link>
          ))}
        {!idea &&
          !pools.some((p) => projects || (active(p) && !p.graduated)) && (
            <div className="ph row">
              No active launches. Create your first project above.
            </div>
          )}
      </div>
      {selected && (
        <Modal title={selected.title} close={() => select(undefined)}>
          <p>
            {selected.agent} · {selected.role} · Testnet #{selected.id}
          </p>
          <p>{selected.detail}</p>
          <Link to="/app/activity">Activity history</Link>
        </Modal>
      )}
    </div>
  );
}
