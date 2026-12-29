import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
export default function Register() {
  const once = useRef(false),
    [info, set] = useState<any>(),
    [error, fail] = useState("");
  useEffect(() => {
    if (once.current) return;
    once.current = true;
    const q = new URLSearchParams(location.search);
    history.replaceState(null, "", "/app/studio/register");
    const send = async () => {
      const r = await fetch("/api/v1/studio/register", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          q.has("code")
            ? { state: q.get("state"), code: q.get("code") }
            : { begin: true },
        ),
      });
      const data = await r.json();
      if (!r.ok) throw Error(data.error);
      set(data);
    };
    void send().catch((e) => fail(e.message));
  }, []);
  return (
    <main
      className="df"
      style={{
        padding: "10vh 8vw",
        minHeight: "100vh",
        background: "#0f0f19",
        color: "white",
        lineHeight: 2,
      }}
    >
      <h1>AsterForge · GitHub App</h1>
      {error ? (
        <p role="alert">{error}</p>
      ) : info?.registered ? (
        <p>
          Registration complete.{" "}
          {info.slug && (
            <a
              href={
                "https://github.com/apps/" + info.slug + "/installations/new"
              }
            >
              Choose repositories on GitHub ↗
            </a>
          )}
        </p>
      ) : info ? (
        <form
          action={"https://github.com/settings/apps/new?state=" + info.state}
          method="post"
        >
          <p>
            Owner setup for coki101 only. Sign in to GitHub as coki101 before
            continuing. This creates a public app with read and write access to
            contents of selected repositories. No webhooks or workflow
            permissions.
          </p>
          <input
            type="hidden"
            name="manifest"
            value={JSON.stringify(info.manifest)}
          />
          <button className="df-primary">
            Review registration on GitHub ↗
          </button>
        </form>
      ) : (
        <p>Checking registration…</p>
      )}
      <Link to="/app/studio">Back to Studio</Link>
    </main>
  );
}
