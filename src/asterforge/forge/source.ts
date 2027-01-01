export type Sources = Record<string, string>;
export function splitSource(html: string): Sources {
  const files: Sources = {};
  const extract = (source: string, re: RegExp, file: string, tag: string) => {
    if ((source.match(re) || []).length !== 1) return source;
    return source.replace(re, (_, content: string) => {
      files[file] = content;
      return tag;
    });
  };
  const styled = extract(
    html,
    /<style>([\s\S]*?)<\/style>/gi,
    "style.css",
    '<link rel="stylesheet" href="style.css">',
  );
  files["index.html"] = extract(
    styled,
    /<script>([\s\S]*?)<\/script>/gi,
    "app.js",
    '<script src="app.js"></script>',
  );
  return files;
}
export function checkSource(files: Sources) {
  const entries = Object.entries(files);
  if (
    entries.length > 150 ||
    entries.reduce(
      (bytes, [, source]) => bytes + new TextEncoder().encode(source).length,
      0,
    ) > 550000
  )
    throw Error("Project exceeds 150 files or 550 KB");
  for (const [path, value] of entries) {
    if (
      typeof value !== "string" ||
      path.length > 180 ||
      !path
        .split("/")
        .every((part) => /^[a-zA-Z0-9_-][a-zA-Z0-9._-]*$/.test(part)) ||
      path.split("/").includes("node_modules")
    )
      throw Error("Invalid project path or content");
  }
  if (!files["index.html"]?.trim()) throw Error("Missing HTML");
  if (!/<(main|body|section|div|form|h1)\b/i.test(files["index.html"]))
    throw Error("No content element");
  for (const path of ["app.js", "style.css"])
    if (files["index.html"].includes('"' + path + '"') && !files[path]?.trim())
      throw Error("Missing " + path);
}
