import { useEffect, useState } from "react";
import { api, restore, logout, type User } from "./core-client";
type FileRow = {
  folder: string;
  series: string;
  revision: number;
  trashed: string | null;
  id: string;
  name: string;
  mime: string;
  bytes: number;
  public: boolean;
};
type Profile = {
  username: string;
  displayName: string;
  bio: string;
  x?: string;
  github?: string;
  avatar?: string;
  public: boolean;
};
type Device = { id: string; device: string; expires: string };
type Member = {
  wallet: string;
  role: string;
  member: string;
  accepted: boolean;
};
type Org = { id: string; name: string; role: string; accepted: boolean };
type Project = { id: string; title: string };
type RoleUser = { id: string; wallet: string; roles: string[] };
type Team = { id: string; name: string; members: string[]; projects: string[] };
const roles = [
  "Viewer",
  "Developer",
  "Contributor",
  "Manager",
  "Editor",
  "Moderator",
  "Admin",
];
async function list<T>(path: string) {
  const rows: T[] = [];
  for (let offset = 0; offset <= 10000; offset += 100) {
    const page = await api<T[]>(path + "?limit=100&offset=" + offset);
    rows.push(...page);
    if (page.length < 100) break;
  }
  return rows;
}
export function AccountPanel({ user }: { user: User }) {
  const [folder, chooseFolder] = useState("*"),
    [trash, showTrash] = useState(false);
  const [files, F] = useState<FileRow[]>([]),
    [devices, D] = useState<Device[]>([]),
    [profile, P] = useState<Partial<Profile>>({ bio: "", ...user.profile });
  const [orgs, O] = useState<Org[]>([]),
    [org, select] = useState(""),
    [teams, T] = useState<Team[]>([]),
    [members, M] = useState<Member[]>([]),
    [projects, L] = useState<Project[]>([]),
    [own, A] = useState<Project[]>([]);
  const [users, U] = useState<RoleUser[]>([]),
    [message, status] = useState(""),
    [busy, B] = useState(false),
    [version, V] = useState(0),
    [link, H] = useState("");
  const selected = orgs.find((o) => o.id === org),
    owner = selected?.role === "Owner",
    admin = owner || selected?.role === "Admin";
  const base = "organizations/" + org;
  useEffect(() => {
    let alive = true;
    Promise.all([
      list<FileRow>("files"),
      api<Device[]>("auth/devices"),
      api<Org[]>("organizations"),
      list<Project>("projects"),
      user.roles.includes("Administrator")
        ? api<RoleUser[]>("roles")
        : Promise.resolve([]),
    ])
      .then(([files, devices, orgs, own, users]) => {
        if (!alive) return;
        F(files);
        D(devices);
        O(orgs);
        A(own);
        U(users);
      })
      .catch((e) => status(e.message));
    return () => {
      alive = false;
    };
  }, [version, user]);
  useEffect(() => {
    let alive = true;
    T([]);
    M([]);
    L([]);
    if (selected?.accepted)
      void api<{ teams: Team[]; members: Member[]; projects: Project[] }>(base)
        .then((r) => {
          if (alive) {
            T(r.teams);
            M(r.members);
            L(r.projects);
          }
        })
        .catch((e) => status(e.message));
    return () => {
      alive = false;
    };
  }, [base, selected, version]);
  async function perform(fn: () => Promise<unknown>) {
    B(true);
    status("Saving…");
    H("");
    try {
      await fn();
      V((n) => n + 1);
      status("Updated");
    } catch (e) {
      status(e instanceof Error ? e.message : "Request failed");
    } finally {
      B(false);
    }
  }
  const act = (path: string, method: string, body?: unknown) =>
    perform(() => api(path, method, body));
  return (
    <details className="df-panel df-info af-core-tools">
      <summary>Profile · Files · Devices · Organizations</summary>
      <p role="status">{message}</p>
      <details>
        <summary>Privacy and account</summary>
        <button
          onClick={() =>
            perform(async () => {
              const data = await api("account/export");
              const a = document.createElement("a");
              a.href = URL.createObjectURL(
                new Blob([JSON.stringify(data, null, 2)], {
                  type: "application/json",
                }),
              );
              a.download = "asterforge-account.json";
              a.click();
              setTimeout(() => URL.revokeObjectURL(a.href), 1000);
            })
          }
        >
          Export profile, preferences and file and project index
        </button>
        {(["POST", "DELETE"] as const).map((method) => (
          <button
            key={method}
            onClick={() => {
              const wallet = prompt(
                "Type your registered wallet address to confirm. Requests are reviewed manually.",
              );
              if (wallet === user.wallet)
                void act("account/deletion", method, { confirm: wallet });
            }}
          >
            {method === "POST"
              ? "Request account deletion"
              : "Withdraw deletion request"}
          </button>
        ))}
      </details>
      <fieldset disabled={busy}>
        <details>
          <summary>Profile and privacy</summary>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void perform(async () => {
                await api("profiles", "PUT", profile);
                await restore(user.wallet);
              });
            }}
          >
            {(["username", "displayName", "bio", "x", "github"] as const).map(
              (field) => (
                <label key={field}>
                  {field}
                  <input
                    required={field === "username" || field === "displayName"}
                    value={profile[field] || ""}
                    onChange={(e) =>
                      P({
                        ...profile,
                        [field]:
                          e.target.value || (field === "bio" ? "" : undefined),
                      })
                    }
                  />
                </label>
              ),
            )}
            <label>
              Avatar
              <select
                value={profile.avatar || ""}
                onChange={(e) =>
                  P({ ...profile, avatar: e.target.value || undefined })
                }
              >
                <option value="">None</option>
                {files
                  .filter((f) => !f.trashed && f.mime.startsWith("image/"))
                  .map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              <input
                type="checkbox"
                checked={!!profile.public}
                onChange={(e) => P({ ...profile, public: e.target.checked })}
              />
              Public profile
            </label>
            <button className="df-primary">Save profile</button>
          </form>
        </details>
        <details>
          <summary>Files ({files.length})</summary>
          <p>
            Up to 5 MiB per file. Database storage allows 10 MiB per account,
            subject to shared capacity.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget,
                d = new FormData(form),
                file = d.get("file") as File;
              void perform(async () => {
                if (file.size > 5242880 || !file.size)
                  throw Error("Choose a file up to 5 MB");
                const data = await new Promise<string>((resolve, reject) => {
                  const reader = new FileReader();
                  reader.onload = () =>
                    resolve(String(reader.result).split(",")[1]);
                  reader.onerror = () => reject(Error("Read failed"));
                  reader.readAsDataURL(file);
                });
                await api("files", "POST", {
                  name: file.name.replace(/[^\w .-]/g, "_"),
                  mime: file.type,
                  data,
                  folder: folder === "*" ? "" : folder,
                  previous: d.get("previous") || undefined,
                  public: d.has("public"),
                });
                form.reset();
              });
            }}
          >
            <input
              required
              name="file"
              type="file"
              accept=".png,.jpg,.jpeg,.webp,.pdf,.txt,.json"
            />
            <label>
              <input name="public" type="checkbox" />
              Allow public download
            </label>
            <select name="previous" aria-label="Upload version">
              <option value="">New file</option>
              {files
                .filter((f) => !f.trashed)
                .map((f) => (
                  <option key={f.id} value={f.id}>
                    New revision of {f.folder}/{f.name} · v{f.revision}
                  </option>
                ))}
            </select>
            <button>Upload</button>
          </form>
          {link && (
            <a href={link} target="_blank" rel="noreferrer">
              Download · expires in two minutes
            </a>
          )}
          <select
            aria-label="Folder"
            value={folder}
            onChange={(e) => chooseFolder(e.target.value)}
          >
            <option value="*">All folders</option>
            {Array.from(new Set(["", ...files.map((f) => f.folder)])).map(
              (x) => (
                <option key={x} value={x}>
                  {x || "Root"}
                </option>
              ),
            )}
          </select>
          <button onClick={() => showTrash(!trash)}>
            {trash ? "Back to files" : "Trash"}
          </button>
          <p>
            Each revision has its own link and visibility. Trash counts against
            storage. Restored files are private.
          </p>
          {files
            .filter(
              (f) =>
                !!f.trashed === trash &&
                (folder === "*" || folder === f.folder),
            )
            .map((f) => (
              <div key={f.id} className="df-row">
                <span>
                  {f.folder}/{f.name} · v{f.revision} · {f.bytes} B ·{" "}
                  {f.public ? "Public" : "Private"}
                </span>
                <button
                  onClick={() =>
                    act("files/" + f.id, "PATCH", { trash: !trash })
                  }
                >
                  {trash ? "Restore" : "Move to trash"}
                </button>
                {!trash && (
                  <>
                    <button
                      onClick={() => {
                        const path = prompt(
                          "Folder path, e.g. Research/2026. Leave blank for root.",
                          f.folder,
                        );
                        if (path !== null)
                          void act("files/" + f.id, "PATCH", { folder: path });
                      }}
                    >
                      Move
                    </button>
                    <button
                      onClick={() =>
                        perform(async () => {
                          const { url } = await api<{ url: string }>(
                            "files/" + f.id,
                          );
                          H(
                            new URL(
                              url,
                              import.meta.env.VITE_API_ORIGIN ||
                                location.origin,
                            ).href,
                          );
                        })
                      }
                    >
                      Get link
                    </button>
                    <button
                      onClick={() => {
                        if (
                          confirm(
                            f.public
                              ? "Make private? Existing links remain valid for up to two minutes."
                              : "Allow anyone with the file ID to request a download link?",
                          )
                        )
                          void act("files/" + f.id, "PATCH", {
                            public: !f.public,
                          });
                      }}
                    >
                      {f.public ? "Make private" : "Make public"}
                    </button>
                    <button
                      onClick={() => {
                        const name = prompt("Filename", f.name);
                        if (name) void act("files/" + f.id, "PATCH", { name });
                      }}
                    >
                      Rename
                    </button>
                  </>
                )}
                {trash && (
                  <button
                    onClick={() => {
                      if (confirm("Permanently delete " + f.name + "?"))
                        void act("files/" + f.id, "DELETE");
                    }}
                  >
                    Delete permanently
                  </button>
                )}
              </div>
            ))}
        </details>
        <details>
          <summary>Signed-in devices</summary>
          {devices.map((d) => (
            <div className="df-row" key={d.id}>
              <span>
                {d.device} · expires {new Date(d.expires).toLocaleString()}
              </span>
              {user.device === d.id ? (
                <button onClick={() => perform(logout)}>Sign out here</button>
              ) : (
                <button onClick={() => act("auth/devices/" + d.id, "DELETE")}>
                  Revoke
                </button>
              )}
            </div>
          ))}
          <button onClick={() => act("auth/others", "DELETE")}>
            Revoke all other sessions
          </button>
        </details>
        <details>
          <summary>Organizations</summary>
          <button
            onClick={() => {
              const name = prompt("Organization name");
              if (name) void act("organizations", "POST", { name });
            }}
          >
            Create organization
          </button>
          {orgs.map((o) => (
            <div className="df-row" key={o.id}>
              <button onClick={() => select(o.id)}>
                {o.name} · {o.role}
              </button>
              {!o.accepted && (
                <button
                  onClick={() =>
                    act("organizations/" + o.id + "/accept", "POST")
                  }
                >
                  Accept
                </button>
              )}
              {o.role !== "Owner" && (
                <button
                  onClick={() =>
                    act("organizations/" + o.id + "/leave", "DELETE")
                  }
                >
                  {o.accepted ? "Leave" : "Decline"}
                </button>
              )}
            </div>
          ))}
          {selected?.accepted && (
            <>
              <h3>{selected.name}</h3>
              {owner && (
                <>
                  <button
                    onClick={() => {
                      const name = prompt("Organization name", selected.name);
                      if (name) void act(base, "PATCH", { name });
                    }}
                  >
                    Rename
                  </button>
                  <button
                    onClick={() => {
                      const name = prompt(
                        "Type the organization name to delete",
                      );
                      if (name === selected.name)
                        void act(base, "DELETE", { name });
                    }}
                  >
                    Delete organization
                  </button>
                </>
              )}
              {admin && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void act(
                      base + "/members",
                      "PUT",
                      Object.fromEntries(new FormData(e.currentTarget)),
                    );
                  }}
                >
                  <input
                    required
                    name="wallet"
                    placeholder="Registered wallet"
                  />
                  <select name="role">
                    {roles
                      .filter((r) => owner || r !== "Admin")
                      .map((r) => (
                        <option key={r}>{r}</option>
                      ))}
                  </select>
                  <button>Invite</button>
                </form>
              )}
              {admin && (
                <button
                  onClick={() => {
                    const name = prompt("Team name");
                    if (name) void act(base + "/teams", "POST", { name });
                  }}
                >
                  Create team
                </button>
              )}
              {teams.map((t) => (
                <details key={t.id}>
                  <summary>
                    {t.name} · {t.members.length} members
                  </summary>
                  {members
                    .filter((m) => m.accepted)
                    .map((m) => (
                      <label key={m.member}>
                        <input
                          type="checkbox"
                          disabled={!admin || busy}
                          checked={t.members.includes(m.member)}
                          onChange={(e) =>
                            act(
                              base + "/teams/" + t.id,
                              e.target.checked ? "PUT" : "DELETE",
                              { member: m.member },
                            )
                          }
                        />
                        {m.wallet}
                      </label>
                    ))}
                  {projects.map((p) => (
                    <label key={p.id}>
                      <input
                        type="checkbox"
                        disabled={!owner || busy}
                        checked={t.projects.includes(p.id)}
                        onChange={(e) =>
                          act(
                            base + "/teams/" + t.id,
                            e.target.checked ? "PUT" : "DELETE",
                            { project: p.id },
                          )
                        }
                      />
                      Edit title · {p.title}
                    </label>
                  ))}
                  {admin && (
                    <button
                      onClick={() => {
                        if (confirm("Delete team and revoke its grants?"))
                          void act(base + "/teams/" + t.id, "DELETE", {});
                      }}
                    >
                      Delete team
                    </button>
                  )}
                </details>
              ))}
              {members.map((m) => (
                <div className="df-row" key={m.member}>
                  <span>
                    {m.wallet} · {m.accepted ? m.role : "Invited"}
                  </span>
                  {admin &&
                    m.member !== user.id &&
                    (owner || m.role !== "Admin") && (
                      <>
                        {owner && m.accepted && (
                          <button
                            onClick={() => {
                              const name = prompt(
                                "Transfer ownership to " +
                                  m.wallet +
                                  " and become Admin. Unlink projects first. Type the organization name.",
                              );
                              if (name === selected.name)
                                void act(
                                  base + "/transfer/" + m.member,
                                  "POST",
                                  { confirm: name },
                                );
                            }}
                          >
                            Transfer ownership
                          </button>
                        )}
                        <select
                          value={m.role}
                          onChange={(e) =>
                            act(base + "/members/" + m.member, "PUT", {
                              role: e.target.value,
                            })
                          }
                        >
                          {roles
                            .filter((r) => owner || r !== "Admin")
                            .map((r) => (
                              <option key={r}>{r}</option>
                            ))}
                        </select>
                        <button
                          onClick={() =>
                            act(base + "/members/" + m.member, "DELETE")
                          }
                        >
                          Remove
                        </button>
                      </>
                    )}
                </div>
              ))}
              {projects.map((p) => (
                <div key={p.id}>
                  {p.title}
                  {(admin ||
                    ["Editor", "Manager"].includes(selected.role) ||
                    teams.some(
                      (t) =>
                        t.members.includes(user.id) &&
                        t.projects.includes(p.id),
                    )) && (
                    <button
                      onClick={() => {
                        const title = prompt("Project title", p.title);
                        if (title)
                          void act("projects/" + p.id, "PATCH", { title });
                      }}
                    >
                      Rename project
                    </button>
                  )}
                  {owner && (
                    <button
                      onClick={() => act(base + "/projects/" + p.id, "DELETE")}
                    >
                      Unshare
                    </button>
                  )}
                </div>
              ))}
              {owner &&
                own
                  .filter((p) => !projects.some((x) => x.id === p.id))
                  .map((p) => (
                    <button
                      key={p.id}
                      onClick={() => act(base + "/projects/" + p.id, "PUT")}
                    >
                      Share {p.title}
                    </button>
                  ))}
            </>
          )}
        </details>
        {users.length > 0 && (
          <details>
            <summary>Platform roles</summary>
            {users
              .filter((u) => u.id !== user.id && !u.roles.includes("System"))
              .map((u) => (
                <div key={u.id}>
                  {u.wallet}
                  {[
                    "Operator",
                    "Developer",
                    "Analyst",
                    "Member",
                    "Viewer",
                    "Creator",
                    "Contributor",
                    "Moderator",
                    "Administrator",
                  ].map((role) => (
                    <button
                      key={role}
                      onClick={() => {
                        if (
                          confirm("Change " + role + " for " + u.wallet + "?")
                        )
                          void act("roles/" + u.id, "PUT", {
                            role,
                            grant: !u.roles.includes(role),
                          });
                      }}
                    >
                      {u.roles.includes(role) ? "Revoke" : "Grant"} {role}
                    </button>
                  ))}
                </div>
              ))}
          </details>
        )}
      </fieldset>
    </details>
  );
}
