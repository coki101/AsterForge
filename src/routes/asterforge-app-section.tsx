import { copyText } from "#/asterforge/messages";
import { randomUUID } from "#/utils/random-uuid";
import {
  useWorkspaceMetrics,
  useWorkspaceHealth,
} from "#/asterforge/use-workspace-metrics";
import { useExecutions } from "#/asterforge/execution-history";
import { LiveSessions } from "#/asterforge/live-sessions";
import { NeuralChatView } from "#/asterforge/neural-chat";
import { AgentLaunch } from "#/asterforge/agent-launch";
import { FlowEditor } from "#/asterforge/flow-editor";
import { useOllama } from "#/asterforge/use-ollama";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useActiveBackendContext } from "#/contexts/active-backend-context";
import { useBackendsHealth } from "#/hooks/query/use-backends-health";
import {
  usePersistentState,
  updateWorkspace,
  getWorkspaceValue,
  importBrowserDrafts,
} from "#/asterforge/use-persistent-state";
import { useDesktopTelemetry } from "#/asterforge/use-desktop-telemetry";
import {
  deleteLibraryFile,
  getLibraryFile,
  listLibraryFiles,
  saveLibraryFile,
  type StoredLibraryFile,
} from "#/asterforge/library-file-store";
import { Link, useLocation } from "react-router";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Bot,
  BookOpen,
  BrainCircuit,
  Check,
  CheckCircle2,
  ChevronDown,
  CircleAlert,
  Clock3,
  Code2,
  Cpu,
  Database,
  Download,
  FileText,
  Filter,
  FolderOpen,
  Layers3,
  Plus,
  Search,
  Settings2,
  Sparkles,
  Trash2,
  Workflow,
  X,
  Zap,
} from "#/asterforge/icons";
import { HomeView } from "#/asterforge/dashboard";
import {
  AFActionButton,
  AFBarChart,
  AFDemoTag,
  AFDonutChart,
  AFEmpty,
  AFField,
  AFLineChart,
  AFPageTitle,
  AFPanel,
  AFStat,
  AFStatus,
} from "#/asterforge/workspace-widgets";

import type {
  AgentRecord,
  AgentRecordFilter,
  FlowRecord,
  FlowFilter,
} from "#/asterforge/workspace-data";
const profileSymbols = [
  "Bot",
  "BrainCircuit",
  "Sparkles",
  "Workflow",
  "Code2",
] as const;

function DemoNotice({
  children = "Workspace information.",
}: {
  children?: ReactNode;
}) {
  return (
    <div className="af-ws-notice">
      <Sparkles size={15} />
      <span>{children}</span>
    </div>
  );
}
function SearchBox({
  value,
  onChange,
  placeholder = "Search",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="af-ws-search">
      <Search size={15} />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label={copyText.clearSearch}
        >
          <X size={13} />
        </button>
      )}
    </label>
  );
}
function SelectBox({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: string[];
}) {
  return (
    <label className="af-ws-select">
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
      <ChevronDown size={13} />
    </label>
  );
}
function Modal({
  title,
  children,
  onClose,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  return (
    <div
      className="af-ws-modal-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        className="af-ws-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="af-modal-title"
      >
        <header>
          <h2 id="af-modal-title">{title}</h2>
          <button onClick={onClose} aria-label={copyText.closeDialog}>
            <X size={17} />
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}
function TableEmpty({ label }: { label: string }) {
  return <div className="af-ws-table-empty">{label}</div>;
}

function WorkspaceCharts({
  data,
  error,
}: ReturnType<typeof useWorkspaceMetrics>) {
  const [period, setPeriod] = useState("7 days");
  const [today] = useState(Date.now);
  const days = period === "30 days" ? 30 : 7;
  const dates = Array.from({ length: days }, (_, i) =>
    new Date(today - (days - 1 - i) * 86400000).toISOString().slice(0, 10),
  );
  const points = dates.map(
    (day) => data?.trend.find((r) => r.day === day)?.count ?? 0,
  );
  return (
    <div className="af-ws-two-col">
      <AFPanel
        title={copyText.workspaceActivity}
        description="Recorded workspace saves per UTC day"
        action={
          <SelectBox
            label={copyText.period}
            value={period}
            onChange={setPeriod}
            options={["7 days", "30 days"]}
          />
        }
      >
        {data ? (
          <AFLineChart
            subtitle="Database activity · historical coverage begins at first saved record"
            points={points}
            labels={dates.map((d) => d.slice(5))}
          />
        ) : (
          <AFEmpty
            icon={<Activity />}
            title={copyText.notAvailable}
            description={error || "Checking database…"}
          />
        )}
      </AFPanel>
      <AFPanel
        title={copyText.executionStatus}
        description="Last observed status, not live server telemetry"
      >
        {data?.executions.length ? (
          <AFDonutChart
            title={copyText.observedRuns}
            subtitle={
              "Updated " + new Date(data.updatedAt).toLocaleTimeString()
            }
            items={data.executions.map((r, i) => ({
              label: r.status,
              value: r.count,
              color: ["#35d49a", "#48a0ff", "#8b5cf6", "#ff6a8b", "#f5b84b"][
                i % 5
              ],
            }))}
          />
        ) : (
          <AFEmpty
            icon={<Workflow />}
            title={data ? copyText.noRecordedExecutions : copyText.notAvailable}
            description={
              error || "Run an agent or workflow to populate history."
            }
          />
        )}
      </AFPanel>
    </div>
  );
}
function CommandCenterView() {
  const { data: metrics, error } = useWorkspaceMetrics();
  const [runs] = useExecutions();
  const [agents] = usePersistentState<AgentRecord[]>("asterforge:agents", []);
  const [query, setQuery] = useState(""),
    [status, setStatus] = useState("All"),
    [tab, setTab] = useState("Tasks"),
    [sort, setSort] = useState("Name A–Z");
  const visible = runs.filter(
    (r) =>
      (status === "All" || r.status === status) &&
      (r.name + " " + r.id + " " + r.kind)
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const agentList = agents
    .filter((a) =>
      (a.name + " " + a.category).toLowerCase().includes(query.toLowerCase()),
    )
    .sort((a, b) =>
      sort === "Name Z–A"
        ? b.name.localeCompare(a.name)
        : a.name.localeCompare(b.name),
    );
  return (
    <div className="af-ws-stack">
      <AFPageTitle
        eyebrow="OPERATIONS / COMMAND CENTER"
        title={copyText.commandCenter2}
        module="command-center"
        description="Monitor native live sessions and saved workspace operations."
      />
      <div className="af-ws-stats-grid af-ws-stats-grid--four">
        <AFStat
          label={copyText.savedAgents}
          value={String(agents.length)}
          detail="Workspace definitions"
          icon={<Bot />}
        />
        <AFStat
          label={copyText.recordedRuns}
          value={String(runs.length)}
          detail="Last observed"
          tone="blue"
          icon={<Activity />}
        />
        <AFStat
          label={copyText.completed}
          value={String(runs.filter((r) => r.status === "Completed").length)}
          detail="Observed completions"
          tone="green"
          icon={<CheckCircle2 />}
        />
        <AFStat
          label={copyText.failed}
          value={String(runs.filter((r) => r.status === "Failed").length)}
          detail="Observed failures"
          tone="amber"
          icon={<CircleAlert />}
        />
      </div>
      <WorkspaceCharts data={metrics} error={error} />
      <LiveSessions />
      <AFPanel
        title={copyText.agentActivityByCategory}
        description="Saved agent definitions by category"
      >
        <AFBarChart
          title={copyText.agentDefinitions}
          items={[...new Set(agents.map((a) => a.category))].map((c, i) => ({
            label: c,
            value: agents.filter((a) => a.category === c).length,
            color: ["#8b5cf6", "#48a0ff", "#35d49a", "#f5b84b"][i % 4],
          }))}
        />
      </AFPanel>
      <AFPanel
        title={copyText.operationsRegistry}
        description={
          metrics
            ? "Database updated " + new Date(metrics.updatedAt).toLocaleString()
            : error || "Workspace records"
        }
        action={
          <SelectBox
            label={copyText.view}
            value={tab}
            onChange={setTab}
            options={["Agents", "Tasks"]}
          />
        }
      >
        <div className="af-ws-toolbar">
          <SearchBox value={query} onChange={setQuery} />
          {tab === "Tasks" ? (
            <SelectBox
              label={copyText.status}
              value={status}
              onChange={setStatus}
              options={[
                "All",
                "Running",
                "Session started",
                "Completed",
                "Failed",
                "Cancelled",
                "Interrupted",
              ]}
            />
          ) : (
            <SelectBox
              label={copyText.sort}
              value={sort}
              onChange={setSort}
              options={["Name A–Z", "Name Z–A"]}
            />
          )}
        </div>
        {tab === "Agents" ? (
          <div className="af-ws-table-wrap">
            <table className="af-ws-table">
              <thead>
                <tr>
                  <th>{copyText.agent}</th>
                  <th>{copyText.category}</th>
                  <th>{copyText.state}</th>
                </tr>
              </thead>
              <tbody>
                {agentList.map((a) => (
                  <tr key={a.id}>
                    <td>{a.name}</td>
                    <td>{a.category}</td>
                    <td>{a.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!agentList.length && (
              <TableEmpty label={copyText.noAgentDefinitions} />
            )}
          </div>
        ) : (
          <div className="af-ws-table-wrap">
            <table className="af-ws-table">
              <thead>
                <tr>
                  <th>{copyText.execution}</th>
                  <th>{copyText.kind}</th>
                  <th>{copyText.lastObserved2}</th>
                  <th>{copyText.started}</th>
                  <th>{copyText.session}</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((r) => (
                  <tr key={r.id}>
                    <td>{r.name}</td>
                    <td>{r.kind}</td>
                    <td>{r.status}</td>
                    <td>{new Date(r.startedAt).toLocaleString()}</td>
                    <td>
                      {r.session ? (
                        <Link to={"/conversations/" + r.session}>
                          {copyText.open}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!visible.length && (
              <TableEmpty label={copyText.noRecordedExecutionsMatch} />
            )}
          </div>
        )}
      </AFPanel>
    </div>
  );
}

function AgentBuilderView() {
  const params = new URLSearchParams(useLocation().search);
  const ollama = useOllama();
  const [agents, setAgents] = usePersistentState(
      "asterforge:agents",
      [] as AgentRecord[],
    ),
    [query, setQuery] = useState(""),
    [filter, setFilter] = useState<AgentRecordFilter>("All"),
    [selectedId, setSelectedId] = useState<string | null>(params.get("agent")),
    [editing, setEditing] = useState(false),
    [formOpen, setFormOpen] = useState(params.has("create")),
    [draft, setDraft] = useState<AgentRecord>({
      id: "",
      name: "",
      description: "",
      category: "Research",
      model: "Not selected",
      tools: [],
      objective: "",
      instructions: "",
      icon: "Bot",
      temperature: 0.7,
      status: "Draft",
      modified: "Workspace draft",
    });
  const selected = agents.find((a) => a.id === selectedId);
  const visible = agents.filter(
    (a) =>
      (filter === "All" || a.status === filter) &&
      (a.name + " " + a.description + " " + a.category)
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const openNew = () => {
    setDraft({
      id: "",
      name: "",
      description: "",
      category: "Research",
      model: "Not selected",
      tools: [],
      objective: "",
      instructions: "",
      icon: "Bot",
      temperature: 0.7,
      status: "Draft",
      modified: "Workspace draft",
    });
    setEditing(false);
    setFormOpen(true);
  };
  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!draft.name.trim()) return;
    const item = {
      ...draft,
      id: draft.id || "AG-LOCAL-" + Date.now(),
      name: draft.name.trim(),
      modified: "Workspace draft",
    };
    setAgents((p) =>
      draft.id ? p.map((a) => (a.id === draft.id ? item : a)) : [item, ...p],
    );
    setSelectedId(item.id);
    setFormOpen(false);
  };
  const edit = () => {
    if (selected) {
      setDraft({ ...selected });
      setEditing(true);
      setFormOpen(true);
    }
  };
  const duplicate = () => {
    if (!selected) return;
    const item = {
      ...selected,
      id: "AG-LOCAL-" + randomUUID(),
      name: selected.name + " copy",
      status: "Draft" as const,
      demo: false,
      modified: "Workspace draft",
    };
    setAgents((p) => [item, ...p]);
    setSelectedId(item.id);
  };
  const remove = () => {
    if (
      !selected ||
      !window.confirm(
        "Delete this agent definition from the current local view?",
      )
    )
      return;
    setAgents((p) => p.filter((a) => a.id !== selected.id));
    setSelectedId(null);
  };
  const toggleTool = (tool: string) =>
    setDraft((p) => ({
      ...p,
      tools: p.tools.includes(tool)
        ? p.tools.filter((t) => t !== tool)
        : [...p.tools, tool],
    }));
  return (
    <div className="af-ws-stack">
      <AFPageTitle
        eyebrow="BUILD / AGENT WORKSHOP"
        title={copyText.agentBuilder}
        module="agent-builder"
        description="Draft specifications here or manage and execute real OpenHands agent profiles."
        actions={
          <>
            <Link className="af-ws-button af-ws-button--secondary" to="/agents">
              {copyText.manageLiveAgents} <ArrowUpRight size={14} />
            </Link>
            <AFActionButton variant="primary" onClick={openNew}>
              <Plus size={15} /> {copyText.newAgent}
            </AFActionButton>
          </>
        }
      />
      <DemoNotice>
        {
          copyText.definitionsUseTheConfiguredWorkspaceStorageExecuteUsingARestricted
        }
      </DemoNotice>
      <div className="af-ws-stats-grid af-ws-stats-grid--three">
        <AFStat
          label={copyText.definitionsInView}
          value={String(agents.length)}
          detail="Saved agent definitions"
          icon={<Bot />}
        />
        <AFStat
          label={copyText.readyToConfigure}
          value={String(agents.filter((a) => a.status === "Ready").length)}
          detail="No runtime execution"
          tone="green"
          icon={<CheckCircle2 />}
        />
        <AFStat
          label={copyText.drafts}
          value={String(agents.filter((a) => a.status === "Draft").length)}
          detail="Current local view"
          tone="amber"
          icon={<FileText />}
        />
      </div>
      <AFPanel
        title={copyText.agentDefinitionsByCategory}
        description="Counts from saved agent definitions."
      >
        <AFBarChart
          title={copyText.categoryDistribution}
          items={[
            {
              label: "Research",
              value: agents.filter((a) => a.category === "Research").length,
              color: "#8b5cf6",
            },
            {
              label: "Development",
              value: agents.filter((a) => a.category === "Development").length,
              color: "#48a0ff",
            },
            {
              label: "Knowledge",
              value: agents.filter((a) => a.category === "Knowledge").length,
              color: "#35d49a",
            },
            {
              label: "Automation",
              value: agents.filter((a) => a.category === "Automation").length,
              color: "#f5b84b",
            },
          ]}
        />
      </AFPanel>
      <div className="af-ws-split">
        <AFPanel
          title={copyText.agentCatalogue}
          description="Search and select a definition."
          action={<AFDemoTag>{copyText.workspaceRecords}</AFDemoTag>}
        >
          <div className="af-ws-toolbar">
            <SearchBox
              value={query}
              onChange={setQuery}
              placeholder={copyText.searchAgents}
            />
            <SelectBox
              label={copyText.status}
              value={filter}
              onChange={(v) => setFilter(v as AgentRecordFilter)}
              options={["All", "Draft", "Ready", "Paused"]}
            />
          </div>
          <div className="af-ws-agent-list">
            {visible.map((agent) => (
              <button
                key={agent.id}
                className={selectedId === agent.id ? "is-selected" : ""}
                onClick={() => setSelectedId(agent.id)}
              >
                <span className="af-ws-agent-avatar">
                  <Bot size={18} />
                </span>
                <span>
                  <b>{agent.name}</b>
                  <small>
                    {agent.category} · {agent.id}
                  </small>
                </span>
                <AFStatus
                  tone={agent.status === "Ready" ? "success" : "neutral"}
                >
                  {agent.status}
                </AFStatus>
              </button>
            ))}
            {!visible.length && (
              <TableEmpty
                label={copyText.noAgentDefinitionsMatchTheCurrentFilters}
              />
            )}
          </div>
        </AFPanel>
        <AFPanel
          title={copyText.definitionDetails}
          description="Review the selected specification."
          action={
            selected && (
              <AFDemoTag>{selected.demo ? "EXAMPLE" : "LOCAL DRAFT"}</AFDemoTag>
            )
          }
        >
          {selected ? (
            <div className="af-ws-agent-detail">
              <div className="af-ws-detail-hero">
                <img
                  className="studio-avatar"
                  src="/asterforge/studio/agent.webp"
                  alt=""
                  width="68"
                  height="68"
                />
                <div>
                  <h3>{selected.name}</h3>
                  <p>{selected.description}</p>
                </div>
              </div>
              <dl>
                <div>
                  <dt>{copyText.identifier}</dt>
                  <dd>{selected.id}</dd>
                </div>
                <div>
                  <dt>{copyText.category}</dt>
                  <dd>{selected.category}</dd>
                </div>
                <div>
                  <dt>{copyText.plannedModel}</dt>
                  <dd>{selected.model}</dd>
                </div>
                <div>
                  <dt>{copyText.visualIdentity}</dt>
                  <dd>{selected.icon || profileSymbols[0]}</dd>
                </div>
                <div>
                  <dt>{copyText.temperaturePreview}</dt>
                  <dd>{(selected.temperature ?? 0.7).toFixed(1)}</dd>
                </div>
                <div>
                  <dt>{copyText.tools}</dt>
                  <dd>{selected.tools.join(", ") || copyText.noneSelected}</dd>
                </div>
                <div>
                  <dt>{copyText.modified}</dt>
                  <dd>{selected.modified}</dd>
                </div>
              </dl>
              <div className="af-ws-detail-block">
                <b>{copyText.objective}</b>
                <p>{selected.objective || copyText.noObjectiveConfigured}</p>
              </div>
              <div className="af-ws-detail-block">
                <b>{copyText.systemInstructions}</b>
                <pre>
                  {selected.instructions || copyText.noInstructionsConfigured}
                </pre>
              </div>
              <div className="af-ws-actions af-ws-wrap">
                <AFActionButton onClick={edit}>
                  <Settings2 size={14} /> {copyText.editDefinition}
                </AFActionButton>
                <AFActionButton onClick={duplicate}>
                  <Plus size={14} /> {copyText.duplicate}
                </AFActionButton>
                <AFActionButton variant="danger" onClick={remove}>
                  <Trash2 size={14} /> {copyText.delete}
                </AFActionButton>
              </div>
              <AgentLaunch key={selected.id} agent={selected} />
            </div>
          ) : (
            <AFEmpty
              icon={<Bot />}
              title={copyText.selectAnAgent}
              description="Choose a definition from the catalogue or create a new draft."
            />
          )}
        </AFPanel>
      </div>
      {formOpen && (
        <Modal
          title={
            editing
              ? copyText.editAgentDefinition
              : copyText.createAgentDefinition
          }
          onClose={() => setFormOpen(false)}
        >
          <form className="af-ws-form" onSubmit={save}>
            <AFField label={copyText.agentName}>
              <input
                required
                value={draft.name}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, name: e.target.value }))
                }
                placeholder={copyText.eGProductResearcher}
              />
            </AFField>
            <AFField label={copyText.description}>
              <input
                value={draft.description}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, description: e.target.value }))
                }
                placeholder={copyText.whatDoesThisAgentDo}
              />
            </AFField>
            <div className="af-ws-form-grid">
              <AFField label={copyText.category}>
                <select
                  value={draft.category}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, category: e.target.value }))
                  }
                >
                  {[
                    copyText.research,
                    copyText.development,
                    copyText.knowledge,
                    copyText.automation,
                    copyText.general,
                  ].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </AFField>
              <AFField label={copyText.ollamaModel}>
                <select
                  value={draft.model}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, model: e.target.value }))
                  }
                >
                  {Array.from(
                    new Set([
                      copyText.notSelected,
                      draft.model,
                      ...(ollama.data?.models.map((m) => m.name) ?? []),
                    ]),
                  ).map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </AFField>
            </div>
            <AFField label={copyText.objective}>
              <textarea
                rows={2}
                value={draft.objective}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, objective: e.target.value }))
                }
              />
            </AFField>
            <AFField label={copyText.systemInstructions}>
              <textarea
                rows={4}
                value={draft.instructions}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, instructions: e.target.value }))
                }
                placeholder={
                  copyText.describeTheAgentsRoleConstraintsAndExpectedOutput
                }
              />
            </AFField>
            <div className="af-ws-form-grid">
              <AFField label={copyText.visualIdentity}>
                <select
                  value={draft.icon || "Bot"}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, icon: e.target.value }))
                  }
                >
                  {profileSymbols.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </AFField>
              <AFField
                label={
                  copyText.temperaturePreviewAlt +
                  (draft.temperature ?? 0.7).toFixed(1)
                }
              >
                <input
                  type="range"
                  min="0"
                  max="2"
                  step="0.1"
                  value={draft.temperature ?? 0.7}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      temperature: Number(e.target.value),
                    }))
                  }
                />
              </AFField>
            </div>
            <AFField label={copyText.plannedTools}>
              <div className="af-ws-check-grid">
                {[
                  copyText.webResearch,
                  copyText.codeAnalysis,
                  copyText.knowledgeLibrary,
                  copyText.fileAccess,
                  copyText.workflowTrigger,
                ].map((tool) => (
                  <label key={tool}>
                    <input
                      type="checkbox"
                      checked={draft.tools.includes(tool)}
                      onChange={() => toggleTool(tool)}
                    />
                    {tool}
                  </label>
                ))}
              </div>
            </AFField>
            <div className="af-ws-form-actions">
              <AFActionButton onClick={() => setFormOpen(false)}>
                {copyText.cancel}
              </AFActionButton>
              <AFActionButton type="submit" variant="primary">
                <Check size={14} /> {copyText.saveLocalDraft}
              </AFActionButton>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

function FlowsView() {
  const params = new URLSearchParams(useLocation().search);
  const [workflowHistory] = useExecutions();
  const [flows, setFlows] = usePersistentState(
      "asterforge:flows",
      [] as FlowRecord[],
    ),
    [query, setQuery] = useState(""),
    [filter, setFilter] = useState<FlowFilter>("All"),
    [sort, setSort] = useState("Name A–Z"),
    [selected, setSelected] = useState<string | null>(null),
    [formOpen, setFormOpen] = useState(params.has("create")),
    [draft, setDraft] = useState<FlowRecord>({
      id: "",
      name: "",
      description: "",
      category: "Research",
      status: "Draft",
      steps: 0,
      modified: "Workspace draft",
    });
  const visible = flows
    .filter(
      (f) =>
        (filter === "All" || f.status === filter) &&
        (f.name + " " + f.description + " " + f.category)
          .toLowerCase()
          .includes(query.toLowerCase()),
    )
    .sort((a, b) =>
      sort === "Name Z–A"
        ? b.name.localeCompare(a.name)
        : a.name.localeCompare(b.name),
    );
  const current = flows.find((f) => f.id === selected);
  const create = (e: FormEvent) => {
    e.preventDefault();
    if (!draft.name.trim()) return;
    const item = {
      ...draft,
      id: "WF-LOCAL-" + randomUUID(),
      name: draft.name.trim(),
      modified: "Workspace draft",
      demo: false,
    };
    setFlows((p) => [item, ...p]);
    setSelected(item.id);
    setFormOpen(false);
    setDraft({
      id: "",
      name: "",
      description: "",
      category: "Research",
      status: "Draft",
      steps: 0,
      modified: "Workspace draft",
    });
  };
  const remove = () => {
    if (
      !current ||
      !window.confirm("Delete this workflow draft from the current local view?")
    )
      return;
    setFlows((p) => p.filter((f) => f.id !== current.id));
    void updateWorkspace(
      "asterforge:graph:" + current.id,
      { nodes: [], edges: [] },
      { nodes: [], edges: [] },
    ).catch(() => {});
    setSelected(null);
  };
  const duplicate = () => {
    if (!current) return;
    const item = {
      ...current,
      id: "WF-LOCAL-" + randomUUID(),
      name: current.name + " copy",
      status: "Draft" as const,
      demo: false,
      modified: "Workspace draft",
    };
    void getWorkspaceValue("asterforge:graph:" + current.id, {
      nodes: [],
      edges: [],
    })
      .then((graph) =>
        updateWorkspace(
          "asterforge:graph:" + item.id,
          { nodes: [], edges: [] },
          graph,
        ),
      )
      .catch(() => {});
    setFlows((p) => [item, ...p]);
    setSelected(item.id);
  };
  return (
    <div className="af-ws-stack">
      <AFPageTitle
        eyebrow="AUTOMATION / AI FLOWS"
        title={copyText.aiFlows}
        module="ai-flows"
        description="Create and execute compatible workflows or open native automations."
        actions={
          <>
            <Link
              className="af-ws-button af-ws-button--secondary"
              to="/automations"
            >
              {copyText.openLiveAutomations} <ArrowUpRight size={14} />
            </Link>
            <AFActionButton variant="primary" onClick={() => setFormOpen(true)}>
              <Plus size={15} /> {copyText.newWorkflow2}
            </AFActionButton>
          </>
        }
      />
      <DemoNotice>
        {
          copyText.graphsUseTheConfiguredWorkspaceStorageManualWorkflowsExecuteSupported
        }
      </DemoNotice>
      <div className="af-ws-stats-grid af-ws-stats-grid--four">
        <AFStat
          label={copyText.workflows}
          value={String(flows.length)}
          detail="Saved workflow definitions"
          icon={<Workflow />}
        />
        <AFStat
          label={copyText.active}
          value={String(flows.filter((f) => f.status === "Active").length)}
          detail="No live schedules"
          tone="green"
          icon={<Activity />}
        />
        <AFStat
          label={copyText.drafts}
          value={String(flows.filter((f) => f.status === "Draft").length)}
          detail="Editable graphs"
          tone="amber"
          icon={<FileText />}
        />
        <AFStat
          label={copyText.executions}
          value={String(
            workflowHistory.filter((r) => r.kind === "workflow").length,
          )}
          detail="Recorded workflow runs"
          tone="blue"
          icon={<Zap />}
        />
      </div>
      <div className="af-ws-two-col">
        <AFPanel
          title={copyText.workflowsByStatus}
          description="Distribution of visible templates and local drafts"
        >
          <AFDonutChart
            title={copyText.workflowStatus}
            items={[
              {
                label: "Draft",
                value: flows.filter((f) => f.status === "Draft").length,
                color: "#8b5cf6",
              },
              {
                label: "Active",
                value: flows.filter((f) => f.status === "Active").length,
                color: "#35d49a",
              },
            ]}
          />
        </AFPanel>
        <AFPanel
          title={copyText.workflowCategories}
          description="Counts from the current local catalogue"
        >
          <AFBarChart
            title={copyText.categoryDistribution}
            items={[
              {
                label: "Research",
                value: flows.filter((f) => f.category === "Research").length,
                color: "#8b5cf6",
              },
              {
                label: "Knowledge",
                value: flows.filter((f) => f.category === "Knowledge").length,
                color: "#48a0ff",
              },
              {
                label: "Development",
                value: flows.filter((f) => f.category === "Development").length,
                color: "#35d49a",
              },
              {
                label: "Operations",
                value: flows.filter((f) => f.category === "Operations").length,
                color: "#f5b84b",
              },
            ]}
          />
        </AFPanel>
      </div>
      <AFPanel
        title={copyText.workflowLibrary}
        description="Filter and inspect workflow definitions."
        action={<AFDemoTag>{copyText.workspaceRecords}</AFDemoTag>}
      >
        <div className="af-ws-toolbar">
          <SearchBox
            value={query}
            onChange={setQuery}
            placeholder={copyText.searchWorkflows}
          />
          <SelectBox
            label={copyText.status}
            value={filter}
            onChange={(v) => setFilter(v as FlowFilter)}
            options={["All", "Draft", "Active"]}
          />
          <SelectBox
            label={copyText.sort}
            value={sort}
            onChange={setSort}
            options={["Name A–Z", "Name Z–A"]}
          />
        </div>
        <div className="af-ws-flow-grid">
          {visible.map((f) => (
            <button
              type="button"
              aria-pressed={selected === f.id}
              key={f.id}
              className={selected === f.id ? "is-selected" : ""}
              onClick={() => setSelected(f.id)}
            >
              <div className="af-ws-flow-card-top">
                <span>
                  <Workflow size={19} />
                </span>
                <AFStatus tone={f.status === "Active" ? "success" : "neutral"}>
                  {f.status}
                </AFStatus>
              </div>
              <b>{f.name}</b>
              <p>{f.description}</p>
              <div>
                <small>{f.category}</small>
              </div>
              <small>{f.modified}</small>
            </button>
          ))}
        </div>
        {!visible.length && (
          <AFEmpty
            icon={<Workflow />}
            title={copyText.noWorkflowsFound}
            description="Change your filters or create a workflow draft."
            action={
              <AFActionButton
                variant="primary"
                onClick={() => setFormOpen(true)}
              >
                <Plus size={14} /> {copyText.createWorkflow}
              </AFActionButton>
            }
          />
        )}
      </AFPanel>
      <div className="af-ws-two-col">
        <AFPanel
          title={copyText.selectedWorkflow}
          description="Definition overview"
        >
          {current ? (
            <div className="af-ws-agent-detail">
              <h3>{current.name}</h3>
              <p>{current.description}</p>
              <dl>
                <div>
                  <dt>{copyText.identifier}</dt>
                  <dd>{current.id}</dd>
                </div>
                <div>
                  <dt>{copyText.category}</dt>
                  <dd>{current.category}</dd>
                </div>
                <div>
                  <dt>{copyText.steps}</dt>
                  <dd>{current.steps}</dd>
                </div>
                <div>
                  <dt>{copyText.updated}</dt>
                  <dd>{current.modified}</dd>
                </div>
              </dl>
              <div className="af-ws-actions af-ws-wrap">
                <AFActionButton onClick={duplicate}>
                  <Plus size={14} /> {copyText.duplicate}
                </AFActionButton>
                <AFActionButton variant="danger" onClick={remove}>
                  <Trash2 size={14} /> {copyText.deleteDraft}
                </AFActionButton>
                <a
                  className="af-ws-button af-ws-button--primary"
                  href="#flow-editor"
                >
                  {copyText.openVisualEditor} <Zap size={14} />
                </a>
              </div>
            </div>
          ) : (
            <AFEmpty
              icon={<Workflow />}
              title={copyText.selectAWorkflow}
              description="Choose a workflow card to inspect it."
            />
          )}
        </AFPanel>
        <AFPanel
          title={copyText.executionHistory}
          description="Current session runs are shown in the visual editor."
        >
          <AFEmpty
            icon={<Clock3 />}
            title={copyText.openTheVisualEditor}
            description="Validate and execute supported nodes against the local AI gateway."
          />
        </AFPanel>
      </div>
      {current && (
        <FlowEditor
          key={current.id}
          workflowId={current.id}
          workflowName={current.name}
        />
      )}
      {formOpen && (
        <Modal
          title={copyText.createWorkflowDraft}
          onClose={() => setFormOpen(false)}
        >
          <form className="af-ws-form" onSubmit={create}>
            <AFField label={copyText.workflowName}>
              <input
                required
                value={draft.name}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, name: e.target.value }))
                }
                placeholder={copyText.eGCustomerResearchPipeline}
              />
            </AFField>
            <AFField label={copyText.description}>
              <textarea
                rows={3}
                value={draft.description}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, description: e.target.value }))
                }
              />
            </AFField>
            <AFField label={copyText.category}>
              <select
                value={draft.category}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, category: e.target.value }))
                }
              >
                {[
                  copyText.research,
                  copyText.knowledge,
                  copyText.development,
                  copyText.operations,
                  copyText.general,
                ].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </AFField>
            <div className="af-ws-form-actions">
              <AFActionButton onClick={() => setFormOpen(false)}>
                {copyText.cancel}
              </AFActionButton>
              <AFActionButton type="submit" variant="primary">
                <Check size={14} /> {copyText.saveLocalDraft}
              </AFActionButton>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

function OllamaModelInventory() {
  const { data, status, error, refresh } = useOllama();
  return (
    <div className="af-ws-stack">
      <AFStatus tone={status === "Connected" ? "success" : "warning"}>
        {status}
      </AFStatus>
      {data?.version && (
        <p>
          {copyText.ollama3} {data.version}
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="af-ws-model-list">
        {data?.models.map((m) => (
          <div key={m.name}>
            <Cpu size={15} />
            <span>{m.name}</span>
            <small>
              {m.family || copyText.unknown} · {m.parameters || "—"} ·{" "}
              {m.size == null ? "—" : (m.size / 1e9).toFixed(2) + " GB"}
            </small>
          </div>
        ))}
      </div>
      <AFActionButton onClick={() => void refresh()}>
        {copyText.refreshModelCatalogue}
      </AFActionButton>
    </div>
  );
}
function InfrastructureView() {
  const ollama = useOllama();
  const { backends, active } = useActiveBackendContext();
  const health = useBackendsHealth(backends);
  const currentHealth = health[active.backend.id];
  const telemetry = useDesktopTelemetry();
  const workspaceHealth = useWorkspaceHealth();
  const isConnected = currentHealth?.isConnected === true;
  const hasBackend = active.backend.id !== "no-backend";
  const servicesStatus = [
    {
      icon: BrainCircuit,
      name: "Ollama",
      kind: "Local model provider",
      detail: "Direct local gateway probe",
      status: ollama.status,
      tone: ollama.status === "Connected" ? "success" : "warning",
      to: "/settings/llm",
    },
    {
      icon: Bot,
      name: "OpenHands",
      kind: "Agent execution",
      detail: "Native Agent Canvas conversation and agent runtime",
      status: isConnected ? "Connected" : "Unavailable",
      tone: isConnected ? "success" : "warning",
      to: "/conversations",
    },
    {
      icon: Database,
      name: "Database",
      kind: "Persistence",
      detail: "Workspace PostgreSQL connectivity",
      status: workspaceHealth.data ? "Connected" : "Unavailable",
      tone: workspaceHealth.data ? "success" : "warning",
      to: "/settings",
    },
    {
      icon: Cpu,
      name: "AI Runtime",
      kind: "Execution environment",
      detail: "Agent Server backend and configured execution runtime",
      status: isConnected ? "Backend available" : "Unavailable",
      tone: isConnected ? "success" : "warning",
      to: "/settings",
    },
    {
      icon: Activity,
      name: "Background Services",
      kind: "Workers and automation",
      detail: "OpenHands automation interface",
      status: "Open native automation",
      tone: "info",
      to: "/automations",
    },
  ] as const;
  return (
    <div className="af-ws-stack">
      <AFPageTitle
        eyebrow="SYSTEM / RUNTIME & MODELS"
        title={copyText.infrastructure}
        module="infrastructure"
        description="Live status from the active OpenHands backend and its model catalogue."
        actions={
          <AFActionButton
            variant="primary"
            onClick={() => window.location.assign("/settings/llm")}
          >
            {copyText.configureProviders} <ArrowRight size={14} />
          </AFActionButton>
        }
      />
      <div className="af-ws-notice">
        <Activity size={15} />
        <span>
          {copyText.activeBackend} <b>{active.backend.name}</b> ·{" "}
          {active.backend.kind.toUpperCase()} ·{" "}
          {currentHealth?.isConnected === true
            ? copyText.healthCheckPassed
            : currentHealth?.isConnected === false
              ? copyText.healthCheckFailed
              : copyText.checkingConnection}
        </span>
        <AFStatus tone={isConnected ? "success" : "warning"}>
          {isConnected
            ? copyText.connected
            : hasBackend
              ? copyText.notConnected
              : copyText.noBackend}
        </AFStatus>
      </div>
      <AFPanel
        title={copyText.serviceOverview}
        description="Statuses are derived from the active backend registry and existing OpenHands routes."
      >
        <div className="af-ws-service-grid">
          {servicesStatus.map((service) => (
            <Link
              key={service.name}
              to={service.to}
              className="af-ws-service-card"
            >
              <span className="af-service-glyph">
                <service.icon size={23} />
              </span>
              <b>{service.name}</b>
              <small>{service.kind}</small>
              <AFStatus tone={service.tone}>{service.status}</AFStatus>
              <span>{service.detail}</span>
              <ArrowUpRight size={14} />
            </Link>
          ))}
        </div>
      </AFPanel>
      <div className="af-ws-two-col">
        <AFPanel
          title={copyText.ollamaModelCatalogue}
          description="Live local Ollama model catalogue."
        >
          <OllamaModelInventory />
        </AFPanel>
        <AFPanel
          title={copyText.backendHealth}
          description="Connection verification provided by the existing Agent Canvas health monitor."
        >
          <div className="af-ws-stack">
            <div className="af-ws-row">
              <span>{copyText.connection}</span>
              <AFStatus tone={isConnected ? "success" : "warning"}>
                {isConnected
                  ? copyText.healthy
                  : currentHealth?.isConnected === false
                    ? copyText.disconnected
                    : copyText.checking}
              </AFStatus>
            </div>
            <div className="af-ws-row">
              <span>{copyText.backendType}</span>
              <b>{active.backend.kind}</b>
            </div>
            <div className="af-ws-row">
              <span>{copyText.registeredBackends}</span>
              <b>{backends.length}</b>
            </div>
            {currentHealth?.lastError && (
              <p className="af-ws-inline-message" role="status">
                {currentHealth.lastError}
              </p>
            )}
            <Link
              className="af-ws-button af-ws-button--secondary"
              to="/settings"
            >
              {copyText.manageBackendAndCredentials} <ArrowRight size={14} />
            </Link>
          </div>
        </AFPanel>
      </div>
      <AFPanel
        title={copyText.workspaceBackend}
        description="Actual gateway process and database probe."
      >
        <div className="af-ws-row">
          <span>{copyText.database}</span>
          <b>{workspaceHealth.data?.database ?? copyText.notAvailable}</b>
        </div>
        <div className="af-ws-row">
          <span>{copyText.processUptime}</span>
          <b>
            {workspaceHealth.data
              ? Math.floor(workspaceHealth.data.uptimeSeconds) +
                copyText.seconds
              : copyText.notAvailable}
          </b>
        </div>
        {workspaceHealth.error && <p>{workspaceHealth.error}</p>}
      </AFPanel>
      <AFPanel
        title={copyText.systemTelemetry}
        description={
          telemetry.isDesktop
            ? "Live host and desktop-process measurements, refreshed every five seconds."
            : "Host resource metrics are available in the Electron desktop app."
        }
      >
        {telemetry.isDesktop && telemetry.data ? (
          <div className="af-ws-resource-grid">
            <div>
              <b>{copyText.cpuUtilisation}</b>
              <strong>
                {telemetry.data.cpu.percent === null
                  ? copyText.sampling
                  : telemetry.data.cpu.percent.toFixed(1) + "%"}
              </strong>
              <small>
                {telemetry.data.cpu.cores} {copyText.logicalCores}
              </small>
            </div>
            <div>
              <b>{copyText.memoryUsage}</b>
              <strong>
                {telemetry.data.memory.percent?.toFixed(1) ?? "—"}%
              </strong>
              <small>
                {(telemetry.data.memory.usedBytes / 1024 / 1024 / 1024).toFixed(
                  2,
                )}{" "}
                /{" "}
                {(
                  telemetry.data.memory.totalBytes /
                  1024 /
                  1024 /
                  1024
                ).toFixed(2)}{" "}
                {copyText.gb}
              </small>
            </div>
            <div>
              <b>{copyText.diskUsage}</b>
              <strong>
                {telemetry.data.disk
                  ? (
                      (telemetry.data.disk.usedBytes /
                        telemetry.data.disk.totalBytes) *
                      100
                    ).toFixed(1) + "%"
                  : copyText.unavailableAlt}
              </strong>
              <small>
                {telemetry.data.disk
                  ? (
                      telemetry.data.disk.freeBytes /
                      1024 /
                      1024 /
                      1024
                    ).toFixed(1) + copyText.gbFree
                  : copyText.filesystemMetricsUnavailable}
              </small>
            </div>
            <div>
              <b>{copyText.desktopProcessRss}</b>
              <strong>
                {(telemetry.data.process.rssBytes / 1024 / 1024).toFixed(0)}{" "}
                {copyText.mb}
              </strong>
              <small>
                {copyText.uptime}{" "}
                {(telemetry.data.process.uptimeSeconds / 3600).toFixed(1)}{" "}
                {copyText.hours}
              </small>
            </div>
          </div>
        ) : (
          <AFEmpty
            icon={<Activity />}
            title={
              telemetry.isDesktop
                ? copyText.collectingHostTelemetry
                : copyText.openAsterforgeDesktopForHostMetrics
            }
            description={
              telemetry.error ??
              "The web browser cannot access host CPU, memory, disk or process metrics. The Electron desktop build exposes them through a read-only IPC bridge."
            }
          />
        )}
      </AFPanel>
    </div>
  );
}

function LibraryView() {
  const [items, setItems] = usePersistentState(
      "asterforge:library",
      [] as import("#/asterforge/workspace-data").LibraryRecord[],
    ),
    [query, setQuery] = useState(""),
    [category, setCategory] = useState("All"),
    [view, setView] = useState<"Grid" | "List">("Grid"),
    [sort, setSort] = useState("Name A–Z"),
    [selected, setSelected] = useState<string | null>(null),
    [formOpen, setFormOpen] = useState(false),
    [editingId, setEditingId] = useState<string | null>(null),
    [name, setName] = useState(""),
    [kind, setKind] = useState("Documents"),
    [description, setDescription] = useState(""),
    [tagsInput, setTagsInput] = useState(""),
    [storedFiles, setStoredFiles] = useState<StoredLibraryFile[]>([]),
    [uploadError, setUploadError] = useState("");
  useEffect(() => {
    void listLibraryFiles()
      .then(setStoredFiles)
      .catch((error) =>
        setUploadError(
          error instanceof Error
            ? error.message
            : "Could not read local library storage.",
        ),
      );
  }, []);
  const uploadLibraryFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploadError("");
    for (const file of Array.from(files)) {
      try {
        await saveLibraryFile(file);
      } catch (error) {
        setUploadError(
          error instanceof Error ? error.message : "File upload failed.",
        );
      }
    }
    try {
      setStoredFiles(await listLibraryFiles());
    } catch (e) {
      setUploadError(e instanceof Error ? e.message : "File list unavailable.");
    }
  };
  const downloadStoredFile = async (id: string) => {
    try {
      const file = await getLibraryFile(id);
      if (!file) return;
      const url = URL.createObjectURL(file.blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = file.name;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setUploadError(e instanceof Error ? e.message : "Download failed.");
    }
  };
  const removeStoredFile = async (id: string) => {
    if (!window.confirm("Delete this file permanently?")) return;
    try {
      await deleteLibraryFile(id);
      setStoredFiles(await listLibraryFiles());
    } catch (e) {
      setUploadError(e instanceof Error ? e.message : "Delete failed.");
    }
  };
  const categories = [
    "All",
    "Documents",
    "Knowledge",
    "Prompts",
    "Agent Templates",
    "Workflow Templates",
    "Files",
  ];
  const visible = items
    .filter(
      (i) =>
        (category === "All" || i.category === category) &&
        (i.name + " " + i.description + " " + i.tags.join(" "))
          .toLowerCase()
          .includes(query.toLowerCase()),
    )
    .sort((a, b) =>
      sort === "Name Z–A"
        ? b.name.localeCompare(a.name)
        : a.name.localeCompare(b.name),
    );
  const current = items.find((i) => i.id === selected);
  const openAdd = () => {
    setEditingId(null);
    setName("");
    setKind("Documents");
    setDescription("");
    setTagsInput("");
    setFormOpen(true);
  };
  const openEdit = () => {
    if (!current) return;
    setEditingId(current.id);
    setName(current.name);
    setKind(current.category);
    setDescription(current.description);
    setTagsInput(current.tags.join(", "));
    setFormOpen(true);
  };
  const add = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const item = {
      id: editingId || "LIB-LOCAL-" + Date.now(),
      name: name.trim(),
      category: kind,
      description,
      tags: tagsInput
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean),
      modified: "Workspace metadata",
      demo: false,
    };
    if (editingId) {
      setItems((p) => p.map((x) => (x.id === editingId ? item : x)));
    } else {
      setItems((p) => [item, ...p]);
    }
    setSelected(item.id);
    setFormOpen(false);
    setEditingId(null);
    setName("");
    setDescription("");
    setTagsInput("");
  };
  const remove = () => {
    if (
      !current ||
      !window.confirm("Remove this item from the current local view?")
    )
      return;
    setItems((p) => p.filter((x) => x.id !== current.id));
    setSelected(null);
  };
  return (
    <div className="af-ws-stack">
      <AFPageTitle
        eyebrow="KNOWLEDGE / RESOURCE LIBRARY"
        title={copyText.library}
        module="library"
        description="Organise local references and open the real workspace file browser."
        actions={
          <>
            <Link
              className="af-ws-button af-ws-button--secondary"
              to="/conversations"
            >
              {copyText.uploadToLiveWorkspace} <ArrowUpRight size={14} />
            </Link>
            <AFActionButton variant="primary" onClick={openAdd}>
              <Plus size={15} /> {copyText.addMetadata}
            </AFActionButton>
          </>
        }
      />
      <DemoNotice>
        {
          copyText.resourcesUseTheConfiguredWorkspaceStorageIfPostgresqlIsDisabled
        }
      </DemoNotice>
      <div className="af-ws-stats-grid af-ws-stats-grid--three">
        <AFStat
          label={copyText.resourcesInView}
          value={String(items.length)}
          detail="Saved resources"
          icon={<Database />}
        />
        <AFStat
          label={copyText.categories}
          value="6"
          detail="Available resource groups"
          tone="blue"
          icon={<Layers3 />}
        />
        <AFStat
          label={copyText.storedFiles}
          value={String(storedFiles.length)}
          detail="Configured workspace storage"
          tone="amber"
          icon={<FolderOpen />}
        />
      </div>
      <AFPanel
        title={copyText.fileStorage}
        description="Upload permitted documents and images (up to 10 MB)."
      >
        <div className="af-ws-stack">
          <label className="af-ws-button af-ws-button--primary">
            <Plus size={14} /> {copyText.uploadFiles}
            <input
              type="file"
              multiple
              onChange={(e) => {
                const input = e.currentTarget;
                void uploadLibraryFiles(input.files);
                input.value = "";
              }}
              hidden
            />
          </label>
          {uploadError && (
            <p className="af-ws-inline-message" role="alert">
              {uploadError}
            </p>
          )}
          {storedFiles.length ? (
            <div className="af-ws-file-list">
              {storedFiles.map((file) => (
                <div key={file.id}>
                  <FileText size={15} />
                  <span>
                    <b>{file.name}</b>
                    <small>
                      {(file.size / 1024).toFixed(1)} {copyText.kb}{" "}
                      {file.type || copyText.unknownType}
                    </small>
                  </span>
                  <AFActionButton
                    onClick={() => void downloadStoredFile(file.id)}
                  >
                    <Download size={14} /> {copyText.download}
                  </AFActionButton>
                  <AFActionButton
                    variant="danger"
                    onClick={() => void removeStoredFile(file.id)}
                  >
                    <Trash2 size={14} /> {copyText.delete}
                  </AFActionButton>
                </div>
              ))}
            </div>
          ) : (
            <AFEmpty
              icon={<FolderOpen />}
              title={copyText.noUploadedFiles}
              description="Choose permitted documents or images to save in the workspace library."
            />
          )}
        </div>
      </AFPanel>
      <AFPanel
        title={copyText.resourceDistribution}
        description="Counts from saved resource metadata."
      >
        <AFBarChart
          title={copyText.resourcesByCategory}
          items={categories.slice(1).map((c, i) => ({
            label: c,
            value: items.filter((item) => item.category === c).length,
            color: [
              "#8b5cf6",
              "#48a0ff",
              "#35d49a",
              "#f5b84b",
              "#7e78e8",
              "#b07acb",
            ][i],
          }))}
        />
      </AFPanel>
      <div className="af-ws-library-layout">
        <AFPanel
          title={copyText.resourceCatalogue}
          description="Filter resources by category, name or tag."
        >
          <div className="af-ws-toolbar">
            <SearchBox
              value={query}
              onChange={setQuery}
              placeholder={copyText.searchLibrary}
            />
            <SelectBox
              label={copyText.sort}
              value={sort}
              onChange={setSort}
              options={["Name A–Z", "Name Z–A"]}
            />
            <div className="af-ws-view-toggle">
              <button
                className={view === "Grid" ? "is-active" : ""}
                onClick={() => setView("Grid")}
                aria-label={copyText.gridView}
              >
                <Layers3 size={15} />
              </button>
              <button
                className={view === "List" ? "is-active" : ""}
                onClick={() => setView("List")}
                aria-label={copyText.listView}
              >
                <Filter size={15} />
              </button>
            </div>
          </div>
          <div className="af-ws-category-chips">
            {categories.map((c) => (
              <button
                className={category === c ? "is-active" : ""}
                key={c}
                onClick={() => setCategory(c)}
              >
                {c}
              </button>
            ))}
          </div>
          <div
            className={
              view === "Grid" ? "af-ws-library-grid" : "af-ws-library-list"
            }
          >
            {visible.map((item) => (
              <button
                key={item.id}
                className={selected === item.id ? "is-selected" : ""}
                onClick={() => setSelected(item.id)}
              >
                <span className="af-ws-library-icon">
                  {item.category === "Documents" ? (
                    <FileText />
                  ) : item.category === "Prompts" ? (
                    <Code2 />
                  ) : item.category === "Files" ? (
                    <FolderOpen />
                  ) : (
                    <Layers3 />
                  )}
                </span>
                <span>
                  <b>{item.name}</b>
                  <small>{item.category}</small>
                  <em>{item.description}</em>
                </span>
                <small>{item.demo ? "EXAMPLE" : copyText.localDraft}</small>
              </button>
            ))}
          </div>
          {!visible.length && (
            <AFEmpty
              icon={<BookOpen />}
              title={copyText.noResourcesFound}
              description="Change the category or search query, or add a metadata draft."
            />
          )}
        </AFPanel>
        <AFPanel
          title={copyText.resourceDetails}
          description="Metadata and files use configured workspace storage. Browser-only mode is labelled in the footer."
        >
          {current ? (
            <div className="af-ws-agent-detail">
              <span className="af-ws-library-icon af-ws-library-icon--large">
                <FileText />
              </span>
              <h3>{current.name}</h3>
              <p>{current.description}</p>
              <dl>
                <div>
                  <dt>{copyText.resourceId}</dt>
                  <dd>{current.id}</dd>
                </div>
                <div>
                  <dt>{copyText.category}</dt>
                  <dd>{current.category}</dd>
                </div>
                <div>
                  <dt>{copyText.tags}</dt>
                  <dd>{current.tags.join(", ") || copyText.noTags}</dd>
                </div>
                <div>
                  <dt>{copyText.modified}</dt>
                  <dd>{current.modified}</dd>
                </div>
              </dl>
              <AFStatus tone="warning">
                {current.demo
                  ? copyText.savedResource
                  : copyText.workspaceMetadata}
              </AFStatus>
              <div className="af-ws-actions">
                <AFActionButton onClick={openEdit}>
                  <Settings2 size={14} /> {copyText.editMetadata}
                </AFActionButton>
                <AFActionButton variant="danger" onClick={remove}>
                  <Trash2 size={14} /> {copyText.remove}
                </AFActionButton>
                <AFActionButton disabled>
                  <Download size={14} /> {copyText.download}
                </AFActionButton>
              </div>
            </div>
          ) : (
            <AFEmpty
              icon={<FileText />}
              title={copyText.selectAResource}
              description="Select an item to inspect its metadata."
            />
          )}
        </AFPanel>
      </div>
      {formOpen && (
        <Modal
          title={
            editingId
              ? copyText.editResourceMetadata
              : copyText.addResourceMetadata
          }
          onClose={() => setFormOpen(false)}
        >
          <form className="af-ws-form" onSubmit={add}>
            <AFField label={copyText.resourceName}>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={copyText.resourceTitle}
              />
            </AFField>
            <AFField label={copyText.category}>
              <select value={kind} onChange={(e) => setKind(e.target.value)}>
                {categories.slice(1).map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </AFField>
            <AFField label={copyText.description}>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </AFField>
            <AFField label={copyText.tagsCommaSeparated}>
              <input
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder={copyText.eGResearchAgentReference}
              />
            </AFField>
            <div className="af-ws-feedback">
              <CircleAlert size={15} />{" "}
              {
                copyText.metadataIsSavedInConfiguredStorageProfileUploadFileContents
              }
            </div>
            <div className="af-ws-form-actions">
              <AFActionButton onClick={() => setFormOpen(false)}>
                {copyText.cancel}
              </AFActionButton>
              <AFActionButton type="submit" variant="primary">
                {editingId
                  ? copyText.updateLocalMetadata
                  : copyText.addLocalMetadata}
              </AFActionButton>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

function ConfigurationView() {
  const [workspace, setWorkspace] = usePersistentState(
      "asterforge:config:workspace",
      "AsterForge Workspace",
    ),
    [language, setLanguage] = usePersistentState(
      "asterforge:config:language",
      "English",
    ),
    [timezone, setTimezone] = usePersistentState(
      "asterforge:config:timezone",
      "Europe/Madrid",
    ),
    [density, setDensity] = usePersistentState(
      "asterforge:config:density",
      "Comfortable",
    ),
    [theme, setTheme] = usePersistentState(
      "asterforge:config:theme",
      "Dark cinematic",
    ),
    [notice, setNotice] = useState("");
  return (
    <div className="af-ws-stack">
      <AFPageTitle
        eyebrow="SYSTEM / WORKSPACE PREFERENCES"
        title={copyText.configuration}
        module="configuration"
        description="Manage AsterForge workspace preferences and open the authenticated OpenHands controls for runtime settings."
      />
      <DemoNotice>
        {
          copyText.asterforgePreferencesUseTheConfiguredWorkspaceStorageModelCredentialsAuthentication
        }
      </DemoNotice>
      <div className="af-ws-config-layout">
        <nav
          className="af-ws-config-nav"
          aria-label={copyText.configurationSections}
        >
          <a href="#general" className="is-active">
            {copyText.general}
          </a>
          <a href="#appearance">{copyText.appearance}</a>
          <a href="#ai-preferences">{copyText.aiPreferences}</a>
          <a href="#integrations">{copyText.integrations}</a>
          <a href="#advanced">{copyText.advanced}</a>
        </nav>
        <div className="af-ws-config-content">
          <AFPanel
            title={copyText.general}
            description="Name and locale preferences for this workspace."
          >
            <div id="general" className="af-ws-form">
              <AFField label={copyText.workspaceName}>
                <input
                  value={workspace}
                  onChange={(e) => setWorkspace(e.target.value)}
                />
              </AFField>
              <div className="af-ws-form-grid">
                <AFField label={copyText.language}>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                  >
                    <option>{copyText.english}</option>
                    <option>{copyText.espaOl}</option>
                    <option>{copyText.catal}</option>
                  </select>
                </AFField>
                <AFField label={copyText.timeZone}>
                  <select
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                  >
                    <option>{copyText.europeMadrid}</option>
                    <option>{copyText.utc}</option>
                    <option>{copyText.europeLondon}</option>
                    <option>{copyText.americaNewYork}</option>
                  </select>
                </AFField>
              </div>
            </div>
          </AFPanel>
          <AFPanel
            title={copyText.appearance}
            description="Visual preferences saved in workspace storage."
          >
            <div id="appearance" className="af-ws-form">
              <AFField label={copyText.theme}>
                <select
                  value={theme}
                  onChange={(e) => setTheme(e.target.value)}
                >
                  <option>{copyText.darkCinematic}</option>
                  <option>{copyText.darkHighContrast}</option>
                </select>
              </AFField>
              <AFField label={copyText.interfaceDensity}>
                <select
                  value={density}
                  onChange={(e) => setDensity(e.target.value)}
                >
                  <option>{copyText.comfortable}</option>
                  <option>{copyText.compact}</option>
                </select>
              </AFField>
              <div className="af-ws-theme-preview">
                <span />
                <div>
                  <b>{theme}</b>
                  <small>
                    {density} {copyText.layoutPreviewPreference}
                  </small>
                </div>
              </div>
            </div>
          </AFPanel>
          <AFPanel
            title={copyText.aiPreferences}
            description="Provider, model, API endpoint and generation settings are owned by OpenHands and persisted by the active backend."
          >
            <div id="ai-preferences" className="af-ws-stack">
              <p className="af-ws-field-hint">
                {
                  copyText.configureOllamaAndOtherSupportedProvidersInTheNativeModel
                }
              </p>
              <Link
                className="af-ws-button af-ws-button--primary"
                to="/settings/llm"
              >
                {copyText.openModelAndProviderSettings}{" "}
                <ArrowUpRight size={14} />
              </Link>
            </div>
          </AFPanel>
          <AFPanel
            title={copyText.integrations}
            description="Use the existing OpenHands backend registry, provider configuration and secret manager."
          >
            <div id="integrations" className="af-ws-stack">
              <div className="af-ws-actions">
                <Link
                  className="af-ws-button af-ws-button--secondary"
                  to="/settings"
                >
                  {copyText.backendAndRuntimeSettings}{" "}
                  <ArrowUpRight size={14} />
                </Link>
                <Link
                  className="af-ws-button af-ws-button--secondary"
                  to="/settings/llm"
                >
                  {copyText.modelProviders} <ArrowUpRight size={14} />
                </Link>
                <Link
                  className="af-ws-button af-ws-button--secondary"
                  to="/settings/secrets"
                >
                  {copyText.secretManager} <ArrowUpRight size={14} />
                </Link>
              </div>
            </div>
          </AFPanel>
          <AFPanel
            title={copyText.advanced}
            description="Authentication and security are enforced by the existing OpenHands runtime."
          >
            <div id="advanced" className="af-ws-advanced">
              <div>
                <b>{copyText.telemetry}</b>
                <small>
                  {
                    copyText.connectionHealthIsReadFromTheOpenhandsBackendMonitorHost
                  }
                </small>
              </div>
              <AFStatus tone="neutral">{copyText.notConfigured}</AFStatus>
              <div>
                <b>{copyText.workspaceExport}</b>
                <small>
                  {
                    copyText.runtimeFilesAndConversationsArePersistedByTheActiveOpenhands
                  }
                </small>
              </div>
              <Link
                className="af-ws-button af-ws-button--secondary"
                to="/settings"
              >
                {copyText.openNativeSettings} <ArrowUpRight size={14} />
              </Link>
            </div>
          </AFPanel>
          <div className="af-ws-save-row">
            <span role="status">
              {notice ||
                copyText.changesAreSavedAutomaticallyCheckTheStorageStatusIn}
            </span>
            <AFActionButton
              variant="primary"
              onClick={() =>
                setNotice(
                  "Check the storage status in the footer for save confirmation.",
                )
              }
            >
              <Check size={14} /> {copyText.checkSaveStatus}
            </AFActionButton>
            <AFActionButton
              onClick={() => {
                if (
                  window.confirm(
                    "Import previous browser drafts into empty PostgreSQL collections? Existing database data will not be overwritten.",
                  )
                )
                  void importBrowserDrafts()
                    .then((count) =>
                      setNotice(
                        "Imported " +
                          count +
                          " previously empty collections. Existing browser data preserved.",
                      ),
                    )
                    .catch((e) =>
                      setNotice(
                        e instanceof Error ? e.message : "Import failed.",
                      ),
                    );
              }}
            >
              {copyText.importBrowserDrafts}
            </AFActionButton>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AsterForgeAppSection() {
  const location = useLocation();
  const segment = location.pathname.split("/").filter(Boolean).at(-1) || "home";
  switch (segment) {
    case "home":
    case "workspace":
      return <HomeView />;
    case "command-center":
      return <CommandCenterView />;
    case "neural-chat":
      return <NeuralChatView />;
    case "agent-builder":
      return <AgentBuilderView />;
    case "ai-flows":
      return <FlowsView />;
    case "infrastructure":
      return <InfrastructureView />;
    case "library":
      return <LibraryView />;
    case "configuration":
      return <ConfigurationView />;
    default:
      return (
        <div className="af-ws-stack">
          <AFPageTitle
            eyebrow="WORKSPACE / NOT FOUND"
            title={copyText.sectionUnavailable}
            description="This route is not part of the current AsterForge workspace."
          />
          <Link to="/app/home" className="af-ws-button af-ws-button--primary">
            {copyText.returnToHome} <ArrowRight size={14} />
          </Link>
        </div>
      );
  }
}
