import {
  ConversationClient,
  FileClient,
  BashClient,
  ServerClient,
} from "@openhands/typescript-client/clients";
// Worker-only. Endpoints and credentials must never come from a draft.
export function privateEngine(env: NodeJS.ProcessEnv) {
  const host = new URL(env.AGENT_SERVER_URL ?? "");
  if (
    (host.protocol !== "https:" &&
      !(host.protocol === "http:" && host.hostname === "127.0.0.1")) ||
    host.username ||
    host.password ||
    host.search ||
    host.hash ||
    !env.AGENT_SERVER_KEY?.trim()
  )
    throw Error("Invalid worker configuration");
  const options = {
    host: host.origin,
    apiKey: env.AGENT_SERVER_KEY,
    timeout: 10000,
  };
  const server = new ServerClient(options);
  const conversations = new ConversationClient(options);
  return {
    ready: () => server.getReady(),
    start: (profile: string, goal: string, run = true) =>
      conversations.createConversation({
        agent_profile_id: profile,
        workspace: {
          kind: "DockerExecutionWorkspace",
          working_dir: "/workspace",
        },
        max_iterations: 12,
        initial_message: {
          role: "user",
          content: [{ type: "text", text: goal }],
          run,
        },
      }),
    terminal: (conversationId: string) =>
      new BashClient({ ...options, conversationId }),
    workspace: (conversationId: string) =>
      new FileClient({ ...options, conversationId }),
    events: (id: string) =>
      conversations.searchEvents(id, {
        limit: 8,
        sort_order: "TIMESTAMP_DESC",
      }),
    cancel: (id: string) => conversations.interruptConversation(id),
    archive: (id: string) => conversations.archiveConversation(id),
    result: (id: string) => conversations.getAgentFinalResponse(id),
    resume: (id: string) => conversations.runConversation(id),
    status: async (id: string) =>
      (await conversations.getConversation(id)).execution_status,
    pause: (id: string) => conversations.pauseConversation(id),
    close() {
      server.close();
      conversations.close();
    },
  };
}
