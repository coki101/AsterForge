import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { createReadStream, createWriteStream } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import { Issue } from "./evidence.mjs";

const source =
  "https://huggingface.co/bartowski/SmolLM2-135M-Instruct-GGUF/resolve/09816acd5d99df7be770d85ea30822623dab342c/SmolLM2-135M-Instruct-Q6_K.gguf";
const digest =
  "012e83bc3f8ae14bdead7abdd577bdb0b8ad5a3a913ac1a843a6a3a8d7d5d8a5";
const here = fileURLToPath(new URL(".", import.meta.url));
const file = (name) => join(here, name);
async function weights(dir, signal) {
  const input = process.env.FORGE_GGUF;
  const destination = join(dir, "model.gguf");
  const hash = createHash("sha256");
  const response = input ? null : await fetch(source, { signal });
  if (response && !response.ok) throw Error("Model download failed");
  const stream = input ? createReadStream(input) : response.body;
  let bytes = 0;
  await pipeline(
    stream,
    async function* (chunks) {
      for await (const chunk of chunks) {
        bytes += chunk.length;
        if (bytes > 138383200) throw Error("Model size");
        hash.update(chunk);
        yield chunk;
      }
    },
    createWriteStream(destination, { flags: "wx", mode: 0o600 }),
    { signal },
  );
  if (hash.digest("hex") !== digest) throw Error("Model checksum");
  return destination;
}
// Use fresh child processes, explicit argv and a clean environment. Guest JS only
// reaches a bounded QuickJS WASM VM. No host callbacks, module loader or credentials.
function child(model, data, signal) {
  return new Promise((resolve, reject) => {
    const args = model
      ? ["--max-old-space-size=96", file("model.mjs"), model]
      : [
          "--permission",
          ...["check.mjs", "node_modules", "../isolate/evaluator.mjs"].map(
            (p) => "--allow-fs-read=" + file(p),
          ),
          "--max-old-space-size=40",
          file("check.mjs"),
        ];
    const job = spawn(process.execPath, args, {
      cwd: here,
      env: {
        PATH: "/usr/bin:/bin",
        HOME: tmpdir(),
        NODE_LLAMA_CPP_SKIP_DOWNLOAD: "true",
        OMP_NUM_THREADS: "1",
      },
      stdio: ["pipe", "pipe", "ignore"],
      timeout: model ? 115000 : 5500,
      killSignal: "SIGKILL",
    });
    let out = "";
    const kill = () => job.kill("SIGKILL");
    signal.addEventListener("abort", kill, { once: true });
    if (signal.aborted) kill();
    job.stdout.setEncoding("utf8");
    job.stdout.on("data", (chunk) => {
      if (out.length + chunk.length > 96000) kill();
      else out += chunk;
    });
    job.stdin.on("error", kill);
    job.on("error", () => reject(new Issue("Worker unavailable", 503)));
    job.once("close", (code) => {
      signal.removeEventListener("abort", kill);
      if (signal.aborted || code !== 0)
        return reject(new Issue("Worker stopped or timed out", 503));
      try {
        resolve(JSON.parse(out));
      } catch {
        reject(new Issue("Invalid worker response", 503));
      }
    });
    job.stdin.end(JSON.stringify(data) + "\n");
  });
}

export function hosted() {
  let model,
    dir,
    busy = false;
  const controller = new AbortController();
  const state = { sandbox: false, model: false, modelState: "disabled" };
  const enabled =
    process.env.FORGE_HOSTED_MODEL === "1" ||
    (!process.env.FORGE_HOSTED_MODEL && process.env.RENDER === "true");
  const boot = (async () => {
    try {
      const probe = await child(null, { code: "6*7" }, controller.signal);
      state.sandbox = probe.result === "42";
    } catch {
      console.error("QuickJS readiness failed");
    }
    if (!enabled) return;
    for (
      let attempt = 0;
      attempt < 3 && !controller.signal.aborted;
      attempt++
    ) {
      try {
        state.modelState = "loading";
        dir = await mkdtemp(join(tmpdir(), "forge-"));
        model = await weights(
          dir,
          AbortSignal.any([controller.signal, AbortSignal.timeout(180000)]),
        );
        state.modelState = "warming";
        const probe = await child(
          model,
          {
            role: "Researcher",
            format: "Brief",
            goal: "Reply with one word: hello.",
          },
          controller.signal,
        );
        if (!probe.answer) throw Error();
        state.model = true;
        state.modelState = "ready";
        return;
      } catch {
        console.error("Hosted model startup failed", state.modelState);
        if (dir) await rm(dir, { recursive: true, force: true });
        state.modelState = "unavailable";
      }
    }
  })();
  return {
    state,
    async execute(type, data, res) {
      const ai = type === "generate";
      if (!(ai ? state.model : state.sandbox))
        throw new Issue(
          ai
            ? "Hosted model is " + state.modelState + ". Try again later."
            : "Remote sandbox unavailable.",
          503,
        );
      if (busy || state.modelState === "warming")
        throw new Issue("Worker busy. Retry shortly.", 429);
      busy = true;
      const stop = new AbortController();
      const cancel = () => stop.abort();
      res.once("close", cancel);
      try {
        const output = await child(
          ai ? model : null,
          data,
          AbortSignal.any([controller.signal, stop.signal]),
        );
        if (output.error) throw new Issue(output.error, 422);
        return output;
      } finally {
        busy = false;
        res.off("close", cancel);
      }
    },
    async close() {
      controller.abort();
      await boot;
      if (dir) await rm(dir, { recursive: true, force: true });
    },
  };
}
