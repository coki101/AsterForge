import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
const root = "forge/web/dist/";
const read = (p) => readFileSync(root + p, "utf8");
let html = read("index.html")
  .replace("connect-src", "font-src 'self' data:; connect-src")
  .replace("script-src 'self' 'wasm-unsafe-eval'; ", "");
for (const name of readdirSync(root + "assets")) {
  const path = "assets/" + name;

  if (name.endsWith(".svg")) {
    html = html.replaceAll(
      "/" + path,
      "data:image/svg+xml;base64," + Buffer.from(read(path)).toString("base64"),
    );
  }
}
for (const ext of ["css", "js"]) {
  const re =
    ext === "js"
      ? /<script [^>]*src="\/([^"]+)"><\/script>/
      : /<link rel="stylesheet" [^>]*href="\/([^"]+)">/;
  const source = read(html.match(re)[1]).replace(
    /\/assets\/[^"']+\.svg/g,
    (path) =>
      "data:image/svg+xml;base64," +
      Buffer.from(read(path.slice(1))).toString("base64"),
  );
  const embedded = source.replace(
    /\/assets\/[^"'() ]+\.woff2/g,
    (path) =>
      "data:font/woff2;base64," +
      readFileSync(root + path.slice(1)).toString("base64"),
  );
  const digest = createHash("sha256").update(embedded).digest("base64");
  const type = ext === "js" ? "script" : "style";
  html = html
    .replace(re, () =>
      ext === "js"
        ? '<script type="module">' + embedded + "</script>"
        : "<style>" + embedded + "</style>",
    )
    .replace(
      "connect-src",
      type +
        "-src 'sha256-" +
        digest +
        "'" +
        (type === "script" ? " 'wasm-unsafe-eval'" : "") +
        "; connect-src",
    );
}
writeFileSync(
  "forge/web/dist/AsterForge.html",
  html + "\n<!--\n" + read("LICENSE.txt").replaceAll("--", "—") + "\n-->",
);
