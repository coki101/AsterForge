const { chromium } = require("playwright");
const { mkdir, writeFile } = require("node:fs/promises");
const assert = require("node:assert/strict");
const dir = process.argv[3];
const sizes = [
  [1891, 876],
  [1885, 708],
  [1882, 928],
  [1905, 946],
  [1904, 942],
  [1894, 946],
  [1887, 936],
  [1894, 943],
  [1894, 947],
  [1890, 940],
  [1873, 942],
];
(async () => {
  await mkdir(dir, { recursive: true });
  const b = await chromium.launch({ executablePath: process.env.CHROME });
  try {
    const errors = [];
    const page = await b.newPage({
      reducedMotion: "reduce",
      viewport: { width: 1891, height: 876 },
    });
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    page.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.status());
    });
    page.on("requestfailed", (r) => errors.push(r.failure().errorText));
    await page.goto(process.argv[2], { timeout: 60000 });
    await page.waitForSelector("#goal");
    const load = await page.evaluate(
      () => performance.getEntriesByType("navigation")[0].loadEventEnd,
    );
    const sections = page.locator("main,#tour > section,footer");
    assert.equal(await sections.count(), 11);
    const metrics = [];
    for (const [index, [width, height]] of [
      ...sizes,
      [360, 800],
      [390, 844],
      [768, 1024],
      [1440, 900],
      [3840, 2160],
    ].entries()) {
      await page.setViewportSize({ width, height });
      const section = sections.nth(index < 11 ? index : 0);
      await section.evaluate((el, i) => {
        const offsets = [0, 64, 156, 79, 216, 208, 250, 184, 164, 64, 0];
        window.scrollTo({
          top:
            i === 0 || i > 10
              ? 0
              : el.getBoundingClientRect().top + scrollY - offsets[i],
          behavior: "instant",
        });
      }, index);
      await page.evaluate(() => document.fonts.ready);
      const metric = await section.evaluate((el) => {
        const h = el.querySelector("h1,h2"),
          r = h.getBoundingClientRect(),
          css = getComputedStyle(h);
        return {
          width: innerWidth,
          height: innerHeight,
          x: Math.round(r.x),
          y: Math.round(r.y),
          lines: Math.round(r.height / parseFloat(css.lineHeight)),
          font: css.fontSize,
          color: css.color,
          overflow: document.documentElement.scrollWidth - innerWidth,
        };
      });
      metrics.push(metric);
      const name =
        index < 11
          ? "section-" + String(index + 1).padStart(2, "0")
          : "view-" + width;
      await page.screenshot({
        path: dir + "/" + name + ".png",
        animations: "disabled",
      });
    }
    console.log(
      load,
      errors,
      metrics.map((x) => x.overflow),
    );
    await writeFile(
      dir + "/metrics.json",
      JSON.stringify({ load, errors, metrics }, null, 2),
    );
    assert.deepEqual(errors, []);
    assert(metrics.every((x) => x.overflow <= 0));
  } finally {
    await b.close();
  }
})();
