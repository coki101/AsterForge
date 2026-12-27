import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { createOllamaGateway, validateChat } from "../asterforge-ollama.mjs";
import { consumeChatStream } from "../../src/asterforge/ollama-stream.ts";
import { validateGraph } from "../../src/asterforge/flow-graph.ts";

async function serve(handler) {
  const server = createServer(handler);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return {
    url: "http://127.0.0.1:" + server.address().port,
    close: () => {
      server.closeAllConnections();
      server.close();
    },
  };
}
const key = "test-only";
const headers = {
  "X-Session-API-Key": key,
  "Content-Type": "application/json",
};
const turn = {
  model: "test:1b",
  messages: [{ role: "user", content: "hello" }],
  options: { temperature: 0.5 },
};
test("gateway rejects unapproved models, malformed turns and unsafe options", () => {
  assert.throws(() => validateChat({ ...turn, model: "test:cloud" }));
  assert.throws(() =>
    validateChat({ ...turn, options: { num_ctx: 10000000 } }),
  );
  assert.throws(() =>
    validateChat({ ...turn, messages: [{ role: "tool", content: "run" }] }),
  );
  assert.equal(validateChat(turn).stream, true);
});
test("mock Ollama: actual HTTP proxy, auth, origin, catalogue and streamed frames", async () => {
  const upstream = await serve((req, res) => {
    res.setHeader("Content-Type", "application/json");
    if (req.url === "/api/tags")
      return res.end(
        JSON.stringify({
          models: [{ name: "test:1b", size: 123 }, { name: "remote:cloud" }],
        }),
      );
    if (req.url === "/api/version")
      return res.end(JSON.stringify({ version: "MOCK" }));
    if (req.url === "/api/chat") {
      res.setHeader("Content-Type", "application/x-ndjson");
      res.write('{"message":{"content":"mock "},"done":false}\n');
      return res.end('{"message":{"content":"answer"},"done":true}\n');
    }
    res.writeHead(404);
    res.end("{}");
  });
  const gateway = createOllamaGateway({
    sessionApiKey: key,
    env: { ASTERFORGE_OLLAMA_ENABLED: "1", OLLAMA_BASE_URL: upstream.url },
  });
  const app = await serve((req, res) => {
    if (!gateway(req, res)) {
      res.writeHead(404);
      res.end();
    }
  });
  try {
    assert.equal((await fetch(app.url + "/asterforge-ai/status")).status, 403);
    assert.equal(
      (
        await fetch(app.url + "/asterforge-ai/status", {
          headers: { ...headers, Origin: "https://evil.example" },
        })
      ).status,
      403,
    );
    assert.equal(
      (
        await fetch(app.url + "/asterforge-ai/status", {
          headers: { ...headers, "X-Forwarded-Host": "public.example" },
        })
      ).status,
      403,
    );
    const status = await fetch(app.url + "/asterforge-ai/status", {
      headers,
    }).then((r) => r.json());
    assert.deepEqual(
      status.models.map((m) => m.name),
      ["test:1b"],
    );
    const missing = await fetch(app.url + "/asterforge-ai/chat", {
      method: "POST",
      headers,
      body: JSON.stringify({ ...turn, model: "missing" }),
    });
    assert.equal(missing.status, 404);
    const r = await fetch(app.url + "/asterforge-ai/chat", {
      method: "POST",
      headers,
      body: JSON.stringify(turn),
    });
    assert.equal(r.status, 200);
    assert.equal(await consumeChatStream(r.body, () => {}), "mock answer");
  } finally {
    app.close();
    upstream.close();
  }
});
test("mock chunk boundaries: UTF-8 fragments, truncated streams and upstream errors", async () => {
  function stream(text) {
    const bytes = new TextEncoder().encode(text);
    return new ReadableStream({
      start(c) {
        for (const b of bytes) c.enqueue(Uint8Array.of(b));
        c.close();
      },
    });
  }
  const chunks = [];
  assert.equal(
    await consumeChatStream(
      stream('{"message":{"content":"olé"},"done":false}\n{"done":true}'),
      (d) => chunks.push(d),
    ),
    "olé",
  );
  assert.deepEqual(chunks, ["olé"]);
  await assert.rejects(
    consumeChatStream(
      stream('{"message":{"content":"partial"},"done":false}\n'),
      () => {},
    ),
    /disconnected/,
  );
  await assert.rejects(
    consumeChatStream(stream('{"error":"mock error"}\n'), () => {}),
    /mock error/,
  );
});
test("graph validates dependencies, missing model, future nodes and cycles", () => {
  const node = (id, kind, config = {}) => ({
    id,
    kind,
    name: id,
    x: 0,
    y: 0,
    prompt: "",
    model: "",
    profile: "",
    ...config,
  });
  const graph = {
    nodes: [
      node("r", "Result"),
      node("m", "Ollama Model", { model: "test:1b" }),
      node("t", "Manual Trigger"),
      node("p", "AI Prompt", { prompt: "summarise" }),
    ],
    edges: [
      { from: "t", to: "p" },
      { from: "p", to: "m" },
      { from: "m", to: "r" },
    ],
  };
  assert.deepEqual(
    validateGraph(graph, ["test:1b"]).order.map((n) => n.id),
    ["t", "p", "m", "r"],
  );
  assert.deepEqual(validateGraph(graph, ["test:1b"]).errors, []);
  assert.match(validateGraph(graph, []).errors.join(), /installed model/);
  assert.match(
    validateGraph(
      { ...graph, edges: [...graph.edges, { from: "m", to: "p" }] },
      ["test:1b"],
    ).errors.join(),
    /Cycles/,
  );
  assert.match(
    validateGraph(
      { ...graph, nodes: [...graph.nodes, node("s", "Schedule Trigger")] },
      ["test:1b"],
    ).errors.join(),
    /not implemented/,
  );
});

test("mock Ollama gateway: timeout and disabled or unsafe configuration fail closed", async () => {
  const upstream = await serve((_req, _res) => {});
  const timeoutGateway = createOllamaGateway({
    sessionApiKey: key,
    env: {
      ASTERFORGE_OLLAMA_ENABLED: "1",
      OLLAMA_BASE_URL: upstream.url,
      OLLAMA_TIMEOUT_MS: "1000",
    },
  });
  const app = await serve((req, res) => timeoutGateway(req, res));
  const invalidGateway = createOllamaGateway({
    sessionApiKey: key,
    env: {
      ASTERFORGE_OLLAMA_ENABLED: "1",
      OLLAMA_BASE_URL: "https://example.com",
    },
  });
  const invalid = await serve((req, res) => invalidGateway(req, res));
  try {
    assert.equal(
      (await fetch(app.url + "/asterforge-ai/status", { headers })).status,
      504,
    );
    assert.equal(
      (await fetch(invalid.url + "/asterforge-ai/status", { headers })).status,
      503,
    );
  } finally {
    app.close();
    invalid.close();
    upstream.close();
  }
});

test("graph accepts true/false branches and rejects unauthorized tool", () => {
  const node = (id, kind, config = {}) => ({
    id,
    kind,
    name: id,
    x: 0,
    y: 0,
    prompt: "",
    model: "",
    profile: "",
    ...config,
  });
  const graph = {
    nodes: [
      node("t", "Manual Trigger"),
      node("c", "Condition", { prompt: "yes" }),
      node("a", "Tool Execution", { prompt: "trim" }),
      node("b", "Tool Execution", { prompt: "length" }),
      node("m", "Merge"),
      node("r", "Result"),
    ],
    edges: [
      { from: "t", to: "c" },
      { from: "c", to: "a", branch: "true" },
      { from: "c", to: "b", branch: "false" },
      { from: "a", to: "m" },
      { from: "b", to: "m" },
      { from: "m", to: "r" },
    ],
  };
  assert.deepEqual(validateGraph(graph, []).errors, []);
  assert.match(
    validateGraph(
      {
        ...graph,
        nodes: graph.nodes.map((n) =>
          n.id === "a" ? { ...n, prompt: "shell" } : n,
        ),
      },
      [],
    ).errors.join(),
    /authorized text tool/,
  );
  assert.match(
    validateGraph(
      { ...graph, edges: graph.edges.filter((e) => e.branch !== "false") },
      [],
    ).errors.join(),
    /both branch ports/,
  );
});
