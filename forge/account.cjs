// Exercise a disposable account against a running studio with real public data.
const { chromium } = require("playwright");
const { randomUUID } = require("node:crypto");
const assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME });
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  const name = "check" + randomUUID().slice(0, 10),
    pass = randomUUID();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("dialog", (dialog) => dialog.accept());
  const open = async (label) => {
    await p.click(".drawer");
    await p.locator("aside").getByText(label, { exact: true }).click();
  };
  const login = async (id) => {
    await p.fill("#username", name);
    await p.fill("#pass", pass);
    await p.click(id);
    await p.waitForURL(/#studio$/, { timeout: 75000 });
  };
  try {
    await p.goto(process.argv[2]);
    await p.click("#phantom");
    assert.match(await p.innerText("#wallet"), /Phantom/);
    await p.locator(".list button").nth(2).click();
    await p.click(".drawer");
    await p.keyboard.press("Escape");
    assert.equal(await p.getAttribute(".drawer", "aria-expanded"), "false");
    await p.fill("#target", "So11111111111111111111111111111111111111112");
    await p.check("[data-access='5']");
    await p.click("#run");
    await login("#register");
    assert.equal(
      await p.inputValue("#target"),
      "So11111111111111111111111111111111111111112",
    );
    await p.click("#run");
    await p.waitForURL(/#runs$/, { timeout: 60000 });
    await p.waitForSelector("#remote button");
    if (!(await p.locator("pre").count()))
      await p.locator("#remote button").first().click();
    await p
      .getByText("Download report", { exact: true })
      .waitFor({ timeout: 60000 });
    assert.match(await p.innerText("pre"), /Solana Mainnet/);
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await p.reload();
    await open("Sign in");
    await login("#login");
    await open("Agents");
    await p.click("[data-load]");
    assert.equal(
      await p.inputValue("#target"),
      "So11111111111111111111111111111111111111112",
    );
    await open("Runs");
    await p.locator("#remote button").first().click();
    await p.getByText("Download report", { exact: true }).waitFor();
    await open("Settings");
    await p.getByText("Account & deletion").click();
    await Promise.all([
      p.waitForResponse(
        (r) =>
          r.url().endsWith("/delete") &&
          r.request().method() === "POST" &&
          r.ok(),
      ),
      p.click("#erase"),
    ]);
    assert.deepEqual(errors, []);
    console.log("Mobile session, source check, history, deletion OK");
  } catch (e) {
    console.error(
      e.message.slice(0, 350),
      errors,
      await p.locator("output").allTextContents(),
    );
    process.exitCode = 1;
  } finally {
    await b.close();
  }
})();
