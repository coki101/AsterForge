import { PiCheck, PiPulse } from "react-icons/pi";
import { Face } from "./team";
import "./flow.css";
export function Flow({
  agent,
  steps,
  active,
  quiet = false,
}: {
  agent: number;
  steps: [string, string][];
  active: number;
  quiet?: boolean;
}) {
  return (
    <div className="af-stream" data-quiet={quiet}>
      <div className="venture">
        <Face id={agent} size={52} />
      </div>
      {steps.map(([title, value], i) => (
        <div
          key={title}
          className="af-node"
          data-stage={i === active ? "now" : i < active ? "done" : "next"}
        >
          <span>
            {i < active ? <PiCheck /> : i === active ? <PiPulse /> : i + 1}
          </span>
          <div>
            <small>{title}</small>
            <strong>{value}</strong>
          </div>
        </div>
      ))}
    </div>
  );
}
