const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME });
  try {
    for (const width of [390, 1440]) {
      const page = await b.newPage({ viewport: { width, height: 900 } });
      page.on("pageerror", (err) => console.error(err.message));
      page.on("console", (msg) => {
        if (msg.type() === "error") console.error(msg.text().slice(0, 200));
      });
      await page.goto(process.argv[2] + "#studio");
      await page.fill(
        "#sourceCode",
        "const x = 6 * 7; if (typeof fetch !== 'undefined') throw Error('network'); x",
      );
      await page.click("#execute");
      await page.waitForFunction(
        () => document.querySelector("#result").textContent.includes("42"),
        null,
        { timeout: 10000 },
      );
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await page.fill("#sourceCode", "while(true){}");
      await page.click("#execute");
      await page.waitForFunction(
        () =>
          /interrupt|time limit/i.test(
            document.querySelector("#result").textContent,
          ),
        null,
        { timeout: 10000 },
      );
      console.log(width, "sandbox OK");
      if (process.env.LIVE_LOCAL === "1" && width === 1440) {
        page.on("dialog", (d) => d.accept());
        await page.fill(
          "#goal",
          "What is the capital of Portugal? Only return its name.",
        );
        await page.click("#generate");
        await page.waitForFunction(
          () => !document.querySelector("#generate").disabled,
          null,
          { timeout: 185000 },
        );
        const answer = await page.innerText("#answer");
        assert.match(answer, /Lisbon|Lisboa/i);
        console.log("OpenHands response OK");
      }
      await page.close();
    }
  } finally {
    await b.close();
  }
})();
