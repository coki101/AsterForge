import variant from "@jitl/quickjs-singlefile-cjs-release-sync";
import { newQuickJSWASMModuleFromVariant } from "quickjs-emscripten-core";
import { runBounded } from "../isolate/evaluator.mjs";
let input = "";
for await (const chunk of process.stdin) input += chunk;
try {
  const { code } = JSON.parse(input);
  const result = await runBounded(code, () =>
    newQuickJSWASMModuleFromVariant(variant),
  );
  console.log(JSON.stringify({ result }));
} catch {
  console.log(
    JSON.stringify({
      error: "JavaScript failed or exceeded its time or memory limit.",
    }),
  );
}
