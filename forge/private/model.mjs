import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile, rename } from "node:fs/promises";
import { modelFile } from "./core/local.ts";
import { dirname } from "node:path";
if (process.env.AI_DEFAULT_PROVIDER === "local") {
  const sha =
    "2e8040ceae7815abe0dcb3540b9995eaa1fa0d2ca9e797d0a635ae4433c68c2d";
  const valid = (b) => createHash("sha256").update(b).digest("hex") === sha;
  await mkdir(dirname(modelFile), { recursive: true });
  if (!valid(await readFile(modelFile).catch(() => Buffer.alloc(0)))) {
    const r = await fetch(
      "https://huggingface.co/bartowski/SmolLM2-135M-Instruct-GGUF/resolve/09816acd5d99df7be770d85ea30822623dab342c/SmolLM2-135M-Instruct-Q4_K_M.gguf",
      { signal: AbortSignal.timeout(150000) },
    );
    if (!r.ok) throw Error("Model unavailable " + r.status);
    const bytes = Buffer.from(await r.arrayBuffer());
    if (!valid(bytes)) throw Error("Incorrect model digest");
    await writeFile(modelFile + ".tmp", bytes);
    await rename(modelFile + ".tmp", modelFile);
  }
}
if (process.env.AI_DEFAULT_PROVIDER === "local") {
  const { generate } = await import("./core/local.ts");
  const probe = await generate(
    "Say hello in one word.",
    "prometheus",
    AbortSignal.timeout(60000),
    async () => {},
  );
  if (!probe.output.text?.trim()) throw Error("Local inference unavailable");
  console.log("ASTER local inference ready");
}
