import type { CSSProperties } from "react";
import { Link } from "react-router";
import "./venture.css";
export const team = [
  ["PROMETHEUS", "Product brief", "prometheus", "#c89aff", "Builder"],
  ["GENESIS", "Token design", "launchpad", "#ffa459", "Launchpad"],
  ["SENTINEL", "Risk checks", "security?view=testnet", "#78b8ff", "Security"],
  ["NEXUS", "Market analysis", "trading?view=testnet", "#41e4be", "Trading"],
  ["HELIOS", "Staking rewards", "launchpool?view=testnet", "#ffd56e", "Mining"],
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
    <Link className="brand" to="/" aria-label="AsterForge home">
      <svg width="40" height="40" viewBox="0 0 42 42" aria-hidden>
        <path fill="#d2a7ff" d="M1 37 19 5Q21 2 23 5L41 37H30L21 19 12 37Z" />
        <path fill="#a16ce7" d="M21 19L26 10 41 37H30Z" />
      </svg>
      ASTERFORGE
    </Link>
  );
}
