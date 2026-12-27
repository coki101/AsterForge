import { copyText } from "#/asterforge/messages";
import {
  createExecution,
  updateExecution,
  useExecutions,
  type ExecutionRecord,
} from "./execution-history";
import { useState, useRef } from "react";
import { Link } from "react-router";
import { useAgentProfiles } from "#/hooks/query/use-agent-profiles";
import { useActiveBackend } from "#/contexts/active-backend-context";
import { useOllama } from "./use-ollama";
import { SessionMonitor } from "./session-monitor";
import { launchAgent } from "./agent-runtime";
import { AFActionButton, AFField } from "./workspace-widgets";
import type { AgentRecord } from "./workspace-data";

export function AgentLaunch({ agent }: { agent: AgentRecord }) {
  const active = useActiveBackend();
  const profiles = useAgentProfiles({
    enabled: active.backend.kind === "local" && !!active.backend.host,
  });
  const ollama = useOllama();
  const [profile, setProfile] = useState("");
  const [model, setModel] = useState(agent.model);
  const [task, setTask] = useState("");
  const [running, setRunning] = useState(false);
  const [note, setNote] = useState("");
  const [session, setSession] = useState<{
    id: string;
    backendId: string;
  } | null>(null);
  const guard = useRef(false);
  const [history] = useExecutions();
  const [runId, setRunId] = useState("");
  async function run() {
    if (
      guard.current ||
      !window.confirm(
        "Start a real OpenHands session in the Docker runtime using the restricted native profile?",
      )
    )
      return;
    guard.current = true;
    setRunning(true);
    setNote("");
    setSession(null);
    let record: ExecutionRecord | undefined;
    try {
      if (agent.demo)
        throw new Error("Duplicate and edit the example definition first.");
      if (agent.tools.length)
        throw new Error(
          "Tool grants are not yet implemented. Remove planned tools before launching.",
        );
      record = await createExecution("agent", agent.id, agent.name, task);
      setRunId(record.id);
      const session = await launchAgent(
        profile,
        model,
        [
          agent.name,
          agent.description,
          agent.objective,
          agent.instructions,
        ].join("\n"),
        task,
      );
      setSession(session);
      try {
        await updateExecution(record.id, {
          status: "Session started",
          session: session.id,
          backendId: session.backendId,
        });
        setNote("Session created. Monitor live status and events below.");
      } catch {
        setNote(
          "Session created, but recording it failed. Use the native session; do not retry automatically.",
        );
      }
    } catch (e) {
      if (record)
        await updateExecution(record.id, {
          status: "Failed",
          finishedAt: new Date().toISOString(),
          error: e instanceof Error ? e.message : "Launch failed.",
        }).catch(() => {});
      setNote(e instanceof Error ? e.message : "Launch failed.");
    } finally {
      guard.current = false;
      setRunning(false);
    }
  }
  return (
    <div className="af-ws-detail-block af-ws-stack">
      <h3>{copyText.executeWithOpenhands}</h3>
      <p>
        {
          copyText.onlyRestrictedToolFreeDockerProfilesWithConfirmationEnabledNative
        }
      </p>
      <AFField label={copyText.nativeAgentProfile}>
        <select value={profile} onChange={(e) => setProfile(e.target.value)}>
          <option value="">{copyText.selectProfile}</option>
          {profiles.data?.profiles
            .filter((p) => p.agent_kind === "openhands")
            .map((p) => (
              <option key={p.name}>{p.name}</option>
            ))}
        </select>
      </AFField>
      <AFField label={copyText.installedOllamaModel}>
        <select value={model} onChange={(e) => setModel(e.target.value)}>
          <option value="">{copyText.selectModel}</option>
          {!ollama.data?.models.some((m) => m.name === model) && model && (
            <option value={model}>
              {model} {copyText.unavailable}
            </option>
          )}
          {ollama.data?.models.map((m) => (
            <option key={m.name}>{m.name}</option>
          ))}
        </select>
      </AFField>
      <AFField label={copyText.task}>
        <textarea
          value={task}
          onChange={(e) => setTask(e.target.value)}
          rows={3}
        />
      </AFField>
      <AFActionButton
        variant="primary"
        disabled={
          running ||
          !profile ||
          !task.trim() ||
          !ollama.data?.models.some((m) => m.name === model)
        }
        onClick={() => void run()}
      >
        {running ? copyText.starting : copyText.startAgent}
      </AFActionButton>
      <p role="status">{note || ollama.error}</p>
      {session && <SessionMonitor {...session} executionId={runId} />}
      <details>
        <summary>{copyText.savedExecutionHistory}</summary>
        {history
          .filter((r) => r.kind === "agent" && r.resourceId === agent.id)
          .map((r) => (
            <div key={r.id}>
              <p>
                {r.startedAt} · {r.status} {copyText.lastObserved}
              </p>
              {r.session && r.backendId && (
                <button
                  onClick={() => {
                    setSession({ id: r.session!, backendId: r.backendId! });
                    setRunId(r.id);
                  }}
                >
                  {copyText.inspectSession}
                </button>
              )}
            </div>
          ))}
      </details>
      <Link to="/agents">{copyText.configureARestrictedNativeProfile}</Link>
    </div>
  );
}
