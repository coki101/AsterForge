import { expect, it } from "vitest";
import { keywords, blueprint, shortlist } from "./blueprint";
it("keeps contact and long key material out of proposed public terms", () => {
  expect(
    keywords(
      "Build a tool for test@example.org https://example.com/abc So11111111111111111111111111111111111111112",
    ),
  ).toBe("");
  expect(keywords("Build a Solana price alert tool")).toBe(
    "solana price alert",
  );
  expect(keywords("")).toBe("");
});
it("selects different starter interactions by idea", () => {
  expect(blueprint("reservar cita").title).toBe("Bookings");
  expect(blueprint("Solana liquidity monitor").title).toBe("Watchlist");
  expect(blueprint("expenses tracker").done).toBe("Paid");
});
it("excludes archived or off-site references before ranking matches", () => {
  const ref = (url: string, relevance: number, archived = false) => ({
    url,
    id: url,
    evidence: { title: url, excerpt: "", relevance, repo: { archived } },
  });
  const a = ref("https://github.com/a/b", 40),
    b = ref("https://github.com/a/c", 60);
  expect(
    shortlist([
      a,
      ref("https://example.org/a/d", 100),
      b,
      ref("https://github.com/a/e", 100, true),
    ]),
  ).toEqual([b, a]);
});
