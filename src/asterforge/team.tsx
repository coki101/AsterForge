import { ventureText } from "#/asterforge/venture-text";
import type { CSSProperties } from "react";
import { Link } from "react-router";
import "./venture.css";
export const team = [
  ["PROMETHEUS", "Product brief", "prometheus", "var(--prometheus)", "Builder"],
  ["GENESIS", "Token design", "launchpad", "var(--genesis)", "Launchpad"],
  [
    "SENTINEL",
    "Risk checks",
    "security?view=testnet",
    "var(--sentinel)",
    "Security",
  ],
  [
    "NEXUS",
    "Market analysis",
    "trading?view=testnet",
    "var(--nexus)",
    "Trading",
  ],
  [
    "HELIOS",
    "Staking rewards",
    "launchpool?view=testnet",
    "var(--helios)",
    "Mining",
  ],
] as const;
export function Face({ id, size = 55 }: { id: number; size?: number }) {
  const [name, , , color] = team[id];
  return (
    <span
      className="photo"
      style={{ "--s": size + "px", "--c": color } as CSSProperties}
    >
      <img
        width={size}
        height={size}
        alt=""
        src={"/asterforge/agents/" + name + ".webp"}
      />
    </span>
  );
}
export function Logo() {
  return (
    <Link className="brand" to="/" aria-label={ventureText.asterforgeHome}>
      <svg width="40" height="40" viewBox="0 0 42 42" aria-hidden>
        <path
          fill="currentColor"
          d="M1 37 19 5Q21 2 23 5L41 37H30L21 19 12 37Z"
        />
        <path fill="currentColor" d="M21 19L26 10 41 37H30Z" />
      </svg>
      ASTERFORGE
    </Link>
  );
}
