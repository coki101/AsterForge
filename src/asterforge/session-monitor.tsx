import { copyText } from "#/asterforge/messages";
import { updateExecution } from "./execution-history";
import { useState, useEffect } from "react";
import { Link } from "react-router";
import { inspectAgentSession, pauseAgentSession } from "./agent-runtime";
import { AFActionButton, AFStatus } from "./workspace-widgets";

export function SessionMonitor({
  id,
  backendId,
  executionId,
}: {
  id: string;
  backendId: string;
  executionId?: string;
}) {
  const [state, setState] = useState<Awaited<
    ReturnType<typeof inspectAgentSession>
  > | null>(null);
  const [error, setError] = useState("");
  const [pausing, setPausing] = useState(false);
  useEffect(() => {
    let stopped = false;
    let lastStatus = "";
    let timer: ReturnType<typeof setTimeout>;
    async function tick() {
      try {
        const next = await inspectAgentSession(id, backendId);
        if (!stopped) {
          setState(next);
          setError("");
          if (
            executionId &&
            next.status !== lastStatus &&
            ["finished", "error", "stuck"].includes(next.status)
          ) {
            lastStatus = next.status;
            void updateExecution(executionId, {
              status: next.status === "finished" ? "Completed" : "Failed",
              finishedAt: new Date().toISOString(),
              result: next.result?.slice(0, 64000) ?? undefined,
            }).catch(() => setError("Execution update could not be saved."));
          }
        }
      } catch (e) {
        if (!stopped)
          setError(
            e instanceof Error ? e.message : "Could not inspect session.",
          );
      } finally {
        if (!stopped) timer = setTimeout(() => void tick(), 3000);
      }
    }
    void tick();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [id, backendId, executionId]);
  return (
    <div className="af-ws-stack">
      <AFStatus
        tone={
          error
            ? "danger"
            : state?.status === "finished"
              ? "success"
              : "neutral"
        }
      >
        {error ? copyText.unknown : (state?.status ?? copyText.checking)}
      </AFStatus>
      <small>
        {copyText.session} {id}
      </small>
      <Link
        className="af-ws-button af-ws-button--secondary"
        to={"/conversations/" + id}
        target="_blank"
        rel="noopener noreferrer"
      >
        {copyText.openFullNativeSession}
      </Link>
      <AFActionButton
        disabled={
          pausing ||
          !state ||
          !["running", "waiting_for_confirmation"].includes(state.status)
        }
        onClick={() => {
          setPausing(true);
          void pauseAgentSession(id, backendId)
            .catch((e) =>
              setError(e instanceof Error ? e.message : "Pause failed."),
            )
            .finally(() => setPausing(false));
        }}
      >
        {pausing ? copyText.pausing : copyText.pauseSession}
      </AFActionButton>
      {error && <p role="alert">{error}</p>}
      {state?.status === "waiting_for_confirmation" && (
        <p>{copyText.approvalRequiredOpenTheNativeSessionToReviewTheAction}</p>
      )}
      {state?.result && state.status === "finished" && (
        <div>
          <b>{copyText.finalResult}</b>
          <pre>{state.result}</pre>
        </div>
      )}
      {state?.activity.length ? (
        <details>
          <summary>
            {copyText.recentRealEvents}
            {state.activity.length})
          </summary>
          {state.activity.map((e) => (
            <p key={e.id}>
              {e.source}: {e.text}
            </p>
          ))}
        </details>
      ) : null}
    </div>
  );
}
