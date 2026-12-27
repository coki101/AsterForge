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
    try {
      if (agent.demo)
        throw new Error("Duplicate and edit the example definition first.");
      if (agent.tools.length)
        throw new Error(
          "Tool grants are not yet implemented. Remove planned tools before launching.",
        );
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
      setNote("Session created. Monitor live status and events below.");
    } catch (e) {
      setNote(e instanceof Error ? e.message : "Launch failed.");
    } finally {
      guard.current = false;
      setRunning(false);
    }
  }
  return (
    <div className="af-ws-detail-block af-ws-stack">
      <h3>Execute with OpenHands</h3>
      <p>
        Only restricted, tool-free Docker profiles with confirmation enabled.
        Native profile owns model parameters and iteration limits.
      </p>
      <AFField label="Native agent profile">
        <select value={profile} onChange={(e) => setProfile(e.target.value)}>
          <option value="">Select profile</option>
          {profiles.data?.profiles
            .filter((p) => p.agent_kind === "openhands")
            .map((p) => (
              <option key={p.name}>{p.name}</option>
            ))}
        </select>
      </AFField>
      <AFField label="Installed Ollama model">
        <select value={model} onChange={(e) => setModel(e.target.value)}>
          <option value="">Select model</option>
          {!ollama.data?.models.some((m) => m.name === model) && model && (
            <option value={model}>{model} (unavailable)</option>
          )}
          {ollama.data?.models.map((m) => (
            <option key={m.name}>{m.name}</option>
          ))}
        </select>
      </AFField>
      <AFField label="Task">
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
        {running ? "Starting…" : "Start agent"}
      </AFActionButton>
      <p role="status">{note || ollama.error}</p>
      {session && <SessionMonitor {...session} />}
      <Link to="/agents">Configure a restricted native profile</Link>
    </div>
  );
}
