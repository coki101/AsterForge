const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch(
    process.env.CHROME ? { executablePath: process.env.CHROME } : {},
  );
  try {
    for (const [width, height] of [
      [1891, 876],
      [390, 844],
      [360, 800],
      [1440, 900],
      [768, 1024],
      [320, 640],
      [3840, 2160],
    ]) {
      const p = await b.newPage({
        viewport: { width, height },
        reducedMotion: "reduce",
      });
      p.setDefaultTimeout(10000);
      p.setDefaultNavigationTimeout(60000);
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      const check = async () =>
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          String(width),
        );
      await p.goto(process.argv[2]);
      await p.waitForSelector("#goal");
      await check();
      if ([1891, 390].includes(width))
        await p.screenshot({ path: "Forge-" + width + ".png" });
      if (width === 1891)
        await p.screenshot({ path: "sections.png", fullPage: true });
      const click = (s) => p.getByText(s, { exact: true }).first().click();
      await p.locator(".list button").nth(1).click();
      await check();
      await p.fill("#goal", "Check the release");
      await click("Checklist");
      await click("Save draft");
      await p.reload();
      assert.equal(await p.inputValue("#goal"), "Check the release");
      await Promise.all([p.waitForEvent("download"), click("Export JSON")]);
      await click("Duplicate");
      await click("Save draft");
      await click("Archive");
      if (width <= 900) await click("Menu");
      await p.locator("aside").getByText("Agents", { exact: true }).click();
      await p.locator("[data-load]").last().click();
      if (width <= 900) await click("Menu");
      await click("Settings");
      await p.fill("#memory", "project context");
      await click("Save draft");
      await click("Clear memory");
      assert.equal(await p.inputValue("#memory"), "");
      await click("Edit mission");
      await p.fill("#goal", "password=example");
      await click("Save draft");
      assert.match(
        await p.locator("output").innerText(),
        /credentials|secrets/i,
      );
      await p.reload();
      await p.locator(".back").click();
      await p.locator("summary").first().click();
      await p.locator("[data-step]").nth(2).click();
      await p.locator("[data-tool]").first().click();
      await p.keyboard.press("Escape");
      assert.deepEqual(errors, []);
      console.log(width, "OK");
      await p.close();
    }
  } finally {
    await b.close();
  }
})();
