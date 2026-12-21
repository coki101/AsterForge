import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { links } from "./web/config.ts";
import { wallet } from "./web/remote.js";

// Isolated browser/provider doubles. No wallet session, signing or purchase.
test("wallet rejection, account switch, disconnect and verified CA", async (t) => {
  const dom = new JSDOM(
    '<button id="phantom"></button><span id="wallet"></span><span id="mint"></span>',
  );
  t.after(() => dom.window.close());
  Object.assign(globalThis, {
    window: dom.window,
    document: dom.window.document,
  });
  const get = (id) => document.getElementById(id);
  dom.window.location.hash = "phantom-check";
  wallet();
  assert.equal(get("mint").innerHTML, "");
  await get("phantom").onclick();
  assert.match(get("wallet").textContent, /not detected/);
  const events = {};
  window.phantom = {
    solana: {
      isPhantom: true,
      on: (name, fn) => (events[name] = fn),
      connect: async () => {
        throw { code: 4001 };
      },
      disconnect: async () => events.disconnect(),
    },
  };
  await get("phantom").onclick();
  assert.match(get("wallet").textContent, /declined/);
  window.phantom.solana.connect = async () => ({ publicKey: "first" });
  await get("phantom").onclick();
  events.accountChanged("first");
  assert.match(document.querySelector("#phantom-check").textContent, /2 of 4/);
  events.accountChanged("second");
  assert.match(get("wallet").textContent, /second/);
  await get("phantom").onclick();
  assert.equal(get("wallet").textContent, "Disconnected");
  const checklist = document.querySelector("#phantom-check");
  assert.match(checklist.textContent, /4 of 4/);
  assert.doesNotMatch(checklist.textContent, /first|second/);
  dom.window.location.hash = "home";
  window.dispatchEvent(new window.Event("hashchange"));
  assert.equal(checklist.hidden, true);
  let copied = "";
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText: async (text) => (copied = text) },
  });
  t.mock.method(globalThis, "setInterval", () => 0);
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ mint: links.mint, at: Date.now() }),
  );
  links.mint = "invalid";
  wallet();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(get("mint").querySelector("a"), null);
  links.mint = "So11111111111111111111111111111111111111112";
  wallet();
  await new Promise((resolve) => setImmediate(resolve));
  await get("mint").querySelector("button").onclick();
  assert.equal(copied, links.mint);
  assert.equal(
    get("mint").querySelector("a").href,
    "https://pump.fun/coin/" + links.mint,
  );
});
