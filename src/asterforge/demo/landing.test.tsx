import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import Landing from "#/routes/asterforge-public";
import { tokenCA } from "../token-config";
vi.mock("../token-config", () => ({
  tokenCA: "So11111111111111111111111111111111111111112",
}));
describe("Token bar", () => {
  it("copies the complete configured address and builds the Jupiter URL", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    const descriptor = Object.getOwnPropertyDescriptor(navigator, "clipboard");
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    try {
      render(
        <MemoryRouter>
          <Landing />
        </MemoryRouter>,
      );
      fireEvent.click(screen.getByRole("button", { name: "Copy CA" }));
      await waitFor(() => expect(writeText).toHaveBeenCalledWith(tokenCA));
      expect(
        screen.getByRole("link", { name: "Buy" }).getAttribute("href"),
      ).toBe("https://jup.ag/swap/SOL-" + tokenCA);
    } finally {
      if (descriptor) Object.defineProperty(navigator, "clipboard", descriptor);
      else Reflect.deleteProperty(navigator, "clipboard");
    }
  });
});
