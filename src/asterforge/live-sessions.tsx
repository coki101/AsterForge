import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { useActiveBackend } from "#/contexts/active-backend-context";
import AgentServerConversationService from "#/api/conversation-service/agent-server-conversation-service.api";
import { AFPanel, AFStatus } from "./workspace-widgets";
export function LiveSessions() {
  const active = useActiveBackend();
  const query = useQuery({
    queryKey: [
      "asterforge-live-sessions",
      active.backend.id,
      active.backend.connectionRevision,
    ],
    queryFn: async () => {
      const page = await AgentServerConversationService.searchConversations(
        20,
        undefined,
        active,
      );
      return page.items.map(({ id, title, execution_status, updated_at }) => ({
        id,
        title,
        status: execution_status,
        updated: updated_at,
      }));
    },
    enabled: active.backend.kind === "local" && !!active.backend.host,
    refetchInterval: 5000,
    retry: false,
    meta: { disableToast: true },
  });
  return (
    <AFPanel
      title="Live OpenHands sessions"
      description="Latest 20 sessions from the selected local Agent Server."
    >
      {query.isLoading ? (
        <p>Checking server…</p>
      ) : query.isError ? (
        <p role="alert">Agent Server not available.</p>
      ) : query.data?.length ? (
        <div className="af-ws-stack">
          {query.data.map((c) => (
            <Link
              className="af-ws-row"
              key={c.id}
              to={"/conversations/" + c.id}
            >
              <b>{c.title ?? c.id}</b>
              <AFStatus
                tone={
                  c.status === "finished"
                    ? "success"
                    : c.status === "error"
                      ? "danger"
                      : "neutral"
                }
              >
                {c.status ?? "Unknown"}
              </AFStatus>
              <small>{new Date(c.updated).toLocaleString()}</small>
            </Link>
          ))}
        </div>
      ) : (
        <p>No sessions returned from the local backend.</p>
      )}
    </AFPanel>
  );
}
