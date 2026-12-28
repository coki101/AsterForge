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
type LiveSession = NonNullable<
  ReturnType<typeof useLiveSessions>["data"]
>[number];
type OperationTone = "success" | "warning" | "danger" | "neutral";

function isActiveSession(session: LiveSession) {
  const status = (session.status ?? "").toLowerCase();
  return status === "running" || status === "waiting_for_confirmation";
}

function toneForSession(status: string | null | undefined): OperationTone {
  const value = (status ?? "").toLowerCase();
  if (value === "running" || value === "finished") return "success";
  if (
    value === "waiting_for_confirmation" ||
    value === "queued" ||
    value === "paused"
  )
    return "warning";
  if (value === "error" || value === "stuck") return "danger";
  return "neutral";
}

function toneForConnection(status: string): OperationTone {
  if (/connected|available|postgresql/i.test(status)) return "success";
  if (/error|unavailable|disconnected/i.test(status)) return "danger";
  if (/browser|checking|connecting|saving|loading/i.test(status)) {
    return "warning";
  }
  return "neutral";
}

function clockTime(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleTimeString(undefined, {
        hour: "2-digit",
        minute: "2-digit",
      });
}

type OperationEvent = {
  id: string;
  at: string;
  title: string;
  detail: string;
  tone: OperationTone;
};

function buildOperationEvents(history: ExecutionRecord[]): OperationEvent[] {
  return history
    .flatMap((record) => {
      const lifecycle: OperationEvent[] = [
        {
          id: record.id + ":started",
          at: record.startedAt,
          title: copyText.executionStarted,
          detail: record.name + " · " + record.kind,
          tone: "neutral",
        },
      ];
      const recorded = (record.events ?? []).map(
        (event, index): OperationEvent => {
          const status = event.status.toLowerCase();
          const tone: OperationTone = /fail|error/.test(status)
            ? "danger"
            : /complete|finish|success/.test(status)
              ? "success"
              : /wait|queue|approv/.test(status)
                ? "warning"
                : "neutral";
          return {
            id: record.id + ":event:" + index,
            at: event.at,
            title: event.node + " · " + event.status,
            detail: record.name + " · " + record.kind,
            tone,
          };
        },
      );
      if (record.finishedAt) {
        lifecycle.push({
          id: record.id + ":finished",
          at: record.finishedAt,
          title: copyText.execution + " " + record.status.toLowerCase(),
          detail: record.name + " · " + record.kind,
          tone:
            record.status === "Completed"
              ? "success"
              : record.status === "Failed"
                ? "danger"
                : "warning",
        });
      }
      return [...lifecycle, ...recorded];
    })
    .filter((event) => Number.isFinite(Date.parse(event.at)))
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .slice(0, 10);
}

function HealthItem({
  label,
  value,
  detail,
  tone,
}: {
  label: string;
  value: string;
  detail: string;
  tone: OperationTone;
}) {
  return (
    <div className="af-ops-health-item">
      <span className={"af-ops-dot af-ops-dot--" + tone} aria-hidden="true" />
      <div>
        <span className="af-ops-health-label">{label}</span>
        <strong>{value}</strong>
        <small>{detail}</small>
      </div>
    </div>
  );
}

function OperationsPanel({
  sessions,
  sessionsAvailable,
  sessionsLoading,
  sessionsError,
  ollamaStatus,
  modelCount,
  defaultModel,
  storage,
  activeSessions,
  events,
}: {
  sessions: LiveSession[];
  sessionsAvailable: boolean;
  sessionsLoading: boolean;
  sessionsError: boolean;
  ollamaStatus: string;
  modelCount: number | null;
  defaultModel: string | null;
  storage: string;
  activeSessions: LiveSession[];
  events: OperationEvent[];
}) {
  const serverStatus = !sessionsAvailable
    ? "Local backend required"
    : sessionsError
      ? "Unavailable"
      : sessionsLoading
        ? "Checking"
        : "Connected";
  const workspaceStatus = storage.startsWith("PostgreSQL")
    ? "Connected"
    : storage.startsWith("Browser-only")
      ? "Browser storage"
      : storage.startsWith("Storage error")
        ? "Error"
        : storage.startsWith("Saving")
          ? "Saving"
          : "Checking";
  const liveReady = sessionsAvailable && !sessionsError && !sessionsLoading;

  return (
    <section className="af-ops" aria-label={copyText.operationsCenter}>
      <div className="af-ops-heading">
        <div>
          <p className="af-ops-eyebrow">{copyText.commandCenterEyebrow}</p>
          <h2>{copyText.liveOperations}</h2>
          <p className="af-ops-subtitle">
            {copyText.runtimeTelemetryActiveSessionsAndExecutionEvents}
          </p>
        </div>
        <div
          className={"af-ops-live" + (liveReady ? " is-live" : "")}
          role="status"
        >
          <span aria-hidden="true" />
          {liveReady
            ? copyText.liveTelemetry
            : sessionsError
              ? copyText.runtimeOffline
              : !sessionsAvailable
                ? copyText.localRuntimeRequired
                : copyText.connecting}
        </div>
      </div>

      <div className="af-ops-health">
        <HealthItem
          label={copyText.agentServerLabel}
          value={serverStatus}
          detail={
            sessionsAvailable
              ? copyText.sessionEndpoint
              : copyText.selectLocalRuntime
          }
          tone={toneForConnection(serverStatus)}
        />
        <HealthItem
          label={copyText.ollama}
          value={ollamaStatus}
          detail={
            modelCount === null
              ? copyText.modelCatalogueUnavailable
              : modelCount + copyText.installedModels
          }
          tone={toneForConnection(ollamaStatus)}
        />
        <HealthItem
          label={copyText.workspace.toUpperCase()}
          value={workspaceStatus}
          detail={storage}
          tone={toneForConnection(workspaceStatus)}
        />
        <HealthItem
          label={copyText.defaultModelLabel}
          value={defaultModel ?? "Not selected"}
          detail={
            defaultModel
              ? copyText.ollamaDefault
              : copyText.chooseModelInSettings
          }
          tone={defaultModel ? "success" : "neutral"}
        />
      </div>

      <div className="af-ops-content">
        <section className="af-ops-panel">
          <div className="af-ops-panel-heading">
            <div>
              <span className="af-ops-section-label">
                {copyText.runtimeLabel}
              </span>
              <h3>{copyText.activeSessions}</h3>
            </div>
            <span className="af-ops-count">
              {activeSessions.length.toString().padStart(2, "0")}
            </span>
          </div>
          {!sessionsAvailable ? (
            <div className="af-ops-empty">
              <Server aria-hidden="true" />
              <strong>{copyText.localAgentServerRequired}</strong>
              <span>{copyText.liveSessionsAppearWhenRuntimeSelected}</span>
              <Link to="/app/configuration">
                {copyText.openConfigurationAction} <ArrowUpRight size={14} />
              </Link>
            </div>
          ) : sessionsLoading && sessions.length === 0 ? (
            <div className="af-ops-empty">
              <Activity aria-hidden="true" />
              <strong>{copyText.connectingToRuntime}</strong>
              <span>{copyText.checkingLatestSessionState}</span>
            </div>
          ) : sessionsError ? (
            <div className="af-ops-empty">
              <Server aria-hidden="true" />
              <strong>{copyText.runtimeUnavailable}</strong>
              <span>{copyText.sessionTelemetryCouldNotBeRetrieved}</span>
            </div>
          ) : activeSessions.length ? (
            <div className="af-ops-session-list">
              {activeSessions.slice(0, 5).map((session) => (
                <Link
                  className="af-ops-session"
                  key={session.id}
                  to={"/conversations/" + session.id}
                >
                  <span className="af-ops-session-icon">
                    <Bot size={19} aria-hidden="true" />
                  </span>
                  <span className="af-ops-session-copy">
                    <strong>{session.title || copyText.untitledSession}</strong>
                    <small>
                      {session.id.slice(0, 12)} · {copyText.updatedLabel}{" "}
                      {clockTime(session.updated)}
                    </small>
                  </span>
                  <span
                    className={
                      "af-ops-session-status af-ops-session-status--" +
                      toneForSession(session.status)
                    }
                  >
                    <i aria-hidden="true" />
                    {(session.status ?? copyText.unknown).replace(/_/g, " ")}
                  </span>
                  <ArrowUpRight
                    className="af-ops-session-arrow"
                    size={15}
                    aria-hidden="true"
                  />
                </Link>
              ))}
            </div>
          ) : (
            <div className="af-ops-empty">
              <Bot aria-hidden="true" />
              <strong>{copyText.noActiveSessions}</strong>
              <span>{copyText.startAgentToSeeRuntimeState}</span>
              <Link to="/app/agent-builder?create">
                {copyText.createAgentAction} <ArrowUpRight size={14} />
              </Link>
            </div>
          )}
          {sessions.length > 0 && (
            <p className="af-ops-footnote">
              {copyText.monitoringLatestSessions} {sessions.length}{" "}
              {copyText.sessionsRefreshInterval}
            </p>
          )}
        </section>

        <section className="af-ops-panel">
          <div className="af-ops-panel-heading">
            <div>
              <span className="af-ops-section-label">
                {copyText.eventStream}
              </span>
              <h3>{copyText.recentActivity}</h3>
            </div>
            <span className="af-ops-stream-mark">
              <Activity size={14} aria-hidden="true" /> {copyText.recorded}
            </span>
          </div>
          {events.length ? (
            <div className="af-ops-event-list" aria-live="polite">
              {events.map((event) => (
                <div className="af-ops-event" key={event.id}>
                  <span
                    className={
                      "af-ops-event-marker af-ops-event-marker--" + event.tone
                    }
                    aria-hidden="true"
                  />
                  <time dateTime={event.at}>{clockTime(event.at)}</time>
                  <div>
                    <strong>{event.title}</strong>
                    <small>{event.detail}</small>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="af-ops-empty af-ops-empty--compact">
              <Activity aria-hidden="true" />
              <strong>{copyText.noExecutionEventsRecorded}</strong>
              <span>{copyText.agentWorkflowEventsWillAppear}</span>
            </div>
          )}
          <p className="af-ops-footnote">
            {copyText.eventsFromSavedExecutionHistory}
          </p>
        </section>
      </div>
    </section>
  );
}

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
  const activeSessions = (live ?? []).filter(isActiveSession);
  const operationEvents = useMemo(
    () => buildOperationEvents(history),
    [history],
  );
  const working = history.filter(
    (r) =>
      r.kind === "agent" &&
      r.backendId === sessions.backendId &&
      live?.some((s) => s.id === r.session && isActiveSession(s)),
  );
  const cards = [
    {
      title: copyText.activeSessions,
      icon: Bot,
      value: live ? activeSessions.length : null,
      info: live ? "Running or awaiting approval" : "Runtime unavailable",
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
      <OperationsPanel
        sessions={live ?? []}
        sessionsAvailable={sessions.available}
        sessionsLoading={sessions.isLoading}
        sessionsError={sessions.isError}
        ollamaStatus={ollama.status}
        modelCount={ollama.data?.models.length ?? null}
        defaultModel={ollama.data?.defaultModel ?? null}
        storage={storage}
        activeSessions={activeSessions}
        events={operationEvents}
      />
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
