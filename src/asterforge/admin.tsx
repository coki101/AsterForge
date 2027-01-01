import Setup from "./helios/setup";
import { useEffect, useState } from "react";
import { api, useSession } from "./core-client";
import { Link } from "react-router";
type Overview = Record<
  string,
  Record<string, unknown> | { id: string; status: string }[]
>;
export default function Administration() {
  const user = useSession();
  const permitted = user?.roles.some((r) =>
    ["Administrator", "Operator"].includes(r),
  );
  const [version, refresh] = useState(0),
    [data, set] = useState<Overview>(),
    [error, report] = useState(""),
    [busy, wait] = useState(false);
  useEffect(() => {
    let current = true;
    set(undefined);
    report("");
    if (permitted)
      void api<Overview>("admin")
        .then((value) => {
          if (current) set(value);
        })
        .catch((e) => {
          if (current) report(e.message);
        });
    return () => {
      current = false;
    };
  }, [version, user, permitted]);
  if (!permitted)
    return (
      <section className="df-panel df-info">
        <h3>Restricted access</h3>Sign in with an operator or administrator
        account.
      </section>
    );
  async function change(id: string, action: string) {
    if (!confirm(action + " job " + id + "?")) return;
    wait(true);
    try {
      await api("admin/jobs/" + id + "/" + action, "POST", {});
      refresh((x) => x + 1);
    } catch (cause) {
      const e = cause instanceof Error ? cause : new Error(String(cause));
      report(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <section className="df-panel df-info">
      <h3>System health</h3>
      {user?.roles.includes("Administrator") && <Setup key={user.id} />}
      <button disabled={busy} onClick={() => refresh((x) => x + 1)}>
        Refresh
      </button>{" "}
      <Link to="/app/settings">Accounts, organizations and roles</Link>
      {error && <p role="alert">{error}</p>}
      {!data && !error && <p>Loading status…</p>}
      {data && (
        <>
          <p>
            Financial execution disabled · Devnet inventory · Credential
            indicators show configuration only.
          </p>
          {Object.entries(data).map(([name, value]) => (
            <details key={name} open={name === "overview" || name === "worker"}>
              <summary>{name.toUpperCase()}</summary>
              {Array.isArray(value) ? (
                value.length ? (
                  value.map((item, i) => (
                    <div className="df-row" key={item.id ?? i}>
                      <span style={{ overflowWrap: "anywhere" }}>
                        {Object.values(item).join(" · ")}
                      </span>
                      {name === "jobs" &&
                        [
                          ...(["RUNNING", "QUEUED"].includes(item.status)
                            ? ["pause"]
                            : item.status === "PAUSED"
                              ? ["resume"]
                              : []),
                          "cancel",
                        ].map((action) => (
                          <button
                            key={action}
                            disabled={busy}
                            onClick={() => change(item.id, action)}
                          >
                            {action}
                          </button>
                        ))}
                    </div>
                  ))
                ) : (
                  <p>No records available.</p>
                )
              ) : (
                Object.entries(value as Record<string, unknown>).map(
                  ([key, v]) => (
                    <div key={key} className="df-row">
                      <span>{key.replaceAll("_", " ")}</span>
                      <b>{v == null ? "Unavailable" : String(v)}</b>
                    </div>
                  ),
                )
              )}
            </details>
          ))}
        </>
      )}
    </section>
  );
}
