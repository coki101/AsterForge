import { useState } from "react";
import { api } from "../core-client";
export default function Setup() {
  const [result, set] = useState(""),
    [busy, wait] = useState(false);
  return (
    <details>
      <summary>HELIOS · Devnet setup</summary>
      <p>
        Inspect a seeded ASTERF mint, staking pool, vault and associated
        account. Use the verified Squads vault address. Recheck with the same
        payer and parameters after finalization. This tool cannot sign or send.
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const d = new FormData(e.currentTarget);
          set("");
          wait(true);
          try {
            const b = Object.fromEntries(
              [...d].map(([k, v]) => [k, k === "authority" ? v : Number(v)]),
            );
            set(
              JSON.stringify(
                await api("admin/helios/setup", "POST", b),
                null,
                2,
              ),
            );
          } catch (cause) {
            const error =
              cause instanceof Error ? cause : new Error(String(cause));
            set(error.message);
          } finally {
            wait(false);
          }
        }}
      >
        <label>
          Vault authority
          <input name="authority" required minLength={32} maxLength={44} />
        </label>
        {Object.entries({
          nonce: "Pool nonce (0–255)",
          decimals: "Token decimals (0–9)",
          minDays: "Minimum lock days",
          maxDays: "Maximum lock days",
          weight: "Maximum weight multiplier (1–10)",
        }).map(([k, label]) => (
          <label key={k}>
            {label}
            <input required name={k} type="number" min={0} step={1} />
          </label>
        ))}
        <button disabled={busy}>
          {busy ? "Inspecting…" : "Inspect and estimate"}
        </button>
      </form>
      {result && (
        <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
          {result}
        </pre>
      )}
    </details>
  );
}
