import { timingSafeEqual } from "node:crypto";
import { once } from "node:events";

// Same-origin, loopback-only gateway. Never accept a URL or credentials from the client.
const PREFIX = "/asterforge-ai/";
const loopback = new Set(["127.0.0.1", "localhost", "[::1]"]);
const fail = (status, message) => Object.assign(new Error(message), { status });
const json = (res, status, value) => {
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(JSON.stringify(value));
};
export function authorized(req, key) {
  try {
    const host = new URL("http://" + req.headers.host);
    const origin = req.headers.origin;
    const supplied = req.headers["x-session-api-key"];
    const forwarded = req.headers["x-forwarded-host"];
    const external =
      typeof forwarded === "string"
        ? new URL("http://" + forwarded.split(",")[0].trim())
        : host;
    return (
      loopback.has(host.hostname) &&
      loopback.has(external.hostname) &&
      (!origin ||
        (loopback.has(new URL(origin).hostname) &&
          new URL(origin).protocol === "http:")) &&
      req.headers["sec-fetch-site"] !== "cross-site" &&
      typeof supplied === "string" &&
      !!key &&
      Buffer.byteLength(supplied) === Buffer.byteLength(key) &&
      timingSafeEqual(Buffer.from(supplied), Buffer.from(key))
    );
  } catch {
    return false;
  }
}
async function readJson(req) {
  if (!String(req.headers["content-type"]).startsWith("application/json"))
    throw fail(415, "Expected JSON.");
  req.setTimeout(8000, () => req.destroy());
  const parts = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 256000) throw fail(413, "Request too large.");
    parts.push(chunk);
  }
  req.setTimeout(0);
  try {
    return JSON.parse(Buffer.concat(parts).toString());
  } catch {
    throw fail(400, "Invalid JSON.");
  }
}
export function validateChat(data) {
  if (
    !data ||
    typeof data.model !== "string" ||
    !data.model.trim() ||
    data.model.length > 200 ||
    /:cloud$|[-:]cloud(?:-|$)/i.test(data.model) ||
    !Array.isArray(data.messages) ||
    !data.messages.length ||
    data.messages.length > 100 ||
    !data.messages.every(
      (m) =>
        m &&
        ["user", "assistant", "system"].includes(m.role) &&
        typeof m.content === "string" &&
        m.content.length <= 64000,
    ) ||
    data.messages.at(-1).role !== "user"
  )
    throw fail(400, "Invalid chat, history or local model.");
  const options = {};
  const limits = {
    temperature: [0, 2, false],
    top_p: [0, 1, false],
    top_k: [1, 100, true],
    num_ctx: [512, 32768, true],
    num_predict: [1, 4096, true],
  };
  for (const [k, v] of Object.entries(data.options ?? {})) {
    const lim = limits[k];
    if (
      !Object.hasOwn(limits, k) ||
      !lim ||
      typeof v !== "number" ||
      !Number.isFinite(v) ||
      v < lim[0] ||
      v > lim[1] ||
      (lim[2] && !Number.isInteger(v))
    )
      throw fail(400, "Invalid generation option.");
    options[k] = v;
  }
  return {
    model: data.model,
    messages: data.messages.map((m) => ({ role: m.role, content: m.content })),
    options: { num_predict: 2048, ...options },
    stream: true,
  };
}
/** @param {{sessionApiKey?: string|null, env?: NodeJS.ProcessEnv, basePath?: string}} config */
export function createOllamaGateway({
  sessionApiKey = null,
  env = process.env,
  basePath = "/",
} = {}) {
  const prefix = basePath.replace(/\/$/, "") + PREFIX;
  let active = false;
  const enabled = env.ASTERFORGE_OLLAMA_ENABLED === "1";
  let base;
  try {
    const u = new URL(env.OLLAMA_BASE_URL || "http://127.0.0.1:11434");
    if (
      u.protocol === "http:" &&
      loopback.has(u.hostname) &&
      !u.username &&
      !u.password &&
      u.pathname === "/" &&
      !u.search &&
      !u.hash
    )
      base = u.origin;
  } catch {}
  const timeout = Math.min(
    300000,
    Math.max(1000, Number(env.OLLAMA_TIMEOUT_MS) || 120000),
  );
  async function handle(req, res, path) {
    if (!enabled)
      return json(res, 503, {
        error: "Ollama gateway disabled. Enable it in the local launcher.",
      });
    if (!authorized(req, sessionApiKey))
      return json(res, 403, { error: "Local authenticated session required." });
    if (!base) return json(res, 503, { error: "Invalid local Ollama URL." });
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    const disconnect = () => controller.abort();
    res.on("close", disconnect);
    let acquired = false;
    const call = (route, init = {}) =>
      fetch(base + route, {
        ...init,
        signal: controller.signal,
        redirect: "error",
      });
    try {
      if (path === "status" && req.method === "GET") {
        const [tags, version] = await Promise.all([
          call("/api/tags"),
          call("/api/version"),
        ]);
        if (!tags.ok) throw fail(502, "Ollama model catalogue request failed.");
        const data = await tags.json();
        if (!Array.isArray(data.models))
          throw fail(502, "Invalid Ollama model catalogue.");
        const models = data.models
          .filter(
            (m) =>
              typeof m.name === "string" &&
              !m.remote_host &&
              !/:cloud$|[-:]cloud(?:-|$)/i.test(m.name),
          )
          .map((m) => ({
            name: m.name,
            family: m.details?.family ?? null,
            size: m.size ?? null,
            parameters: m.details?.parameter_size ?? null,
          }));
        const ver = version.ok ? await version.json() : {};
        return json(res, 200, {
          version: typeof ver.version === "string" ? ver.version : null,
          models,
          defaultModel: models.some((m) => m.name === env.OLLAMA_DEFAULT_MODEL)
            ? env.OLLAMA_DEFAULT_MODEL
            : null,
        });
      }
      if (path !== "chat" || req.method !== "POST")
        return json(res, 404, { error: "Unknown gateway operation." });
      if (active)
        throw fail(
          429,
          "Local model busy. Try again after generation finishes.",
        );
      active = acquired = true;
      const payload = validateChat(await readJson(req));
      const tags = await call("/api/tags");
      if (!tags.ok) throw fail(502, "Model discovery failed.");
      const catalogue = await tags.json();
      if (
        !catalogue.models?.some(
          (m) => m.name === payload.model && !m.remote_host,
        )
      )
        throw fail(404, "Selected local model is not installed.");
      const upstream = await call("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!upstream.ok || !upstream.body)
        throw fail(
          upstream.status === 404 ? 404 : 502,
          "Ollama rejected generation. Check model and options.",
        );
      res.writeHead(200, {
        "Content-Type": "application/x-ndjson",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "X-Accel-Buffering": "no",
      });
      let total = 0;
      for await (const chunk of upstream.body) {
        total += chunk.length;
        if (total > 4_000_000)
          throw fail(502, "Generation exceeded response limit.");
        if (!res.write(chunk))
          await once(res, "drain", { signal: controller.signal });
      }
      res.end();
    } catch (error) {
      if (res.destroyed) return;
      const message = controller.signal.aborted
        ? "Ollama request cancelled or timed out."
        : error.status
          ? error.message
          : "Ollama unavailable. Start the local service and retry.";
      if (res.headersSent)
        res.end("\n" + JSON.stringify({ error: message }) + "\n");
      else
        json(res, error.status || (controller.signal.aborted ? 504 : 503), {
          error: message,
        });
    } finally {
      clearTimeout(timer);
      res.off("close", disconnect);
      if (acquired) active = false;
    }
  }
  return (req, res) => {
    const url = req.url ?? "";
    if (!url.startsWith(prefix)) return false;
    void handle(req, res, url.slice(prefix.length));
    return true;
  };
}
