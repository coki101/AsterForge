// No URL, headers, credential or command can be supplied by a mission.
const rpc = "https://api.mainnet-beta.solana.com";
const github = "https://api.github.com/repos/";
const repository = /^[a-z0-9][a-z0-9-]{0,38}\/[a-z0-9_.-]{1,100}$/i;
const change =
  /^([a-z0-9][a-z0-9-]{0,38}\/[a-z0-9_.-]{1,100})\/(pull\/[1-9]\d{0,8}|commit\/[a-f0-9]{40})$/i;
const mintOwners = [
  "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
  "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb",
];
export class Issue extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}
export function targetFor(d) {
  const target = (d.target || "")
    .replace(/^https:\/\/github\.com\//, "")
    .replace(/\/$/, "");
  if (target.split("/").some((part) => [".", ".."].includes(part)))
    throw new Issue("Invalid path");
  if (d.access.includes(4))
    throw new Issue(
      "Test execution blocked. No isolated sandbox is connected.",
      503,
    );
  if (d.role === "Solana Analyst") {
    if (!d.access.includes(5) || !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(target))
      throw new Issue("Allow Solana reads and enter a public address.");
  } else if (
    !d.access.includes(2) ||
    !(d.role === "Developer" ? change : repository).test(target)
  )
    throw new Issue(
      "Allow GitHub reads and check the repository or change URL.",
    );
  return target;
}
async function request(url, signal, options = {}) {
  const response = await fetch(url, {
    ...options,
    signal,
    redirect: "error",
    headers: { "user-agent": "forge-readonly", ...options.headers },
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Issue("Public source HTTP " + response.status, 502);
  }
  let size = 0;
  const chunks = [];
  for await (const part of response.body) {
    size += part.length;
    if (size > 600000) throw new Issue("Source exceeds 600 KB limit", 413);
    chunks.push(part);
  }
  return Buffer.concat(chunks).toString("utf8");
}
export async function collect(d, signal, notify = async () => {}) {
  const target = targetFor(d),
    sources = [];
  const read = async (url, options) => {
    await notify(
      url.startsWith(github) ? "Reading GitHub" : "Reading Solana Mainnet",
    );
    const data = await request(url, signal, options);
    sources.push({ url, at: new Date().toISOString() });
    return JSON.parse(data);
  };
  if (d.role === "Solana Analyst") {
    const query = async (method, options) => {
      const reply = await read(rpc, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method,
          params: [target, options],
        }),
      });
      if (reply.error)
        throw new Issue("RPC unavailable or invalid address", 502);
      return reply.result;
    };
    const info = await query("getAccountInfo", {
      commitment: "finalized",
      encoding: "jsonParsed",
    });
    const account = info.value;
    if (!account) throw new Issue("Account not found on Mainnet", 404);
    const mint =
      mintOwners.includes(account.owner) &&
      account.data?.parsed?.type === "mint" &&
      account.data.parsed.info.isInitialized === true;
    const { supply, decimals, mintAuthority, freezeAuthority } = mint
      ? account.data.parsed.info
      : {};
    const report = {
      network: "Solana Mainnet",
      address: target,
      slot: info.context.slot,
      owner: account.owner,
      lamports: account.lamports,
      mint,
      supply,
      decimals,
      mintAuthority,
      freezeAuthority,
      sources,
      coverage:
        "One finalized snapshot. No ownership attribution or price data.",
    };
    if (d.activity) {
      const items = await query("getSignaturesForAddress", {
        limit: 10,
        commitment: "finalized",
      });
      report.activity = items.map(({ signature, blockTime, slot }) => ({
        signature,
        blockTime,
        slot,
      }));
      report.coverage +=
        " Latest ten signatures at most, not decoded transfers.";
    }
    return report;
  }
  if (d.role === "Researcher") {
    const base = github + target;
    let metadata, commits, doc, content;
    if (process.env.GITHUB_PUBLIC_FEED !== "1")
      try {
        metadata = await read(base);
        commits = await read(base + "/commits?per_page=3");
        doc = await read(base + "/readme");
        content = Buffer.from(doc.content || "", "base64").toString("utf8");
      } catch (e) {
        if (!/HTTP (403|429)$/.test(e.message)) throw e;
      }
    if (!content) {
      await notify("Reading the public README and commit feed");
      const web = "https://github.com/" + target;
      const html = await request(web, signal);
      const json = html.match(
        /<script[^>]*data-target="react-app.embeddedData"[^>]*>(.*?)<\/script>/s,
      )?.[1];
      const page = JSON.parse(json).payload;
      const repo = page.codeViewLayoutRoute.repo;
      const readme = page.codeViewRepoRoute.overview.overviewFiles.find(
        (f) => f.preferredFileType === "readme",
      );
      if (
        !readme?.richText ||
        !repo.public ||
        !/^[-\w.]+$/.test(repo.defaultBranch)
      )
        throw new Issue("Public README unavailable");
      metadata = {
        default_branch: repo.defaultBranch,
        archived: repo.isArchived,
      };
      doc = { html_url: web + "#readme" };
      content = readme.richText;
      sources.push({ url: doc.html_url, at: new Date().toISOString() });
      const feed = web + "/commits/" + repo.defaultBranch + ".atom";
      const xml = await request(feed, signal);
      commits = Array.from(xml.matchAll(/<entry>(.*?)<\/entry>/gs), (m) => {
        const sha = m[1].match(/Commit\/([a-f0-9]{40})/i)?.[1];
        const date = m[1].match(/<updated>([^<]+)<\/updated>/)?.[1];
        return sha && date
          ? {
              html_url: web + "/commit/" + sha,
              commit: { committer: { date } },
            }
          : null;
      })
        .filter(Boolean)
        .slice(0, 3);
      if (!commits.length) throw new Issue("Commit feed unavailable");
      sources.push({ url: feed, at: new Date().toISOString() });
    }
    const branches = [...content.matchAll(/\/tree\/([\w.-]+)/g)]
      .map((x) => x[1])
      .slice(0, 40);
    return {
      repository: target,
      documentation: doc.html_url,
      defaultBranch: metadata.default_branch,
      archived: metadata.archived,
      recent: commits.map((c) => ({
        date: c.commit.committer.date,
        url: c.html_url,
      })),
      review: branches.some((b) => b !== metadata.default_branch)
        ? "README references other branches. Verify which version applies."
        : "No alternative branch reference detected in the sampled README links.",
      pending:
        "Release claims and accuracy of documentation require manual confirmation.",
      sources,
    };
  }
  const [, repo, ref] = change.exec(target);
  const url =
    github +
    repo +
    "/" +
    ref.replace("pull/", "pulls/").replace("commit/", "commits/");
  let meta;
  let direct = false;
  if (process.env.GITHUB_PUBLIC_FEED !== "1")
    try {
      meta = await read(url);
    } catch (e) {
      if (!/HTTP (403|429)$/.test(e.message)) throw e;
    }
  if (!meta) {
    direct = true;
    meta = {
      html_url: "https://github.com/" + target,
      sha: ref.startsWith("commit/") ? ref.slice(7) : null,
    };
  }
  const sha = meta.head?.sha || meta.sha;
  if (!direct && !/^[a-f0-9]{40}$/.test(sha))
    throw new Issue("Revision unavailable");
  const patchUrl = direct
    ? meta.html_url + ".diff"
    : meta.head
      ? github + repo + "/compare/" + meta.base.sha + "..." + sha
      : url;
  await notify("Checking public diff");
  const diff = await request(patchUrl, signal, {
    headers: direct ? {} : { accept: "application/vnd.github.diff" },
  });
  if (!diff.startsWith("diff --git "))
    throw new Issue("No supported patch for this revision");
  sources.push({ url: patchUrl, at: new Date().toISOString() });
  const added = diff
    .split("\n")
    .filter((l) => l.startsWith("+") && !l.startsWith("+++"));
  return {
    revision: sha,
    change: meta.html_url,
    files: (diff.match(/^diff --git /gm) || []).length,
    added: added.length,
    trailingWhitespace: added.filter((l) => /[ \t]$/.test(l)).length,
    conflictMarkers: added.filter((l) => /^\+(<<<<<<<|=======|>>>>>>>)/.test(l))
      .length,
    coverage:
      "Static checks only. Original public patch. No project code executed or written.",
    sources,
    diff,
  };
}
