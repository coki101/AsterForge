import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { fail } from "./db.ts";
import { z } from "zod";
const runner = fileURLToPath(new URL("backend-child.mjs", import.meta.url));
const wasm = fileURLToPath(new URL("../../isolate/", import.meta.url));
let occupied = false;
export async function executeHandler(
  handler: string,
  request: unknown,
  state: unknown,
) {
  if (occupied) fail(429, "Application runtime busy");
  if (Buffer.byteLength(JSON.stringify({ request, state })) > 13500)
    fail(413, "Request and state exceed 13 KB");
  occupied = true;
  try {
    const child = spawn(
      process.execPath,
      [
        "--permission",
        "--allow-fs-read=" + runner,
        "--allow-fs-read=" + wasm,
        "--max-old-space-size=48",
        runner,
      ],
      {
        env: {},
        timeout: 3000,
        killSignal: "SIGKILL",
        stdio: ["pipe", "pipe", "ignore"],
      },
    );
    const raw = await new Promise<string>((resolve, reject) => {
      let text = "";
      child.on("error", reject);
      child.stdout.setEncoding("utf8");
      child.stdout.on("data", (v) => {
        text += v;
        if (text.length > 12500) child.kill("SIGKILL");
      });
      child.stdin.on("error", () => {});
      child.on("close", (code) =>
        code === 0 ? resolve(text) : reject(Error()),
      );
      child.stdin.end(JSON.stringify({ handler, input: { request, state } }));
    }).catch(() => fail(400, "Handler failed or exceeded its limits"));
    const data = JSON.parse(raw);
    if (!data || typeof data !== "object" || !Object.hasOwn(data, "response"))
      fail(400, "Return {response, state?}");
    return z
      .object({ response: z.unknown(), state: z.unknown().optional() })
      .parse(data);
  } finally {
    occupied = false;
  }
}
