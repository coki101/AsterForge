import { describe, expect, it } from "vitest";
import { createLocalChatReply } from "./neural-chat-local";

describe("createLocalChatReply", () => {
  it("opens a Spanish conversation naturally", () => {
    expect(createLocalChatReply("Hola")).toMatch(/¡Hola!/);
  });

  it("responds to a request to organise a project with a useful next step", () => {
    const reply = createLocalChatReply("Necesito organizar un proyecto");
    expect(reply).toContain("objetivo principal");
    expect(reply).toContain("plazo");
  });

  it("keeps context when the user sends a follow-up", () => {
    const reply = createLocalChatReply("¿Y el siguiente paso?", [
      { role: "user", content: "Quiero rediseñar el dashboard" },
      { role: "assistant", content: "Podemos empezar por las métricas." },
    ]);
    expect(reply).toContain("rediseñar el dashboard");
  });

  it("supports English conversations", () => {
    expect(createLocalChatReply("Hello")).toMatch(/Hello!/);
    expect(createLocalChatReply("I need help with code")).toContain(
      "reproduce the behaviour",
    );
  });

  it("handles empty input safely", () => {
    expect(createLocalChatReply("   ")).toMatch(/Send a message/);
  });
});
