import AgentServerConversationService from "#/api/conversation-service/agent-server-conversation-service.api";
import AgentProfilesService from "#/api/agent-profiles-service/agent-profiles-service.api";
import ProfilesService from "#/api/profiles-service/profiles-service.api";
import SettingsService from "#/api/settings-service/settings-service.api";
import { getActiveBackend } from "#/api/backend-registry/active-store";
import {
  getConversationServerInfo,
  supportsDockerConversations,
  usesIsolatedWorkspace,
} from "#/api/conversation-workspace";
import { discoverOllama } from "./ollama";

// Only preconfigured, explicitly restricted native profiles may execute.
// Use the existing authenticated Agent Server transport and Docker workspace.
export async function launchAgent(
  profileName: string,
  model: string,
  instructions: string,
  task: string,
) {
  if (
    !profileName ||
    !model ||
    !task.trim() ||
    task.length > 16000 ||
    instructions.length > 16000
  )
    throw new Error("Complete the profile, model and task.");
  const backend = getActiveBackend().backend;
  if (backend.kind !== "local" || !backend.host)
    throw new Error("Select the local Agent Server.");
  const [info, profileResponse, models, settings] = await Promise.all([
    getConversationServerInfo(),
    AgentProfilesService.getProfile(profileName),
    discoverOllama(),
    SettingsService.getSettings(),
  ]);
  if (!supportsDockerConversations(info) && !usesIsolatedWorkspace(info))
    throw new Error(
      "Docker conversation runtime required. Host execution is not allowed.",
    );
  const p = profileResponse.profile;
  if (p.agent_kind !== "openhands" || !p.id)
    throw new Error("Select an OpenHands profile.");
  if (
    p.secret_refs?.length !== 0 ||
    p.mcp_server_refs?.length !== 0 ||
    p.integration_refs?.length !== 0 ||
    p.tools?.length !== 0 ||
    p.enable_classify_and_switch_llm_tool ||
    p.verification?.critic_enabled ||
    p.available_llm_profile_refs === "all" ||
    (Array.isArray(p.available_llm_profile_refs) &&
      p.available_llm_profile_refs.length > 0)
  )
    throw new Error(
      "Use a restricted native profile: no tools, secrets, MCP, integrations, critic or model routing. Tool grants are not yet supported here.",
    );
  if (!models.models.some((m) => m.name === model))
    throw new Error("The selected Ollama model is not installed.");
  const llm = await ProfilesService.getProfile(p.llm_profile_ref);
  if (
    llm.config.model !== "ollama/" + model &&
    llm.config.model !== "ollama_chat/" + model
  )
    throw new Error(
      "The native profile must reference the selected Ollama model.",
    );
  // A local Ollama model must not route to a remote provider.
  const endpoint = llm.config.base_url;
  if (
    typeof endpoint !== "string" ||
    !/^http:\/\/(localhost|127\.0\.0\.1|host\.docker\.internal)(:\d+)?\/?$/.test(
      endpoint,
    )
  )
    throw new Error(
      "Configure an explicit local Ollama base URL in the native LLM profile.",
    );
  const policy = settings.conversation_settings as
    Record<string, unknown> | undefined;
  if (policy?.confirmation_mode !== true || policy.security_analyzer === "llm")
    throw new Error(
      "Enable native confirmation for every action before launching an agent.",
    );
  if (
    typeof policy.max_iterations !== "number" ||
    policy.max_iterations < 1 ||
    policy.max_iterations > 50
  )
    throw new Error("Set a native iteration limit of 1–50.");
  if (
    settings.title_llm_profile &&
    settings.title_llm_profile !== p.llm_profile_ref
  )
    throw new Error("Use the same Ollama profile for title generation.");
  if (getActiveBackend().backend.id !== backend.id)
    throw new Error("Backend changed; retry.");
  const session = await AgentServerConversationService.createConversation({
    agentProfileId: p.id,
    agentProfileKind: "openhands",
    agentLlmProfileRef: p.llm_profile_ref,
    workspaceMode: "docker_container",
    initialUserMsg: [instructions, task].filter(Boolean).join("\n\nTask:\n"),
    suppressRouterAtStart: true,
  });
  if (!session.app_conversation_id || session.status !== "READY")
    throw new Error("Agent Server did not return a ready session.");
  return { id: session.app_conversation_id, backendId: backend.id };
}

import { ConversationClient } from "@openhands/typescript-client/clients";
import { getAgentServerClientOptions } from "#/api/agent-server-client-options";
import EventService from "#/api/event-service/event-service.api";
import {
  isActionEvent,
  isMessageEvent,
} from "#/types/agent-server/type-guards";
import { parseMessageFromEvent } from "#/components/conversation-events/chat/event-content-helpers/parse-message-from-event";

export async function inspectAgentSession(id: string, backendId: string) {
  const active = getActiveBackend().backend;
  if (active.kind !== "local" || active.id !== backendId)
    throw new Error("Return to the backend that created this session.");
  const client = new ConversationClient(
    getAgentServerClientOptions({ timeout: 15000 }),
  );
  try {
    const info = await client.getConversation(id);
    if (getActiveBackend().backend.id !== backendId)
      throw new Error("Backend changed.");
    const events = await EventService.searchEvents(id, null, null, {
      limit: 30,
      sortOrder: "TIMESTAMP_DESC",
    });
    const finish = events.items.find(
      (e) => isActionEvent(e) && e.action.kind === "FinishAction",
    );
    const result =
      finish && isActionEvent(finish) && finish.action.kind === "FinishAction"
        ? finish.action.message
        : null;
    const activity = events.items
      .map((e) => ({
        id: e.id,
        source: e.source,
        text:
          isMessageEvent(e) && e.source === "agent"
            ? parseMessageFromEvent(e)
            : isActionEvent(e)
              ? e.action.kind
              : e.source,
      }))
      .filter((e) => e.text);
    return {
      status: info.execution_status,
      result,
      activity,
      created: info.created_at,
    };
  } finally {
    client.close();
  }
}
export async function pauseAgentSession(id: string, backendId: string) {
  const active = getActiveBackend().backend;
  if (active.kind !== "local" || active.id !== backendId)
    throw new Error("Return to the backend that created this session.");
  const client = new ConversationClient(
    getAgentServerClientOptions({ timeout: 15000 }),
  );
  try {
    await client.pauseConversation(id);
  } finally {
    client.close();
  }
}
