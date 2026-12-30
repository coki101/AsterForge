import { address } from "../auth.ts";
import { quote } from "../engines.ts";
import { z } from "zod";
import { cached } from "../sentinel/sources.ts";
export function indicative(b: any) {
  const input = address.parse(b.input),
    output = address.parse(b.output),
    amount = z
      .string()
      .regex(/^[1-9]\d{0,18}$/)
      .parse(b.amount);
  return cached(
    "quote:" + [input, output, amount].join(":"),
    5000,
    async () => {
      const x = await quote(input, output, amount);
      return {
        input,
        output,
        amount,
        receiveRaw: x.outAmount,
        impact: x.priceImpactPct ?? x.priceImpact ?? null,
        slippageBps: x.slippageBps ?? null,
        route: x.routePlan?.map((r: any) => r.swapInfo?.label),
        feeBps: x.feeBps ?? null,
        expires: new Date(Date.now() + 10000).toISOString(),
        mode: "Indicative only · no signature",
      };
    },
  );
}
