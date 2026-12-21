import variant from "@jitl/quickjs-singlefile-cjs-release-sync";
import { newQuickJSWASMModuleFromVariant } from "quickjs-emscripten-core";

// This module receives text only. No host capabilities are bridged into QuickJS.
export async function evaluate(code) {
  if (typeof code !== "string" || !code.trim() || code.length > 32768)
    throw Error("Enter 1–32,768 characters.");
  const wasm = await newQuickJSWASMModuleFromVariant(variant);
  const runtime = wasm.newRuntime();
  runtime.setMemoryLimit(12 * 1024 * 1024);
  runtime.setMaxStackSize(256 * 1024);
  const until = Date.now() + 1400;
  runtime.setInterruptHandler(() => Date.now() >= until);
  const vm = runtime.newContext();
  try {
    const result = vm.evalCode(code, "check.js", { type: "global" });
    const value = result.error || result.value;
    try {
      if (result.error) {
        const message = vm.getProp(value, "message");
        try {
          throw Error(
            vm.typeof(message) === "string"
              ? vm.getString(message).slice(0, 1000)
              : "Check failed",
          );
        } finally {
          message.dispose();
        }
      }
      if (vm.typeof(value) === "object" || vm.typeof(value) === "function")
        return "Completed. Return a string or number to display a result.";
      return String(vm.dump(value)).slice(0, 12000);
    } finally {
      value.dispose();
    }
  } finally {
    vm.dispose();
    runtime.dispose();
  }
}
