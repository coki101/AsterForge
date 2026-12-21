import React, { useEffect, useRef, useState } from "react";
import {
  Boxes,
  Radio,
  CheckCircle2,
  TriangleAlert,
  Timer,
  Plug,
  ArrowUpRight,
  Activity,
} from "lucide-react";
import { href, date, options } from "./library";
import { api } from "./remote";
import mark from "./mark.svg";
export function Core({ active, agents, services }) {
  const ref = useRef(),
    [pause, P] = useState(false);
  useEffect(() => {
    const el = ref.current,
      reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false,
      dispose,
      dead = false;
    const sync = async () => {
      if (!visible || document.hidden || pause) {
        dispose?.();
        dispose = null;
        return;
      }
      try {
        const { mount } = await import("./core");
        if (!dead && !dispose && visible && !document.hidden)
          dispose = mount(el, reduce);
      } catch {}
    };
    const observer = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      sync();
    });
    observer.observe(el);
    document.addEventListener("visibilitychange", sync);
    return () => {
      dead = true;
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
      dispose?.();
    };
  }, [pause]);
  return (
    <div className="machine">
      <div
        className="engine"
        ref={ref}
        data-running={active > 0}
        data-agents={agents}
        data-services={services}
      >
        <img src={mark} alt="Aster Core" />
      </div>
      <button onClick={() => P(!pause)}>{pause ? "Resume" : "Pause"}</button>
    </div>
  );
}
const terminal = ["completed", "failed", "cancelled"];
function Chart({ tick }) {
  const [period, P] = useState("24 hours"),
    [start, S] = useState(""),
    [end, E] = useState(""),
    [rows, R] = useState(null),
    [error, X] = useState("");
  const custom = period === "Custom";
  const [range, G] = useState([]);
  useEffect(() => {
    let alive = true;
    const to = custom ? new Date(end).getTime() : Date.now(),
      from = custom
        ? new Date(start).getTime()
        : to - 86400000 * { "24 hours": 1, "7 days": 7, "30 days": 30 }[period];
    if (!(to > from && to - from <= 366 * 86400000)) {
      X("Choose a local time range of up to 366 days.");
      return;
    }
    X("");
    G([from, to]);
    api("/command/activity", { start: from, end: to })
      .then((r) => alive && R(r))
      .catch((e) => alive && X(e.message));
    return () => {
      alive = false;
    };
  }, [period, start, end, tick]);
  const buckets = Array.from({ length: 12 }, (_, i) =>
    terminal.map(
      (s) => rows?.find((r) => r.status === s && r.bucket === i)?.n || 0,
    ),
  );
  const total = (a) => a.reduce((x, y) => x + y, 0);
  const max = Math.max(1, ...buckets.map(total));
  const peak = Math.max(1, ...(rows || []).map((r) => Number(r.seconds)));
  const time = (i) => range[0] + ((range[1] - range[0]) * i) / 12;
  return (
    <section className="card chart">
      <div className="between">
        <h2>Mission activity</h2>
        <select
          aria-label="Period"
          value={period}
          onChange={(e) => P(e.target.value)}
        >
          {options(["24 hours", "7 days", "30 days", "Custom"])}
        </select>
      </div>
      {custom && (
        <div className="row">
          <label>
            From
            <input
              type="datetime-local"
              value={start}
              onChange={(e) => S(e.target.value)}
            />
          </label>
          <label>
            Until
            <input
              type="datetime-local"
              value={end}
              onChange={(e) => E(e.target.value)}
            />
          </label>
        </div>
      )}
      {error ? (
        <p role="alert">{error}</p>
      ) : !rows ? (
        <div className="skeleton" />
      ) : (
        <>
          <div className="row keys">
            {terminal.map((s, i) => (
              <span key={s}>
                {s} · {total(buckets.map((b) => b[i]))}
              </span>
            ))}
          </div>
          <svg
            role="img"
            aria-label="Mission outcomes by creation time"
            viewBox="0 0 600 136"
            width="100%"
          >
            {[8, 38, 68, 98, 128].map((y) => (
              <path
                key={y}
                d={"M0 " + y + "h600"}
                stroke="#26353b"
                strokeDasharray="3 5"
              />
            ))}
            {buckets.map((b, i) => (
              <g key={i}>
                <title>
                  {date(time(i))} · {b.join(" / ")}
                </title>
                {b.map((n, j) => (
                  <rect
                    key={j}
                    rx="2"
                    x={i * 50 + 10}
                    y={128 - (total(b.slice(0, j + 1)) * 120) / max}
                    width={30}
                    height={(n * 120) / max}
                    fill={["#54f5b0", "#ff847d", "#9bafff"][j]}
                  />
                ))}
              </g>
            ))}
            {!rows.length && (
              <text x="300" y="77" textAnchor="middle" fill="#b3c0c6">
                No finished missions in this range
              </text>
            )}
          </svg>
          <div className="between">
            <small>{date(time(0))}</small>
            <small>{date(time(12))}</small>
          </div>
          <details>
            <summary>
              Mean duration · {Intl.DateTimeFormat().resolvedOptions().timeZone}
            </summary>
            {rows.length
              ? rows.map((r) => (
                  <p key={r.bucket + r.status}>
                    {r.seconds != null && (
                      <meter
                        aria-label="Average seconds"
                        max={peak}
                        value={Number(r.seconds)}
                      />
                    )}{" "}
                    {date(time(r.bucket))} · {r.n} {r.status} ·{" "}
                    {r.seconds == null ? "Not started" : r.seconds + " s"}
                  </p>
                ))
              : "No samples"}
          </details>
        </>
      )}
    </section>
  );
}
export function Events({ rows, read }) {
  return rows.map((e) => (
    <div className="event" key={e.seq}>
      <Activity />
      <a onClick={() => read?.(e.seq)} href={href(e.destination)}>
        {e.label}
        <small>
          {date(e.at)} · {e.category}
        </small>
      </a>
      {read && !e.seen && (
        <button onClick={() => read(e.seq)}>Mark read</button>
      )}
    </div>
  ));
}
export function Overview({ data, count, tick }) {
  const t = data.totals;
  return (
    <>
      <div className="metrics">
        {[
          [Boxes, "Total agents", t.agents, "agents"],
          [Radio, "Active missions", t.active, "missions"],
          [CheckCircle2, "Completed missions", t.completed, "history"],
          [TriangleAlert, "Failed missions", t.failed, "history"],
          [Timer, "Scheduled automations", t.scheduled, "plans"],
          [Plug, "Available integrations", count ?? "…", "integrations"],
        ].map(([Icon, name, n, p]) => (
          <a href={href(p)} key={name}>
            <Icon />
            <b>{n}</b>
            {name}
          </a>
        ))}
      </div>
      <div className="split">
        <section className="card core">
          <small>01 / System overview</small>
          <h2>ASTER CORE</h2>
          <Core active={t.active} agents={t.agents} services={count} />
          <div className="tele">
            <small>
              {navigator.onLine ? "● API online" : "Offline · last snapshot"}
            </small>
            <small>{t.agents} configured</small>
            <small>{t.active} active</small>
            <small>{count ?? "…"} integrations</small>
          </div>
          <p>
            {data.recent[0]?.label} · {date(data.recent[0]?.at)}
          </p>
        </section>
        <div className="stack">
          {!t.agents && (
            <section className="card intro">
              <small>Get started</small>
              <h2>Your intelligence network starts here.</h2>
              <a className="btn primary" href={href("create")}>
                CREATE YOUR FIRST AGENT <ArrowUpRight />
              </a>
            </section>
          )}
          <section className="card">
            <div className="between">
              <h2>Recent activity</h2>
              <a href={href("notifications")}>View all ↗</a>
            </div>
            <Events rows={data.recent.slice(0, t.agents ? 6 : 3)} />
          </section>
        </div>
      </div>
      <Chart tick={tick} />
    </>
  );
}
