import { Link } from "react-router";
import { Face } from "./team";
import { PiPulse, PiCaretRight } from "react-icons/pi";
import { ventureText } from "./venture-text";
function drafts() {
  const results: { name: string; url: string }[] = [];
  try {
    for (const key of Object.keys(sessionStorage)
      .filter((k) => /^af-idea(:[a-f0-9-]{36})?$/.test(k))
      .reverse()) {
      const b = JSON.parse(sessionStorage.getItem(key) || "{}");
      if (typeof b?.idea === "string" && b.idea.trim())
        results.push({
          name: String(b.name || b.idea).slice(0, 32),
          url: "/app/forge/create?draft=" + (key.split(":")[1] || "local"),
        });
    }
  } catch {
    return results;
  }
  return results;
}

export function Drafts() {
  const items = drafts();
  return (
    <div className="venture">
      <div className="panel">
        <h2>{ventureText.localDraft}</h2>
        {!items.length && (
          <Link to="/app/forge/create">{ventureText.openTheForge}</Link>
        )}
        {items.map((item) => (
          <Link className="project" key={item.url} to={item.url}>
            <span className="row">
              <b className="pulse">
                <PiPulse />
              </b>
              {item.name}
            </span>
            <span>{ventureText.projectBrief}</span>
            <span>{ventureText.localDraft}</span>
            <span className="row">
              <Face id={0} size={33} /> PROMETHEUS
            </span>
            <PiCaretRight />
          </Link>
        ))}
      </div>
    </div>
  );
}
