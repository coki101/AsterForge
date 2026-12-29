import { Coder } from "../asterforge/development/tools";
import Register from "../asterforge/development/register";
import { useEffect, useState } from "react";
import { useParams } from "react-router";
import Console from "./asterforge-core";
import { Frame } from "../asterforge/development/artifacts";
function Site({ id }: { id: string }) {
  const [html, set] = useState(""),
    [error, fail] = useState(false);
  useEffect(() => {
    fetch("/api/v1/sites/" + encodeURIComponent(id), {
      credentials: "omit",
      cache: "no-store",
    })
      .then(async (r) => {
        if (!r.ok) throw Error();
        set((await r.json()).html);
      })
      .catch(() => fail(true));
  }, [id]);
  return (
    <div
      style={{
        height: "100dvh",
        background: "#111123",
        color: "white",
        display: "grid",
        gridTemplateRows: "32px 1fr",
      }}
    >
      <small style={{ padding: 6 }}>
        Community web app · Untrusted content · Never enter passwords or wallet
        information
      </small>
      {html ? (
        <Frame site={id} html={html} />
      ) : error ? (
        "Publication unavailable"
      ) : (
        "Loading…"
      )}
    </div>
  );
}
export default function Development() {
  const slug = useParams()["*"] || "";
  if (slug === "gpu")
    return (
      <main
        style={{
          padding: 32,
          background: "#111123",
          color: "white",
          minHeight: "100dvh",
        }}
      >
        <a href="/app/studio">← Development Studio</a>
        <h1>Local model diagnostics</h1>
        <p>
          Choose a model to run a WebGPU inference on this device. Unload before
          switching models. Downloads may use several GB.
        </p>
        <Coder diagnostics files={{}} target="" goal="" stage={() => {}} />
      </main>
    );
  if (slug === "register") return <Register />;
  if (slug === "authorize") return <Callback />;
  return slug.startsWith("site/") ? (
    <Site key={slug} id={slug.slice(5)} />
  ) : (
    <Console />
  );
}

function Callback() {
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    history.replaceState(null, "", "/app/studio/authorize");
    if (params.has("state"))
      window.opener?.postMessage(
        {
          type: "github.code",
          code: params.get("code"),
          state: params.get("state"),
        },
        location.origin,
      );
  }, []);
  return <p>Return to Development Studio to complete authorization.</p>;
}
