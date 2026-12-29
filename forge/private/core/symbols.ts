import { parse } from "@babel/parser";
import { posix } from "node:path";
export function syntax(name: string, source: string) {
  if (!/\.[cm]?[jt]sx?$/i.test(name)) return;
  try {
    const ast = parse(source, {
      sourceType: "unambiguous",
      attachComment: false,
      plugins: [
        "decorators-legacy",
        ...(/\.([cm]?ts|tsx)$/i.test(name) ? ["typescript" as const] : []),
        ...(!/\.[cm]?ts$/i.test(name) ? ["jsx" as const] : []),
      ],
    });
    const imports = new Set<string>(),
      symbols = new Set<string>(),
      routes = new Set<string>(),
      definitions: { name: string; line: number; kind: string }[] = [];
    const stack: any[] = [ast.program];
    while (stack.length) {
      const n = stack.pop();
      if (!n?.type) continue;
      if (n.source?.type === "StringLiteral" && /^(Import|Export)/.test(n.type))
        imports.add(n.source.value);
      if (n.type === "CallExpression") {
        const arg = n.arguments[0]?.value;
        if (typeof arg === "string") {
          if (n.callee.type === "Import" || n.callee.name === "require")
            imports.add(arg);
          if (
            ["get", "post", "patch", "put", "delete", "use", "route"].includes(
              n.callee.property?.name,
            ) &&
            arg.startsWith("/")
          )
            routes.add(arg);
        }
      }
      if (
        n.type === "JSXAttribute" &&
        n.name.name === "path" &&
        typeof n.value?.value === "string"
      )
        routes.add(n.value.value);
      const key = n.id?.name || (/Method$/.test(n.type) && n.key?.name);
      if (key && definitions.length < 100) {
        symbols.add(key);
        definitions.push({ name: key, line: n.loc.start.line, kind: n.type });
      }
      for (const v of Object.values(n) as any[]) {
        if (Array.isArray(v)) {
          for (const child of v) if (child?.type) stack.push(child);
        } else if (v?.type) stack.push(v);
      }
    }
    const limit = (values: Set<string>) =>
      Array.from(values)
        .slice(0, 100)
        .map((s) => s.slice(0, 180));
    return {
      parser: "babel",
      symbols: limit(symbols),
      imports: limit(imports),
      routes: limit(routes),
      definitions,
    };
  } catch {
    return;
  }
}
export function linked(
  name: string,
  deps: string[],
  files: Record<string, string>,
) {
  return deps.flatMap((d) => {
    if (!d.startsWith(".")) return [];
    const root = posix.join(posix.dirname(name), d);
    const path = [
      root,
      ...[".ts", ".tsx", ".js", ".jsx", ".mjs", ".json"].flatMap((x) => [
        root + x,
        root + "/index" + x,
      ]),
    ].find((key) => Object.hasOwn(files, key));
    return path ? [path] : [];
  });
}
