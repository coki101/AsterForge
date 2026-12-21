const { chromium } = require("playwright");
const { randomUUID } = require("node:crypto");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const url = new URL(process.argv[2]),
  dir = process.argv[3];
assert(
  [
    "http://127.0.0.1:4411",
    "https://asterforge-design-preview.onrender.com",
  ].includes(url.origin),
);
fs.mkdirSync(dir, { recursive: true });
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME,
    args: [
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
    ],
  });
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const name = "qa" + randomUUID().slice(0, 8),
    password = randomUUID();
  const click = (s) =>
    p.getByRole("button", { name: s, exact: true }).first().click();
  const link = (s) =>
    p.getByRole("link", { name: s, exact: true }).first().click();
  const wait = (s) => p.getByText(s, { exact: true }).first().waitFor();
  const errors = [];
  p.setDefaultTimeout(18000);
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 130));
  });
  p.on("dialog", (d) => d.accept());
  let token, base;
  p.on("response", async (r) => {
    if (
      r.request().method() === "POST" &&
      /\/(register|login)$/.test(r.url()) &&
      r.ok()
    ) {
      base = new URL(r.url()).origin;
      token = (await r.json()).token;
    }
    if (r.status() >= 400) console.log(r.status(), new URL(r.url()).pathname);
  });
  const jump = async (path) =>
    p.evaluate((x) => (location.hash = "command/" + x), path);
  const audit = async () => {
    await p.evaluate(
      fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8"),
    );
    const issues = await p.evaluate(async () => {
      const result = await window.axe.run();
      return result.violations.map((v) => [
        v.id,
        v.nodes[0].html.slice(0, 100),
      ]);
    });
    console.log("axe", issues);
  };
  async function capture(view) {
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [768, 1024],
      [1440, 900],
      [1891, 1080],
      [2560, 1440],
      [3840, 2160],
    ]) {
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(380);
      const size = await p
        .locator(".shell main")
        .evaluate((x) => [x.scrollWidth, x.clientWidth]);
      console.log(view, width, size);
      assert(size[0] <= size[1] + 1);
      if ([390, 1440, 3840].includes(width))
        await p.screenshot({
          path: dir + "/Command-" + view + "-" + width + ".png",
        });
      if (width === 390) {
        await click("Toggle sidebar");
        await p.locator(".shell aside").waitFor();
        await p.keyboard.press("Escape");
      }
      if (width === 1440) await audit();
    }
    await p.setViewportSize({ width: 1440, height: 900 });
  }
  try {
    const began = Date.now();
    await p.goto(url.href);
    await p.locator('a[href="#command"]').first().click();
    await p.getByRole("button", { name: "Sign in or register" }).waitFor();
    console.log("Home to guest ms", Date.now() - began);
    await click("Sign in or register");
    await p.fill("#username", name);
    await p.fill("#pass", password);
    await p.click("#register");
    await p.locator(".metrics").waitFor();
    await p.locator(".engine canvas").waitFor();
    await link("Agent Library");
    await p.locator(".spec canvas").nth(5).waitFor();
    await capture("Library");
    await click("List");
    await click("Grid");
    await link("View Details");
    await p.getByRole("link", { name: /Back to Library/ }).waitFor();
    await p.locator(".bio a").filter({ hasText: "Create Agent" }).click();
    await p.locator(".wizard").waitFor();
    if (await p.getByText("Select specialty", { exact: true }).count())
      await click("Continue");
    await p.getByLabel("Agent name").fill("Atlas Research");
    await click("Continue");
    await click("Continue");
    await p.locator(".wizard input[type=checkbox]").check();
    await p.getByLabel("Public target").fill("octocat/Hello-World");
    await click("Continue");
    await wait("Review permissions");
    await p.locator(".wizard input[type=checkbox]").check();
    for (let i = 0; i < 3; i++) await click("Continue");
    await click("Save agent");
    await wait("Atlas Research");
    await link("Edit / Rename");
    await p.getByLabel("Agent name").fill("Atlas Reference");
    for (let i = 0; i < 3; i++) await click("Continue");
    await wait("Review permissions");
    await p.locator(".wizard input[type=checkbox]").check();
    for (let i = 0; i < 3; i++) await click("Continue");
    await click("Save agent");
    await wait("Atlas Reference");
    await click("Run");
    await p
      .locator(".shell .report pre")
      .filter({ hasText: /completed|failed/ })
      .waitFor({ timeout: 55000 });
    console.log(
      "Mission completed",
      await p
        .locator(".shell .report pre")
        .evaluate((x) => x.innerText.includes("completed")),
    );
    await p.keyboard.press("Control+k");
    await p.getByLabel("Search workspace").fill("Atlas Reference");
    await p.locator(".result").filter({ hasText: "Agents" }).first().click();
    await click("Duplicate");
    await wait("Atlas Reference copy");
    await click("Restore");
    await click("Archive");
    await click("Restore");
    await p
      .locator(".shell button")
      .filter({ hasText: "Archive" })
      .first()
      .waitFor();
    await click("Delete");
    await p.waitForURL(/#command\/agents$/);
    await link("Notifications");
    await p.locator(".event button").first().waitFor();
    await click("Mark all read");
    await p
      .locator(".shell .event button")
      .first()
      .waitFor({ state: "detached" });
    await link("Overview");
    await p.locator(".metrics").waitFor();
    await p.locator(".engine canvas").waitFor();
    await capture("Overview");
    for (const page of [
      "integrations",
      "settings",
      "history",
      "network",
      "knowledge",
      "plans",
      "missions",
    ]) {
      await jump(page);
      await p.waitForTimeout(450);
    }
    await click("Toggle sidebar");
    await p.locator(".compact").waitFor();
    await click("Toggle sidebar");
    await p.locator(".compact").waitFor({ state: "detached" });
    await p.locator('header a[aria-label="Create Agent"]').first().click();
    await p.locator(".wizard").waitFor();
    await click("Save draft");
    await link("Resume draft");
    await p.getByLabel("Agent name").waitFor();
    await link("Agent Studio");
    await p.locator("#run").waitFor();
    assert.deepEqual(errors, []);
    console.log("Command journey OK");
  } catch (e) {
    console.error(e.message.slice(0, 400));
    console.log((await p.locator("body").innerText()).slice(-400));
    await p.screenshot({ path: dir + "/failure.png" });
    process.exitCode = 1;
  } finally {
    if (token) {
      const r = await fetch(base + "/delete", {
        method: "POST",
        headers: {
          origin: url.origin,
          authorization: "Bearer " + token,
          "Content-Type": "application/json",
        },
        body: "{}",
      });
      console.log("Temporary account removed", r.ok);
    }
    await browser.close();
  }
})();
