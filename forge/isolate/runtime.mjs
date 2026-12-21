import variant from "@jitl/quickjs-singlefile-cjs-release-sync";
import { newQuickJSWASMModuleFromVariant } from "quickjs-emscripten-core";

import { runBounded } from "./evaluator.mjs";
export const evaluate = (code) =>
  runBounded(code, () => newQuickJSWASMModuleFromVariant(variant));
