import { copyText } from "#/asterforge/messages";
import { randomUUID } from "#/utils/random-uuid";
import {
  createExecution,
  updateExecution,
  recordExecutionEvent,
  useExecutions,
  type ExecutionRecord,
} from "./execution-history";
import { flowTools, isFlowTool } from "./flow-tools";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { usePersistentState } from "./use-persistent-state";
import { useOllama } from "./use-ollama";
import { generateChat } from "./ollama";
import { SessionMonitor } from "./session-monitor";
import {
  launchAgent,
  inspectAgentSession,
  pauseAgentSession,
} from "./agent-runtime";
import {
  nodeKinds,
  supported,
  validateGraph,
  type Graph,
  type FlowNode,
  type NodeKind,
  type Edge,
} from "./flow-graph";
import { AFActionButton, AFField, AFPanel } from "./workspace-widgets";

type RunState = {
  status:
    | "Pending"
    | "Running"
    | "Completed"
    | "Error"
    | "Cancelled"
    | "Skipped"
    | "Session started";
  output?: string;
  duration?: number;
  session?: string;
  backendId?: string;
};
const branches = ["true", "false"] as const;

const instructionNodes = [
  "AI Prompt",
  "AI Agent",
  "OpenHands Task",
  "Condition",
  "Router",
];

export function FlowEditor({
  workflowId,
  workflowName,
}: {
  workflowId: string;
  workflowName?: string;
}) {
  const [graph, setGraph] = usePersistentState<Graph>(
    "asterforge:graph:" + workflowId,
    { nodes: [], edges: [] },
  );
  const [history] = useExecutions();
  const [dragGraph, setDragGraph] = useState<Graph | null>(null);
  const visualGraph = dragGraph ?? graph;
  const [selected, setSelected] = useState("");
  const [from, setFrom] = useState("");
  const [branch, setBranch] = useState<Edge["branch"]>();
  const [kind, setKind] = useState<NodeKind>("Manual Trigger");
  const [zoom, setZoom] = useState(1);
  const [input, setInput] = useState("");
  const [results, setResults] = useState<Record<string, RunState>>({});
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [undo, setUndo] = useState<Graph[]>([]),
    [redo, setRedo] = useState<Graph[]>([]);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const drag = useRef<{
    id: string;
    x: number;
    y: number;
    startX: number;
    startY: number;
    original: Graph;
  } | null>(null);
  const ollama = useOllama();
  const models = ollama.data?.models.map((m) => m.name) ?? [];
  const node = graph.nodes.find((n) => n.id === selected);
  const validation = validateGraph(graph, models);
  const update = (next: Graph) => {
    setUndo((p) => [...p.slice(-29), graph]);
    setRedo([]);
    setGraph(next);
  };
  const patch = (p: Partial<FlowNode>) =>
    update({
      ...graph,
      nodes: graph.nodes.map((n) => (n.id === selected ? { ...n, ...p } : n)),
    });
  const add = () => {
    const id = randomUUID();
    update({
      ...graph,
      nodes: [
        ...graph.nodes,
        {
          id,
          kind,
          name: kind,
          x: 30 + (graph.nodes.length % 5) * 205,
          y: 30 + Math.floor(graph.nodes.length / 5) * 120,
          prompt: "",
          model: "",
          profile: "",
        },
      ],
    });
    setSelected(id);
  };
  const connect = (to: string) => {
    if (
      !from ||
      from === to ||
      graph.edges.some((e) => e.from === from && e.to === to)
    ) {
      setNote("Select an output and a different unused input.");
      return;
    }
    update({ ...graph, edges: [...graph.edges, { from, to, branch }] });
    setFrom("");
    setBranch(undefined);
  };
  async function run() {
    if (controller.current || validation.errors.length) return;
    if (
      graph.nodes.some((n) =>
        ["AI Agent", "OpenHands Task"].includes(n.kind),
      ) &&
      !window.confirm(
        "This workflow starts a real restricted Docker agent session. Proceed?",
      )
    )
      return;
    const c = new AbortController();
    controller.current = c;
    setBusy(true);
    setNote("");
    setResults(
      Object.fromEntries(graph.nodes.map((n) => [n.id, { status: "Pending" }])),
    );
    const outputs = new Map<string, string>();
    const decisions = new Map<string, Edge["branch"]>();
    let record: ExecutionRecord | undefined;
    try {
      record = await createExecution(
        "workflow",
        workflowId,
        workflowName || workflowId,
        input,
      );
      for (const n of validation.order) {
        if (c.signal.aborted) break;
        const inbound = graph.edges.filter((e) => e.to === n.id);
        const accepted = inbound.filter(
          (e) =>
            outputs.has(e.from) &&
            (!e.branch || decisions.get(e.from) === e.branch),
        );
        if (inbound.length && !accepted.length) {
          setResults((p) => ({
            ...p,
            [n.id]: { status: "Skipped", output: "No selected input branch." },
          }));
          await recordExecutionEvent(record.id, {
            node: n.id,
            status: "Skipped",
            at: new Date().toISOString(),
          }).catch(() => setNote("Could not save an execution event."));
          continue;
        }
        const start = Date.now();
        setResults((p) => ({ ...p, [n.id]: { status: "Running" } }));
        try {
          const upstream = accepted
            .map((e) => outputs.get(e.from) ?? "")
            .join("\n\n");
          let output = upstream,
            session: string | undefined,
            backendId: string | undefined;
          switch (n.kind) {
            case "Manual Trigger":
              output = input;
              break;
            case "AI Prompt":
              output = [n.prompt, upstream].filter(Boolean).join("\n\n");
              break;
            case "Ollama Model":
              output = await generateChat(
                n.model,
                [{ role: "user", content: upstream }],
                {},
                c.signal,
              );
              break;
            case "AI Agent":
            case "OpenHands Task": {
              const created = await launchAgent(
                n.profile,
                n.model,
                n.prompt,
                upstream,
              );
              session = created.id;
              backendId = created.backendId;
              await recordExecutionEvent(record.id, {
                node: n.id,
                status: "Session started",
                at: new Date().toISOString(),
                session,
                backendId,
              }).catch(() =>
                setNote("Could not save the native session reference."),
              );
              const currentSession = session,
                currentBackend = backendId;
              setResults((p) => ({
                ...p,
                [n.id]: {
                  status: "Running",
                  session: currentSession,
                  backendId: currentBackend,
                },
              }));
              try {
                while (true) {
                  if (c.signal.aborted || Date.now() - start > 300000)
                    throw new Error("Agent wait cancelled or timed out.");
                  const info = await inspectAgentSession(session, backendId);
                  if (info.status === "finished") {
                    if (info.result === null)
                      throw new Error(
                        "Agent finished without a retrievable final result. See the native session.",
                      );
                    output = info.result;
                    break;
                  }
                  if (
                    ["paused", "error", "stuck", "deleting"].includes(
                      info.status,
                    )
                  )
                    throw new Error(
                      "Agent session " +
                        info.status +
                        ". Check native session.",
                    );
                  await new Promise((resolve) => setTimeout(resolve, 2500));
                }
              } catch (e) {
                if (c.signal.aborted || Date.now() - start > 300000)
                  await pauseAgentSession(session, backendId).catch(() =>
                    setNote(
                      "Pause could not be verified; inspect the native session immediately.",
                    ),
                  );
                throw e;
              }
              break;
            }
            case "Condition":
            case "Router":
              decisions.set(
                n.id,
                upstream.includes(n.prompt) ? "true" : "false",
              );
              break;
            case "Tool Execution":
              if (!isFlowTool(n.prompt)) throw new Error("Unauthorized tool.");
              output = flowTools[n.prompt].execute(upstream);
              break;
            case "Result":
            case "Merge":
              break;
            default:
              throw new Error("Unsupported node.");
          }
          outputs.set(n.id, output);
          await recordExecutionEvent(record.id, {
            node: n.id,
            status: "Completed",
            at: new Date().toISOString(),
            duration: Date.now() - start,
            session,
            backendId,
          }).catch(() => setNote("Could not save an execution event."));
          setResults((p) => ({
            ...p,
            [n.id]: {
              status: "Completed",
              output,
              duration: Date.now() - start,
              session,
              backendId,
            },
          }));
        } catch (e) {
          await recordExecutionEvent(record.id, {
            node: n.id,
            status: c.signal.aborted ? "Cancelled" : "Failed",
            at: new Date().toISOString(),
            duration: Date.now() - start,
          }).catch(() => {});
          setResults((p) => ({
            ...p,
            [n.id]: {
              ...p[n.id],
              status: c.signal.aborted ? "Cancelled" : "Error",
              output: e instanceof Error ? e.message : "Run failed.",
              duration: Date.now() - start,
            },
          }));
          throw e;
        }
      }
      await updateExecution(record.id, {
        status: c.signal.aborted ? "Cancelled" : "Completed",
        finishedAt: new Date().toISOString(),
        result: [...outputs.values()].at(-1)?.slice(0, 64000),
      });
      setNote(
        c.signal.aborted
          ? "Workflow cancelled. Already launched agent sessions must be paused in Agent Canvas."
          : "Workflow completed using actual node outputs.",
      );
    } catch (e) {
      if (record)
        await updateExecution(record.id, {
          status: c.signal.aborted ? "Cancelled" : "Failed",
          finishedAt: new Date().toISOString(),
          error: e instanceof Error ? e.message : "Workflow failed.",
        }).catch(() => {});
      setNote(e instanceof Error ? e.message : "Workflow failed.");
    } finally {
      controller.current = null;
      setBusy(false);
    }
  }
  const width = Math.max(1000, ...visualGraph.nodes.map((n) => n.x + 220)),
    height = Math.max(410, ...visualGraph.nodes.map((n) => n.y + 150));
  return (
    <div id="flow-editor">
      <details>
        <summary>{copyText.savedWorkflowExecutions}</summary>
        {history
          .filter((r) => r.kind === "workflow" && r.resourceId === workflowId)
          .map((r) => (
            <div key={r.id}>
              <b>
                {r.startedAt} · {r.status} {copyText.lastObserved}
              </b>
              {r.result && <pre>{r.result}</pre>}
              {r.error && <p>{r.error}</p>}
              {r.events?.map((e, i) => (
                <p key={i}>
                  {e.node} · {e.status}
                  {e.duration !== undefined
                    ? " · " + e.duration + copyText.ms
                    : ""}
                </p>
              ))}
            </div>
          ))}
      </details>
      <AFPanel
        title={copyText.visualWorkflowEditor}
        description="Persisted workspace graph. Connect an output port to an input port. Drag node headers; scroll to pan."
      >
        <div className="af-ws-stack">
          <div className="af-ws-actions af-ws-wrap">
            <select
              aria-label={copyText.nodeKind}
              value={kind}
              disabled={busy}
              onChange={(e) => setKind(e.target.value as NodeKind)}
            >
              {nodeKinds.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
            <AFActionButton
              disabled={busy || graph.nodes.length >= 50}
              onClick={add}
            >
              {copyText.addNode}
            </AFActionButton>
            <AFActionButton
              disabled={busy || !undo.length}
              onClick={() => {
                setRedo((p) => [...p, graph]);
                setGraph(undo.at(-1)!);
                setUndo((p) => p.slice(0, -1));
              }}
            >
              {copyText.undo}
            </AFActionButton>
            <AFActionButton
              disabled={busy || !redo.length}
              onClick={() => {
                setUndo((p) => [...p, graph]);
                setGraph(redo.at(-1)!);
                setRedo((p) => p.slice(0, -1));
              }}
            >
              {copyText.redo}
            </AFActionButton>
            <AFActionButton
              onClick={() => setZoom((z) => Math.max(0.5, z - 0.1))}
            >
              −
            </AFActionButton>
            <span>{Math.round(zoom * 100)}%</span>
            <AFActionButton
              onClick={() => setZoom((z) => Math.min(1.5, z + 0.1))}
            >
              +
            </AFActionButton>
            <AFActionButton onClick={() => void ollama.refresh()}>
              {copyText.refreshModels}
            </AFActionButton>
          </div>
          <div className="af-flow-scroll">
            <div
              className="af-flow-plane"
              style={
                {
                  "--flow-w": width + "px",
                  "--flow-h": height + "px",
                  "--flow-zoom": zoom,
                } as CSSProperties
              }
            >
              <svg
                className="af-flow-lines"
                width={width}
                height={height}
                aria-hidden="true"
              >
                {graph.edges.map((e) => {
                  const a = visualGraph.nodes.find((n) => n.id === e.from),
                    b = visualGraph.nodes.find((n) => n.id === e.to);
                  if (!a || !b) return null;
                  return (
                    <path
                      key={e.from + e.to}
                      d={`M ${a.x + 180} ${a.y + 52} C ${a.x + 245} ${a.y + 52}, ${b.x - 65} ${b.y + 52}, ${b.x} ${b.y + 52}`}
                    />
                  );
                })}
              </svg>
              {visualGraph.nodes.map((n) => (
                <div
                  key={n.id}
                  className={
                    "af-flow-node " +
                    (n.kind.endsWith("Trigger")
                      ? "af-flow-trigger "
                      : ["Condition", "Router", "Merge"].includes(n.kind)
                        ? "af-flow-logic "
                        : ["Tool Execution", "OpenHands Task"].includes(n.kind)
                          ? "af-flow-tool "
                          : ["Result", "Notification"].includes(n.kind)
                            ? "af-flow-output "
                            : "af-flow-ai ") +
                    (selected === n.id ? "is-selected" : "")
                  }
                  style={
                    {
                      "--node-x": n.x + "px",
                      "--node-y": n.y + "px",
                    } as CSSProperties
                  }
                >
                  <button
                    className="af-flow-drag"
                    disabled={busy}
                    onClick={() => setSelected(n.id)}
                    onPointerDown={(e) => {
                      if (busy) return;
                      e.currentTarget.setPointerCapture(e.pointerId);
                      drag.current = {
                        id: n.id,
                        x: n.x,
                        y: n.y,
                        startX: e.clientX,
                        startY: e.clientY,
                        original: graph,
                      };
                      setSelected(n.id);
                    }}
                    onPointerMove={(e) => {
                      const d = drag.current;
                      if (!d || d.id !== n.id) return;
                      setDragGraph((previous) => {
                        const g = previous ?? d.original;
                        return {
                          ...g,
                          nodes: g.nodes.map((item) =>
                            item.id === d.id
                              ? {
                                  ...item,
                                  x: Math.max(
                                    0,
                                    Math.min(
                                      3000,
                                      d.x + (e.clientX - d.startX) / zoom,
                                    ),
                                  ),
                                  y: Math.max(
                                    0,
                                    Math.min(
                                      2000,
                                      d.y + (e.clientY - d.startY) / zoom,
                                    ),
                                  ),
                                }
                              : item,
                          ),
                        };
                      });
                    }}
                    onPointerUp={() => {
                      if (drag.current) {
                        const original = drag.current.original;
                        setUndo((p) => [...p.slice(-29), original]);
                        setRedo([]);
                        if (dragGraph) setGraph(dragGraph);
                        setDragGraph(null);
                        drag.current = null;
                      }
                    }}
                    onPointerCancel={() => {
                      setDragGraph(null);
                      drag.current = null;
                    }}
                  >
                    {n.name}
                  </button>
                  <div className="af-flow-node-ports">
                    {!n.kind.endsWith("Trigger") && (
                      <button
                        disabled={busy}
                        aria-label={copyText.connectInput + n.name}
                        onClick={() => connect(n.id)}
                      >
                        {copyText.in}
                      </button>
                    )}
                    <span>{n.kind}</span>
                    {["Condition", "Router"].includes(n.kind) ? (
                      <span>
                        {branches.map((b) => (
                          <button
                            key={b}
                            disabled={busy}
                            aria-label={
                              copyText.selectAlt +
                              b +
                              copyText.outputAlt +
                              n.name
                            }
                            onClick={() => {
                              setFrom(n.id);
                              setBranch(b);
                            }}
                            className={
                              from === n.id && branch === b ? "is-selected" : ""
                            }
                          >
                            {b}
                          </button>
                        ))}
                      </span>
                    ) : (
                      n.kind !== "Result" && (
                        <button
                          disabled={busy}
                          aria-label={copyText.selectOutput + n.name}
                          onClick={() => {
                            setFrom(n.id);
                            setBranch(undefined);
                          }}
                          className={from === n.id ? "is-selected" : ""}
                        >
                          {copyText.out}
                        </button>
                      )
                    )}
                  </div>
                  <small>
                    {results[n.id]?.status ??
                      (supported.has(n.kind)
                        ? copyText.readyToConfigure
                        : copyText.unavailableAlt)}
                  </small>
                </div>
              ))}
            </div>
          </div>
          {node && (
            <div className="af-ws-form">
              <AFField label={copyText.nodeName}>
                <input
                  disabled={busy}
                  value={node.name}
                  onChange={(e) => patch({ name: e.target.value })}
                />
              </AFField>
              {instructionNodes.includes(node.kind) && (
                <AFField
                  label={
                    ["Condition", "Router"].includes(node.kind)
                      ? copyText.routeIfInputContainsText
                      : copyText.instructions
                  }
                >
                  <textarea
                    disabled={busy}
                    value={node.prompt}
                    onChange={(e) => patch({ prompt: e.target.value })}
                  />
                </AFField>
              )}
              {node.kind === "Tool Execution" && (
                <AFField label={copyText.authorizedLocalTool}>
                  <select
                    value={node.prompt}
                    disabled={busy}
                    onChange={(e) => patch({ prompt: e.target.value })}
                  >
                    <option value="">{copyText.select}</option>
                    {Object.values(flowTools).map((tool) => (
                      <option key={tool.id} value={tool.id}>
                        {tool.name}
                      </option>
                    ))}
                  </select>
                </AFField>
              )}
              {["Ollama Model", "AI Agent", "OpenHands Task"].includes(
                node.kind,
              ) && (
                <AFField label={copyText.model}>
                  <select
                    disabled={busy}
                    value={node.model}
                    onChange={(e) => patch({ model: e.target.value })}
                  >
                    <option value="">{copyText.select}</option>
                    {models.map((m) => (
                      <option key={m}>{m}</option>
                    ))}
                  </select>
                </AFField>
              )}
              {["AI Agent", "OpenHands Task"].includes(node.kind) && (
                <AFField label={copyText.restrictedNativeProfileName}>
                  <input
                    disabled={busy}
                    value={node.profile}
                    onChange={(e) => patch({ profile: e.target.value })}
                  />
                </AFField>
              )}
              <div className="af-ws-actions">
                <AFActionButton
                  disabled={busy}
                  onClick={() => {
                    const id = randomUUID();
                    update({
                      ...graph,
                      nodes: [
                        ...graph.nodes,
                        { ...node, id, x: node.x + 30, y: node.y + 30 },
                      ],
                    });
                    setSelected(id);
                  }}
                >
                  {copyText.duplicate}
                </AFActionButton>
                <AFActionButton
                  disabled={busy}
                  onClick={() => {
                    update({
                      nodes: graph.nodes.filter((n) => n.id !== selected),
                      edges: graph.edges.filter(
                        (e) => e.from !== selected && e.to !== selected,
                      ),
                    });
                    setSelected("");
                  }}
                >
                  {copyText.deleteNode}
                </AFActionButton>
              </div>
              {graph.edges
                .filter((e) => e.from === selected || e.to === selected)
                .map((e) => (
                  <AFActionButton
                    key={e.from + e.to}
                    disabled={busy}
                    onClick={() =>
                      update({
                        ...graph,
                        edges: graph.edges.filter((x) => x !== e),
                      })
                    }
                  >
                    {copyText.disconnect} {e.branch && e.branch + " · "}
                    {
                      visualGraph.nodes.find((n) => n.id === e.from)?.name
                    } → {visualGraph.nodes.find((n) => n.id === e.to)?.name}
                  </AFActionButton>
                ))}
            </div>
          )}
          <AFField label={copyText.manualTriggerInput}>
            <textarea
              disabled={busy}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              rows={2}
            />
          </AFField>
          <div className="af-ws-actions">
            <AFActionButton
              onClick={() =>
                setNote(
                  validation.errors.length
                    ? validation.errors.join(" · ")
                    : "Graph valid.",
                )
              }
            >
              {copyText.validate}
            </AFActionButton>
            <AFActionButton
              variant="primary"
              disabled={busy || !!validation.errors.length}
              onClick={() => void run()}
            >
              {copyText.runWorkflow}
            </AFActionButton>
            {busy && (
              <AFActionButton onClick={() => controller.current?.abort()}>
                {copyText.cancelWorkflow}
              </AFActionButton>
            )}
          </div>
          {validation.errors.length > 0 && (
            <p role="status">{validation.errors.join(" · ")}</p>
          )}
          <p role="status">{note || ollama.error}</p>
          {graph.nodes
            .filter((n) => results[n.id])
            .map((n) => (
              <div key={n.id} className="af-ws-detail-block">
                <b>
                  {n.name} · {results[n.id].status}
                </b>
                <small>
                  {results[n.id].duration != null
                    ? " · " + results[n.id].duration + copyText.ms
                    : ""}
                </small>
                <pre>{results[n.id].output}</pre>
                {results[n.id].session && results[n.id].backendId && (
                  <SessionMonitor
                    id={results[n.id].session!}
                    backendId={results[n.id].backendId!}
                  />
                )}
              </div>
            ))}
        </div>
      </AFPanel>
    </div>
  );
}
