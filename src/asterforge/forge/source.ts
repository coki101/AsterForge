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
  if (!files["index.html"]?.trim()) throw Error("Missing HTML");
  if (!/<(main|body|section|div|form|h1)\b/i.test(files["index.html"]))
    throw Error("No content element");
  for (const path of ["app.js", "style.css"])
    if (files["index.html"].includes('"' + path + '"') && !files[path]?.trim())
      throw Error("Missing " + path);
}
