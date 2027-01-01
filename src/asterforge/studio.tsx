import { useEffect, useRef, useState } from "react";
import { useSearchParams, Link } from "react-router";
import { api } from "./core-client";
type Handoff = { revision: number; manifest: { fields: { name?: string } } };
export function Studio({
  remote,
  source,
  local = false,
}: {
  remote: boolean;
  source?: string;
  local?: boolean;
}) {
  const [params] = useSearchParams();
  const project = local ? null : params.get("project");
  const [handoffs, list] = useState<Handoff[]>([]),
    [error, tell] = useState("");
  useEffect(() => {
    let active = true;
    list([]);
    tell("");
    if (project)
      void api<Handoff[]>("forge/inbox?project=" + encodeURIComponent(project))
        .then((v) => {
          if (active) list(v);
        })
        .catch((e) => {
          if (active) tell(e.message);
        });
    return () => {
      active = false;
    };
  }, [project]);
  const ref = useRef<Worker | null>(null);
  const [code, edit] = useState(source || ""),
    [output, show] = useState(""),
    [busy, wait] = useState(false);
  useEffect(() => {
    if (local) edit(source || "");
  }, [local, source]);
  const timer = useRef<number>(0);
  function stop() {
    window.clearTimeout(timer.current);
    ref.current?.terminate();
    ref.current = null;
  }
  useEffect(() => stop, []);
  function finish(message: string) {
    stop();
    wait(false);
    show(message);
  }
  function run() {
    if (!code.trim() || busy) return;
    wait(true);
    show("");
    try {
      const worker = new Worker(
        new URL("../../forge/isolate/worker.js", import.meta.url),
        { type: "module" },
      );
      ref.current = worker;
      timer.current = window.setTimeout(
        () => finish("Execution timed out."),
        7500,
      );
      worker.onmessage = ({ data }) =>
        finish(data.error || data.text || "Completed");
      worker.onerror = () => finish("Isolated runtime unavailable");
      worker.postMessage(code);
    } catch {
      finish("Isolated runtime unavailable");
    }
  }
  return (
    <details open={!!project || source !== undefined}>
      <summary>Development Studio · JavaScript</summary>
      {project && (
        <section>
          <h4>THE FORGE · incoming specifications</h4>
          {error && <p role="alert">{error}</p>}
          {handoffs.map((v) => (
            <details key={v.revision}>
              <summary>
                Revision {v.revision} ·{" "}
                {v.manifest.fields.name || "Project brief"}
              </summary>
              <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
                {JSON.stringify(v.manifest, null, 2)}
              </pre>
            </details>
          ))}
          <Link to={"/app/forge/create?project=" + encodeURIComponent(project)}>
            Back to THE FORGE
          </Link>
        </section>
      )}
      <p>
        Run a snippet locally in QuickJS. No network, filesystem, wallet or
        shell access. Return a string or number as the last expression.
      </p>
      <textarea
        aria-label="JavaScript source"
        maxLength={32768}
        rows={7}
        value={code}
        onChange={(e) => edit(e.target.value)}
      />
      <button
        type="button"
        className="df-primary"
        disabled={busy || !code.trim()}
        onClick={run}
      >
        Run in isolation
      </button>
      {busy && (
        <button type="button" onClick={() => finish("Stopped")}>
          Stop
        </button>
      )}
      <pre
        role="status"
        style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}
      >
        {output}
      </pre>
      <p>
        {remote
          ? "OpenHands tasks are available in Tools."
          : "OpenHands is offline. Remote builds require a separate Docker workspace."}
      </p>
    </details>
  );
}
