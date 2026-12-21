// Run from the repository root with Playwright and Chrome.
const fs = require("node:fs");
const { chromium } = require("playwright");
const brand = fs
  .readFileSync("forge/web/config.ts", "utf8")
  .match(/brand = "([^"]+)"/)[1];
(async () => {
  const b = await chromium.launch(
    process.env.CHROME ? { executablePath: process.env.CHROME } : {},
  );
  try {
    const p = await b.newPage();
    const font = fs
      .readFileSync(
        "forge/web/node_modules/@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2",
      )
      .toString("base64");
    fs.mkdirSync("identity", { recursive: true });
    for (const name of [
      "mark",
      "researcher",
      "developer",
      "analyst",
      "wordmark",
    ]) {
      const wide = name === "wordmark";
      let svg = fs.readFileSync(
        "forge/web/" + (wide ? "mark" : name) + ".svg",
        "utf8",
      );
      if (wide)
        svg = svg
          .replace("48 48", "253 48")
          .replace(
            "</svg>",
            '<text x="52" y="35" stroke="none" fill="#f6f7f8" font-family="Space Grotesk,sans-serif" font-weight="bold" font-size="32" letter-spacing="-1">' +
              brand +
              "</text></svg>",
          );
      fs.writeFileSync("identity/" + name + ".svg", svg);
      fs.writeFileSync(
        "identity/" + name + "-mono.svg",
        svg.replace(/#[a-f0-9]{6}/gi, "#ffffff"),
      );
      for (const width of [4096, 512]) {
        await p.setViewportSize({
          width,
          height: wide ? Math.ceil((width * 48) / 253) : width,
        });
        await p.setContent(
          "<style>@font-face{font-family:Space Grotesk;src:url(data:font/woff2;base64," +
            font +
            ")}body{margin:0}svg{display:block;width:100%}</style>" +
            svg,
        );
        await p.evaluate(() => document.fonts.ready);
        await p.screenshot({
          path: "identity/" + name + "-" + width + ".png",
          omitBackground: true,
        });
      }
    }
  } finally {
    await b.close();
  }
})();
