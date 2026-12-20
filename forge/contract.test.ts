import test from "node:test";
import assert from "node:assert/strict";
import { parseDraft } from "./contract.ts";
test("accepts a scoped draft", () =>
  assert.deepEqual(
    parseDraft({ role: "Developer", goal: " Test ", format: "Checklist" }),
    { role: "Developer", goal: "Test", format: "Checklist" },
  ));
test("rejects unknown fields, credentials and blank missions", () => {
  for (const patch of [
    { role: "root" },
    { goal: " " },
    { goal: "x".repeat(1501) },
    { goal: "password=123" },
    { token: "secret" },
    { format: "shell" },
  ])
    assert.throws(() =>
      parseDraft({
        role: "Researcher",
        goal: "Notes",
        format: "Brief",
        ...patch,
      }),
    );
});
