import { useEffect, useRef } from "react";
import { bridge, connect } from "./site-data";
import { strToU8, zipSync } from "fflate";
export type Files = Record<string, string>;
export function Frame({ html, site }: { html: string; site?: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    if (site && frame.current) return connect(frame.current, site);
  }, [site]);
  const policy =
    "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data:; font-src data:; form-action 'none'; base-uri 'none'; frame-src 'none'; worker-src 'none'";
  return (
    <iframe
      ref={frame}
      title="Isolated web application"
      sandbox="allow-scripts"
      referrerPolicy="no-referrer"
      style={{ width: "100%", height: "100%", background: "white", border: 0 }}
      srcDoc={
        '<!doctype html><meta http-equiv="Content-Security-Policy" content="' +
        policy +
        '">' +
        (site ? bridge : "") +
        html
      }
    />
  );
}
export function web(files: Files) {
  const local = (url: string) => url.replace(/^\.?\//, "").split(/[?#]/)[0];
  return (files["index.html"] || "")
    .replace(
      /<script\b([^>]*?)\bsrc=["']([^"']+)["']([^>]*)>\s*<\/script>/gi,
      (tag, a, url, b) =>
        Object.hasOwn(files, local(url))
          ? "<script " +
            a +
            b +
            ">" +
            files[local(url)].replace(/<\/script/gi, "<\\/script") +
            "</script>"
          : tag,
    )
    .replace(/<link\b[^>]*?href=["']([^"']+)["'][^>]*>/gi, (tag, url) =>
      local(url).endsWith(".css") && Object.hasOwn(files, local(url))
        ? "<style>" + files[local(url)] + "</style>"
        : tag,
    );
}
export function download(files: Files) {
  const zip = zipSync(
    Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(v)])),
  );
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([zip], { type: "application/zip" }));
  a.download = "project.zip";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export function protect(files: Files) {
  for (const [name, value] of Object.entries(files)) {
    if (
      /(^|\/)(\.env|\.git|\.npmrc|id_rsa)|\.(pem|key|p12)$/i.test(name) ||
      /-----BEGIN [\w ]*PRIVATE KEY|github_pat_|gh[pousr]_[\w]{30}|sk-[\w-]{25}|AKIA[A-Z\d]{16}/.test(
        value,
      )
    )
      throw Error("Remove sensitive material from " + name);
  }
}
export async function github(
  repository: string,
  token: string,
  mode: string,
  files: Files,
) {
  const match = repository
    .trim()
    .replace(/\.git$/, "")
    .match(/^(?:https:\/\/github\.com\/)?([\w-]+)\/([\w.-]+)$/);
  if (!match || /^\.+$/.test(match[2])) throw Error("Enter owner/repository");
  const root = "/repos/" + match[1] + "/" + match[2];
  const request = async (path: string, body?: object) => {
    const r = await fetch("https://api.github.com" + path, {
      method: body ? "POST" : "GET",
      headers: {
        Accept: "application/vnd.github+json",
        ...(token ? { Authorization: "Bearer " + token } : {}),
      },
      redirect: "error",
      credentials: "omit",
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(20000),
    });
    if (!r.ok) throw Error("GitHub returned " + r.status + " for " + path);
    return r.json();
  };
  if (mode === "create") {
    if (
      !token ||
      (await request("/user")).login.toLowerCase() !== match[1].toLowerCase()
    )
      throw Error("Use your own GitHub account");
    await request("/user/repos", {
      name: match[2],
      private: true,
      auto_init: true,
    });
  }
  const repo = await request(root);
  const head = await request(
    root + "/commits/" + encodeURIComponent(repo.default_branch),
  );
  if (mode === "import") {
    const tree = await request(
      root + "/git/trees/" + head.commit.tree.sha + "?recursive=1",
    );
    const selected = tree.tree
      .filter((v: any) => v.mode === "100644" || v.mode === "100755")
      .filter(
        (v: any) =>
          /\.(?:[cm]?[jt]sx?|html?|css|scss|md|json|sql|py|rb|go|rs|java|ts|vue|svelte|txt|ya?ml|toml|sh)$|(?:^|\/)(?:LICENSE|Dockerfile)$/i.test(
            v.path,
          ) && !/(^|\/)(?:\.|node_modules\/)/.test(v.path),
      );
    if (
      tree.truncated ||
      !selected.length ||
      selected.length > 150 ||
      selected.reduce((sum: number, v: any) => sum + v.size, 0) > 550000
    )
      throw Error(
        "Select a smaller source repository or attach individual files",
      );
    const result: Files = {};
    for (const v of selected) {
      const blob = await request(root + "/git/blobs/" + v.sha);
      result[v.path] = new TextDecoder("utf-8", { fatal: true }).decode(
        Uint8Array.from(atob(blob.content), (c) => c.charCodeAt(0)),
      );
    }
    protect(result);
    return {
      files: result,
      message:
        "Imported " +
        selected.length +
        " text files at " +
        head.sha +
        ". Binary and hidden paths excluded.",
    };
  }
  if (!repo.permissions?.push || !token)
    throw Error("GitHub write permission required");
  protect(files);
  const tree = await request(root + "/git/trees", {
    base_tree: head.commit.tree.sha,
    tree: Object.entries(files).map(([path, content]) => ({
      path,
      content,
      type: "blob",
      mode: "100644",
    })),
  });
  const commit = await request(root + "/git/commits", {
    tree: tree.sha,
    parents: [head.sha],
    message: "AsterForge workspace export",
  });
  const branch = "studio-" + Date.now();
  await request(root + "/git/refs", {
    ref: "refs/heads/" + branch,
    sha: commit.sha,
  });
  return {
    message: "Created " + repository + " branch " + branch + " · " + commit.sha,
  };
}
