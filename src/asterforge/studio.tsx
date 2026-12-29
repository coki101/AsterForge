import { useEffect, useRef, useState } from "react";
export function Studio({ remote }: { remote: boolean }) {
  const ref = useRef<Worker | null>(null);
  const [code, edit] = useState(""),
    [output, show] = useState(""),
    [busy, wait] = useState(false);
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
    <details>
      <summary>Development Studio · JavaScript</summary>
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
