import { copyText } from "#/asterforge/messages";
import type { CSSProperties } from "react";
import { useEffect, useState, useMemo } from "react";
import { Link } from "react-router";
import { arc, line, pie } from "d3-shape";
import {
  Activity,
  Bot,
  CircleCheck,
  Clock3,
  Plus,
  ArrowUpRight,
  ChartColumn,
  History,
  MessagesSquare,
  Workflow,
  Server,
  Library,
} from "./icons";
import { analytics, outcomes, type Period, periods } from "./analytics";
import { useExecutions, type ExecutionRecord } from "./execution-history";
import {
  usePersistentState,
  useStorageStatus,
  useDashboardRefresh,
} from "./use-persistent-state";
import { SessionList, useLiveSessions } from "./live-sessions";
import { useOllama } from "./use-ollama";
import type { AgentRecord, FlowRecord } from "./workspace-data";

const timeFormat = { hour: "2-digit", minute: "2-digit" } as const;
const dayFormat = { month: "short", day: "numeric" } as const;
const quick = [
  ["Start Neural Chat", "neural-chat", MessagesSquare],
  ["Create Agent", "agent-builder?create", Bot],
  ["Create Workflow", "ai-flows?create", Workflow],
  ["View Infrastructure", "infrastructure", Server],
  ["Open Library", "library", Library],
] as const;
const colors = [
  "var(--series-0)",
  "var(--series-1)",
  "var(--series-2)",
  "var(--series-3)",
  "var(--series-4)",
  "var(--series-5)",
  "var(--series-6)",
];
const states = [
  ...outcomes,
  "Running",
  "Session started",
  "Interrupted",
  "Queued",
];
const stamp = (d: string) =>
  new Date(d).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
type Data = ReturnType<typeof analytics>;
const runKinds = ["agent", "workflow"] as const;

function ActivityChart({ data, hourly }: { data: Data; hourly: boolean }) {
  const [hidden, hide] = useState<number[]>([]);
  const [hover, show] = useState<number | null>(null);
  const visible = (i: number) => !hidden.includes(i);
  const peak = Math.max(
    1,
    ...data.buckets.map((b) =>
      b.counts.reduce((sum, c, i) => sum + (visible(i) ? c : 0), 0),
    ),
  );
  const active = hover === null ? undefined : data.buckets[hover];
  return (
    <>
      <div className="legend">
        {outcomes.map((s, i) => (
          <button
            type="button"
            key={s}
            aria-pressed={visible(i)}
            onClick={() =>
              hide(visible(i) ? [...hidden, i] : hidden.filter((h) => h !== i))
            }
          >
            <i style={{ "--series": colors[i] } as CSSProperties} />
            {s}
          </button>
        ))}
      </div>
      <div className="plot" onMouseLeave={() => show(null)}>
        <div className="axis">
          <span>{peak}</span>
          <span>{peak > 1 ? Math.floor(peak / 2) : ""}</span>
          <span>0</span>
        </div>
        {data.buckets.map((b, j) => {
          const label = new Date(b.time).toLocaleString(
            undefined,
            hourly ? timeFormat : dayFormat,
          );
          return (
            <button
              type="button"
              key={b.time}
              aria-label={
                label +
                " " +
                outcomes.map((s, i) => s + " " + b.counts[i]).join(", ")
              }
              onMouseEnter={() => show(j)}
              onFocus={() => show(j)}
              onBlur={() => show(null)}
              onClick={() => show(j)}
            >
              {b.counts.map((v, i) => (
                <span
                  key={outcomes[i]}
                  style={
                    {
                      "--bar-height": (visible(i) ? (100 * v) / peak : 0) + "%",
                      "--series": colors[i],
                    } as CSSProperties
                  }
                />
              ))}
              {[
                0,
                Math.floor(data.buckets.length / 2),
                data.buckets.length - 1,
              ].includes(j) && <small>{label}</small>}
            </button>
          );
        })}
        {active && (
          <div className="tip" role="tooltip">
            {stamp(new Date(active.time).toISOString())}
            {outcomes.map(
              (s, i) =>
                visible(i) && (
                  <div key={s}>
                    {s} · {active.counts[i]}
                  </div>
                ),
            )}
          </div>
        )}
      </div>
    </>
  );
}
function StatusChart({ runs }: { runs: ExecutionRecord[] }) {
  const [filter, set] = useState("");
  const items = Array.from(
    new Set<string>([...states, ...runs.map((r) => r.status)]),
  )
    .map((label, i) => ({
      label,
      value: runs.filter((r) => r.status === label).length,
      color: colors[i % colors.length],
    }))
    .filter((x) => x.value);
  const slices = pie<(typeof items)[number]>()
    .sort(null)
    .value((x) => x.value)(items);
  const draw = arc<(typeof slices)[number]>()
    .innerRadius(42)
    .outerRadius(54)
    .cornerRadius(3)
    .padAngle(0.028);
  return (
    <>
      <div className="distribution">
        <svg viewBox="-58 -58 116 116" aria-label={copyText.totalExecutions}>
          {slices.map((s) => (
            <path
              key={s.data.label}
              fill={s.data.color}
              opacity={filter && filter !== s.data.label ? 0.35 : 1}
              d={draw(s) ?? ""}
            />
          ))}
          <text textAnchor="middle" y="6" fill="currentColor">
            {runs.length}
          </text>
        </svg>
        <div>
          {items.map((x) => (
            <button
              type="button"
              key={x.label}
              aria-pressed={filter === x.label}
              onClick={() => set(x.label === filter ? "" : x.label)}
            >
              <i style={{ "--series": x.color } as CSSProperties} />
              {x.label}{" "}
              <b>
                {x.value} · {Math.round((x.value / runs.length) * 100)}%
              </b>
            </button>
          ))}
        </div>
      </div>
      {filter && (
        <div className="run-list">
          {runs
            .filter((r) => r.status === filter)
            .map((r) => (
              <Run key={r.id} run={r} />
            ))}
        </div>
      )}
    </>
  );
}
function Run({ run: r }: { run: ExecutionRecord }) {
  return (
    <details>
      <summary>
        {r.name} · {r.status}
        <small>{stamp(r.finishedAt || r.startedAt)}</small>
      </summary>
      <p>{r.input}</p>
      {r.events?.map((e, i) => (
        <p key={e.at + i}>
          {e.node} · {e.status} · {stamp(e.at)}
        </p>
      ))}
      <pre>{r.result || r.error || r.id}</pre>
      <Link to="/app/command-center">{copyText.commandCenter}</Link>
    </details>
  );
}
function Trend({ values }: { values: (number | null)[] }) {
  const series = values.filter((v): v is number => v !== null);
  if (series.length < 2) return null;
  const max = Math.max(...series, 1);
  const path = line<number | null>()
    .defined((v) => v !== null)
    .x((_, i) => (i * 80) / (values.length - 1))
    .y((v) => 23 - (21 * (v ?? 0)) / max);
  return (
    <svg width="82" height="26" aria-hidden>
      <path
        d={path(values) ?? ""}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      />
    </svg>
  );
}
function Performance({ data, agents }: { data: Data; agents: AgentRecord[] }) {
  const by = (rows: string[]) =>
    Array.from(new Set(rows)).map((k) => (
      <div key={k}>
        {k}{" "}
        <progress
          max={rows.length}
          value={rows.filter((v) => v === k).length}
        />{" "}
        {rows.filter((v) => v === k).length}
      </div>
    ));
  return (
    <details className="performance">
      <summary>{copyText.performanceByAgentAndWorkflow}</summary>
      {runKinds.map((kind) => (
        <div key={kind}>
          {by(
            data.runs
              .filter((r) => r.kind === kind)
              .map((r) => kind + " · " + r.name),
          )}
        </div>
      ))}
      {agents.length > 0 && (
        <>
          <h3>{copyText.configuredModels}</h3>
          {by(agents.map((a) => a.model))}
        </>
      )}
      {data.buckets.filter((b) => b.seconds !== null).length > 1 && (
        <div>
          {copyText.meanDurationAcrossIntervalsS}{" "}
          <Trend values={data.buckets.map((b) => b.seconds)} />
        </div>
      )}
    </details>
  );
}
export function HomeView() {
  const [records] = useExecutions();
  const [agents] = usePersistentState<AgentRecord[]>("asterforge:agents", []);
  const [flows] = usePersistentState<FlowRecord[]>("asterforge:flows", []);
  const storage = useStorageStatus();
  useDashboardRefresh();
  const ollama = useOllama();
  const sessions = useLiveSessions();
  const [period, choose] = useState<Period>("7D");
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);
  const data = useMemo(
    () => analytics(records, period, now),
    [records, period, now],
  );
  useEffect(() => {
    tick(Date.now());
  }, [records]);
  const { current, previous, runs, buckets, history } = data;
  const ready = /^(Browser|PostgreSQL|Saving)/.test(storage);
  const notice = ready
    ? ""
    : storage.startsWith("Storage error")
      ? "Connection error · check workspace access"
      : "Loading workspace…";
  const live =
    sessions.available && sessions.isSuccess ? sessions.data : undefined;
  const working = history.filter(
    (r) =>
      r.kind === "agent" &&
      r.backendId === sessions.backendId &&
      live?.some((s) => s.id === r.session && s.status === "running"),
  );
  const cards = [
    {
      title: "Active agents",
      icon: Bot,
      value: live ? new Set(working.map((r) => r.resourceId)).size : null,
      info: live ? "In latest 20 sessions" : "Runtime unavailable",
    },
    {
      title: "Total executions",
      icon: Activity,
      value: current.total,
      old: previous.total,
      info: "Unique runs",
      field: "total",
    },
    {
      title: "Success rate",
      icon: CircleCheck,
      value: current.rate,
      old: previous.rate,
      info: "Completed vs. failed",
      field: "rate",
    },
    {
      title: "Avg. execution time",
      icon: Clock3,
      value: current.seconds,
      old: previous.seconds,
      info: "Successful runs",
      field: "seconds",
    },
  ] as const;
  const empty = (
    <div className="dash-empty">
      <ChartColumn />
      {notice || copyText.noExecutionsInThisPeriod}
      <Link to={notice ? "/app/configuration" : "/app/ai-flows"}>
        {notice ? copyText.workspaceSettings : copyText.openAiFlows}{" "}
        <ArrowUpRight size={14} />
      </Link>
    </div>
  );
  return (
    <div className="analytics">
      <header>
        <div>
          <h1>{copyText.welcomeBack}</h1>
          <p role="status">{notice || storage}</p>
        </div>
        <div className="dash-actions">
          <select
            aria-label={copyText.period}
            value={period}
            onChange={(e) => choose(e.target.value as Period)}
          >
            {Object.keys(periods).map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
          <Link to="/app/neural-chat">
            <MessagesSquare size={16} />
            {copyText.openNeuralChat}
          </Link>
          <Link to="/app/ai-flows?create">
            <Workflow size={16} />
            {copyText.newWorkflow}
          </Link>
          <Link to="/app/agent-builder?create">
            <Plus size={16} />
            {copyText.createAgent}
          </Link>
        </div>
      </header>
      <div className="kpis">
        {cards.map(({ icon: Icon, ...c }, i) => {
          const change =
            ready && "old" in c && c.old && c.value !== null
              ? (100 * (c.value - c.old)) / c.old
              : null;
          return (
            <section key={c.title}>
              <h2>
                <Icon color={colors[[3, 4, 0, 2][i]]} />
                {c.title}
              </h2>
              <div>
                <strong>
                  {!ready || c.value === null
                    ? "—"
                    : i === 2
                      ? c.value.toFixed(1) + "%"
                      : i === 3
                        ? c.value.toFixed(2) + copyText.s
                        : c.value}
                </strong>
                {ready &&
                  "field" in c &&
                  buckets.filter((b) => b.total).length > 1 && (
                    <Trend values={buckets.map((b) => b[c.field])} />
                  )}
              </div>
              <small>
                {change === null
                  ? c.info
                  : (change > 0 ? "↑ " : change < 0 ? "↓ " : "") +
                    Math.abs(change).toFixed(1) +
                    copyText.vsPriorPeriod}
              </small>
            </section>
          );
        })}
      </div>
      <div className="dash-grid">
        <section>
          <h2>
            <Activity />
            {copyText.executionActivity}
          </h2>
          <p>
            {copyText.byStartTime} {new Date(data.start).toLocaleDateString()} –{" "}
            {new Date(now).toLocaleDateString()}
          </p>
          {ready && runs.length ? (
            <ActivityChart key={period} data={data} hourly={period === "24H"} />
          ) : (
            empty
          )}
        </section>
        <section>
          <h2>
            <ChartColumn />
            {copyText.executionStatus}
          </h2>
          <p>{copyText.lastRecordedStateSelectToInspect}</p>
          {ready && runs.length ? (
            <StatusChart key={period} runs={runs} />
          ) : (
            empty
          )}
        </section>
      </div>
      <div className="dash-grid lists">
        <section>
          <h2>
            <Bot />
            {copyText.yourAgents}{" "}
            <Link to="/app/agent-builder">{copyText.manage}</Link>
          </h2>
          <div className="run-list">
            {ready && agents.length ? (
              agents.map((a) => {
                const job = working.find((r) => r.resourceId === a.id);
                const last = history.find(
                  (r) => r.kind === "agent" && r.resourceId === a.id,
                );
                return (
                  <Link
                    key={a.id}
                    to={"/app/agent-builder?agent=" + encodeURIComponent(a.id)}
                  >
                    <b>{a.name}</b> · {job ? copyText.running : a.status}
                    <small>
                      {a.category} · {a.model}{" "}
                      {last && " · " + stamp(last.finishedAt || last.startedAt)}
                    </small>
                    {job?.input}
                  </Link>
                );
              })
            ) : (
              <Link to="/app/agent-builder?create">
                {notice || copyText.createYourFirstAgent}{" "}
                <ArrowUpRight size={16} />
              </Link>
            )}
          </div>
        </section>
        <section>
          <h2>
            <History />
            {copyText.recentActivity}
          </h2>
          <div className="run-list">
            {ready && history.length ? (
              [...history]
                .sort(
                  (a, b) =>
                    Date.parse(b.finishedAt || b.startedAt) -
                    Date.parse(a.finishedAt || a.startedAt),
                )
                .slice(0, 10)
                .map((r) => <Run key={r.id} run={r} />)
            ) : (
              <p>{notice || copyText.runAnAgentOrWorkflowToSeeItsResults}</p>
            )}
          </div>
        </section>
      </div>
      {ready && runs.length > 1 && <Performance data={data} agents={agents} />}
      <nav aria-label={copyText.quickActions}>
        {quick.map(([name, path, Icon]) => (
          <Link key={path} to={"/app/" + path}>
            <Icon />
            {name}
          </Link>
        ))}
      </nav>
      <section className="system">
        <h2>
          <Server />
          {copyText.systemOverview}
        </h2>
        <div>
          {[
            [copyText.savedAgents, ready ? agents.length : null],
            [copyText.recordedExecutions, ready ? history.length : null],
            [copyText.savedWorkflows, ready ? flows.length : null],
            [copyText.availableModels, ollama.data?.models.length],
            [copyText.ollama3, ollama.status],
            [
              copyText.openhands,
              live
                ? copyText.connected
                : sessions.isLoading
                  ? copyText.checking
                  : copyText.unavailableAlt,
            ],
          ].map(([label, value]) => (
            <span key={label}>
              {label}
              <b>{value ?? "—"}</b>
            </span>
          ))}
        </div>
      </section>
      <SessionList query={sessions} />
    </div>
  );
}
