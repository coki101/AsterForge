import Sandbox from "../isolate/worker.js?worker&inline";
const local = "http://127.0.0.1:4189";
let stop;
export const panel = `
<section class="lab" aria-label="Local tools">
<h3>OpenHands · Local AI</h3>
<p>Use your mission, personality and optional memory with Qwen on this computer. No browsing or system tools. Results remain in this tab.</p>
<div class="row"><button id="generate" class="primary">Generate answer</button><button id="cancelAI" hidden>Cancel generation</button></div>
<pre id="answer" aria-live="polite"></pre>
<details><summary>Connect the local model</summary><p>Start Ollama with qwen2.5:3b, then run the OpenHands companion from this repository. Allow local network access only for this site.</p><a id="instructions" target="_blank" rel="noreferrer">Setup guide</a></details>
<h3>JavaScript sandbox</h3>
<p>Run standalone JavaScript with QuickJS. No files, network, wallet, imports or package installation. The last expression is the result. Throw an error to fail a test.</p>
<label>Source and tests<textarea id="sourceCode" maxlength="32768" rows="6" spellcheck="false" placeholder="Paste JavaScript and assertions here"></textarea></label>
<div class="row"><button id="execute" class="primary">Run isolated</button><button id="abortJS" hidden>Stop</button></div>
<pre id="result" aria-live="polite"></pre>
</section>`;
export function resetLab() {
  stop?.();
  stop = undefined;
}
export function attachLab(readDraft, repository) {
  const $ = (id) => document.getElementById(id);
  if (!$("generate")) return;
  $("instructions").href =
    repository.replace("/tree/", "/blob/") + "/forge/companion/README.md";
  let worker, timer, controller;
  const finish = (text) => {
    clearTimeout(timer);
    worker?.terminate();
    worker = null;
    $("execute").disabled = false;
    $("abortJS").hidden = true;
    $("result").textContent = text;
  };
  $("abortJS").onclick = () => finish("Stopped.");
  $("execute").onclick = () => {
    const code = $("sourceCode").value;
    if (!code.trim()) return finish("Enter JavaScript to run.");
    $("execute").disabled = true;
    $("abortJS").hidden = false;
    $("result").textContent = "Running…";
    try {
      worker = new Sandbox();
      worker.onmessage = ({ data }) =>
        finish(data.error ? "Error · " + data.error : "Result · " + data.text);
      worker.onerror = () =>
        finish("Worker could not start. Check WebAssembly support.");
      timer = setTimeout(() => finish("Time limit reached."), 4000);
      worker.postMessage(code);
    } catch {
      finish("Sandbox unavailable.");
    }
  };
  $("cancelAI").onclick = () => controller?.abort();
  $("generate").onclick = async () => {
    const answer = $("answer"),
      button = $("generate"),
      cancel = $("cancelAI");
    try {
      const { role, goal, tone, memory, format } = readDraft();
      if (
        !confirm(
          "Send this mission, personality and optional memory to the local OpenHands service on this computer?",
        )
      )
        return;
      controller = new AbortController();
      button.disabled = true;
      cancel.hidden = false;
      answer.textContent = "Connecting to local OpenHands…";
      const r = await fetch(local + "/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Forge-Local": "1" },
        credentials: "omit",
        redirect: "error",
        cache: "no-store",
        body: JSON.stringify({ role, goal, tone, memory, format }),
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(180000),
        ]),
      });
      const response = await r.json();
      answer.textContent = r.ok ? response.answer : response.error;
    } catch (e) {
      answer.textContent =
        e.name === "AbortError"
          ? "Request cancelled."
          : e instanceof TypeError
            ? "Local model unavailable. Open the setup guide or check browser permissions."
            : e.message;
    } finally {
      button.disabled = false;
      cancel.hidden = true;
    }
  };
  stop = () => {
    clearTimeout(timer);
    worker?.terminate();
    controller?.abort();
  };
}
