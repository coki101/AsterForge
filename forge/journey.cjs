// Explicit opt-in only. Creates and deletes one disposable account per specialty.
const { chromium } = require("playwright");
const { randomUUID } = require("node:crypto");
const { readFile } = require("node:fs/promises");
const assert = require("node:assert/strict");
const url = new URL(process.argv[2]);
assert(
  [
    "http://127.0.0.1:4411",
    "https://asterforge-design-preview.onrender.com",
  ].includes(url.origin),
);
const missions = [
  ["octocat/Hello-World", "Describe one observation about the repository."],
  [
    "coki101/AsterForge/commit/4cdf30c67aa16448113ba43b54cb988192aa2dd1",
    "Describe one change from the commit.",
  ],
  [
    "So11111111111111111111111111111111111111112",
    "State the mint address from the report.",
  ],
];
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME });
  try {
    for (const [index, [target, goal]] of missions.entries()) {
      if (process.env.SPECIALTY && Number(process.env.SPECIALTY) !== index)
        continue;
      const credentials = {
        name: "qa" + randomUUID().slice(0, 10),
        password: randomUUID(),
      };
      let token, base;
      const open = async () => {
        const p = await browser.newPage({
          viewport: { width: 390, height: 844 },
          reducedMotion: "reduce",
        });
        p.setDefaultTimeout(75000);
        p.on("dialog", (d) => d.accept());
        p.on("response", async (r) => {
          if (
            r.ok() &&
            r.request().method() === "POST" &&
            /\/(register|login)$/.test(r.url())
          ) {
            base = new URL(r.url()).origin;
            token = (await r.json()).token;
          }
        });
        return p;
      };
      let p = await open();
      const login = async (id) => {
        await p.fill("#username", credentials.name);
        await p.fill("#pass", credentials.password);
        await p.click(id);
        await p.waitForURL(/#studio$/);
      };
      const button = (name) => p.getByRole("button", { name, exact: true });
      const report = async () => {
        await p.waitForSelector("#remote button");
        if (!(await p.locator(".report").count()))
          await p.locator("#remote button").first().click();
        await button("Download report").waitFor();
      };
      try {
        await p.goto(url.href);
        await p.locator(".list button").nth(index).click();
        await p.fill("#goal", goal);
        await p.fill("#target", target);
        await p.check("[data-access='" + (index === 2 ? 5 : 2) + "']");
        await p.click("#run");
        await login("#register");
        assert.equal(await p.inputValue("#goal"), goal);
        if (process.env.LIVE_HOSTED === "1") {
          await p.fill(
            "#sourceCode",
            "[6*7,typeof fetch,typeof process].join(',')",
          );
          await p.click("#remoteJS");
          await p.waitForFunction(
            () =>
              document.querySelector("#remoteResult").textContent ===
              "Result · 42,undefined,undefined",
          );
          const generated = p.waitForResponse(
            (r) =>
              r.url().endsWith("/generate") && r.request().method() === "POST",
            { timeout: 135000 },
          );
          await p.click("#cloud");
          assert.equal((await generated).status(), 200);
          await p.waitForFunction(
            () =>
              document.querySelector("#cloudAnswer").textContent !==
              "Generating on server…",
            null,
            { timeout: 135000 },
          );
          const draft = await p.innerText("#cloudAnswer");
          assert(
            draft.length > 0 &&
              !/unavailable|timed out|busy|loading|warming/i.test(draft),
          );
          console.log(
            "Hosted draft length",
            draft.length,
            "and remote QuickJS OK",
          );
        }
        await p.click("#save");
        await p
          .locator("output")
          .filter({ hasText: "Private version" })
          .waitFor();
        let dropped = false;
        if (url.hostname === "127.0.0.1") {
          await p.route("**/runs", async (route) => {
            if (route.request().method() !== "POST" || dropped)
              return route.continue();
            const committed = await route.fetch();
            assert.ok(committed.ok());
            dropped = true;
            await route.abort("connectionreset");
          });
        }
        await p.locator("#run").dblclick();
        await p.waitForURL(/#runs$/);
        await report();
        assert.match(await p.innerText(".report pre"), /completed/);
        if (url.hostname === "127.0.0.1") assert.ok(dropped);
        const jobs = await fetch(base + "/runs", {
          headers: { origin: url.origin, authorization: "Bearer " + token },
        });
        assert.equal((await jobs.json()).length, 1);
        let analysis;
        if (process.env.LIVE_LOCAL === "1" || process.env.LIVE_HOSTED === "1") {
          await button(
            process.env.LIVE_HOSTED === "1"
              ? "Analyze on server"
              : "Analyze with local OpenHands",
          ).click();
          await button("Save private analysis").waitFor({ timeout: 185000 });
          analysis = await p.innerText(".report [aria-live]");
          assert.ok(analysis.trim());
          await button("Save private analysis").click();
          await p
            .getByText("Saved to private history.", { exact: true })
            .waitFor();
        }
        const [dl] = await Promise.all([
          p.waitForEvent("download"),
          button("Download report").click(),
        ]);
        const data = JSON.parse(await readFile(await dl.path(), "utf8"));
        assert.ok(data.sources.length);
        if (analysis) assert.equal(data.analysis, analysis);
        await p.close();
        p = await open();
        await p.goto(url.href + "#account");
        await login("#login");
        await p.goto(url.href + "#runs");
        await report();
        if (analysis)
          assert.equal(await p.innerText(".report [aria-live]"), analysis);
        console.log(
          index,
          "mission, events, download, fresh browser context, history OK. Generated analysis:",
          !!analysis,
        );
      } catch (e) {
        console.error(
          index,
          e.message.slice(0, 250),
          await p
            .locator("output,.report p")
            .allTextContents()
            .catch(() => []),
        );
        throw e;
      } finally {
        if (token) {
          const response = await fetch(base + "/delete", {
            method: "POST",
            headers: {
              origin: url.origin,
              authorization: "Bearer " + token,
              "Content-Type": "application/json",
            },
            body: "{}",
          });
          assert.ok(response.ok, "Account cleanup failed");
          console.log(index, "deleted");
        }
        await p.close();
      }
    }
  } finally {
    await browser.close();
  }
})();
