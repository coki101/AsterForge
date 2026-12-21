import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
const dir = process.argv[3],
  url = process.argv[2];
const sizes = [
  [320, 568],
  [390, 844],
  [768, 1024],
  [1440, 900],
  [1891, 1080],
  [2560, 1440],
  [3840, 2160],
];
(async () => {
  fs.mkdirSync(dir, { recursive: true });
  const b = await chromium.launch({
    executablePath: process.env.CHROME,
    args: [
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
    ],
  });
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
    p.setDefaultTimeout(45000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 200));
    });
    p.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.status());
    });
    await p.addInitScript(() => {
      const gl = WebGL2RenderingContext.prototype,
        clear = gl.clear;
      window.framesDrawn = [];
      gl.clear = function (...args) {
        if (this.canvas.closest("#core"))
          window.framesDrawn.push(performance.now());
        return clear.apply(this, args);
      };
    });
    await p.goto(url, { timeout: 85000 });
    await p.waitForSelector("#core canvas");
    await p.evaluate(() => document.fonts.ready);
    await p.mouse.move(1010, 350);
    await p.waitForFunction(() => window.framesDrawn.length >= 6);
    console.log(
      "render",
      await p.evaluate(() => {
        const canvas = document.querySelector("#core canvas"),
          frames = window.framesDrawn;
        return {
          resolution: [canvas.width, canvas.height],
          fps: (1000 * (frames.length - 1)) / (frames.at(-1) - frames[0]),
          load: performance.getEntriesByType("navigation")[0].loadEventEnd,
          resources: performance
            .getEntriesByType("resource")
            .reduce((n, r) => n + r.decodedBodySize, 0),
        };
      }),
    );
    for (const [width, height] of sizes) {
      await p.setViewportSize({ width, height });
      await p.evaluate(
        () =>
          new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(() => r())),
          ),
      );
      const metrics = await p.evaluate(() => {
        const dims = (s) => document.querySelector(s).getBoundingClientRect();
        return {
          overflow: document.documentElement.scrollWidth - innerWidth,
          bar: Math.round(dims(".web3").bottom),
          actions: dims(".actions").bottom,
          clipped: [
            ...document.querySelectorAll(
              "header a,.actions>*,#chain>*,h1,h2,.grid button",
            ),
          ]
            .filter(
              (e) =>
                getComputedStyle(e).clipPath === "none" &&
                e.scrollWidth > e.clientWidth + 2,
            )
            .map((e) => e.textContent.slice(0, 25)),
        };
      });
      console.log(width, metrics);
      assert.equal(metrics.overflow, 0);
      assert(metrics.actions < height);
      assert.deepEqual(metrics.clipped, []);
      await p.screenshot({ path: dir + "/AsterForge-" + width + ".png" });
    }
    await p.setViewportSize({ width: 1440, height: 900 });
    await p.click("#motion");
    await p.waitForSelector("#core canvas", { state: "detached" });
    await p.click("#motion");
    await p.waitForSelector("#core canvas");
    await p.click('nav a[href="#ecosystem"]');
    await p.waitForFunction(
      () => document.querySelectorAll(".portrait canvas").length === 3,
    );
    await p
      .locator("#ecosystem")
      .screenshot({ path: dir + "/AsterForge-agents.png" });
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.click("header .brand");
    await p.waitForSelector("#core>svg");
    await p.click("#create");
    await p.waitForSelector("#target");
    await p.click(".back");
    await p.click(".actions a");
    await p.waitForURL(/#templates$/);
    for (const button of await p.locator("[data-tool]").all()) {
      await button.click();
      assert(await p.locator("dialog").isVisible());
      await p.keyboard.press("Escape");
    }
    for (const button of await p.locator("[data-step]").all()) {
      await button.click();
      assert.equal(await button.getAttribute("aria-pressed"), "true");
    }
    for (const summary of await p.locator("summary").all()) {
      await summary.click();
      await summary.click();
    }
    await p.setViewportSize({ width: 390, height: 844 });
    await p.click("#toggle");
    await p.keyboard.press("Escape");
    assert.equal(await p.getAttribute("#toggle", "aria-expanded"), "false");
    await p.click("#toggle");
    await p.click("#connect");
    assert.match(await p.innerText("#wallet"), /not detected/);
    await p.click("#toggle");
    await p.click("#session");
    await p.waitForSelector("#username");
    console.log("errors", errors);
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})();
