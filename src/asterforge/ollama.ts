import { consumeChatStream } from "./ollama-stream";
import { getBakedSessionApiKey } from "#/api/agent-server-config";
export type OllamaModel = {
  name: string;
  family: string | null;
  size: number | null;
  parameters: string | null;
};
export type OllamaStatus = {
  version: string | null;
  models: OllamaModel[];
  defaultModel: string | null;
};
export type ChatTurn = {
  role: "user" | "assistant" | "system";
  content: string;
};
export type GenerationOptions = {
  temperature?: number;
  top_p?: number;
  top_k?: number;
  num_ctx?: number;
};
async function request(path: string, init?: RequestInit) {
  const key = getBakedSessionApiKey();
  if (
    !key ||
    !["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname)
  )
    throw new Error("Open an authenticated local AsterForge session.");
  const res = await fetch(
    import.meta.env.BASE_URL.replace(/\/$/, "") + "/asterforge-ai/" + path,
    {
      ...init,
      headers: { "X-Session-API-Key": key, "Content-Type": "application/json" },
      cache: "no-store",
    },
  );
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(
      data.error || "Local AI gateway unavailable (" + res.status + ").",
    );
  }
  return res;
}
export async function discoverOllama(
  signal?: AbortSignal,
): Promise<OllamaStatus> {
  const result = await (await request("status", { signal })).json();
  if (!Array.isArray(result.models))
    throw new Error("Invalid model catalogue.");
  return result;
}
export async function generateChat(
  model: string,
  messages: ChatTurn[],
  options: GenerationOptions,
  signal: AbortSignal,
  onText: (delta: string) => void = () => {},
) {
  const res = await request("chat", {
    method: "POST",
    body: JSON.stringify({ model, messages, options }),
    signal,
  });
  if (!res.body) throw new Error("Streaming unavailable.");
  return consumeChatStream(res.body, onText);
}
