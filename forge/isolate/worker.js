import { evaluate } from "./runtime.mjs";
self.onmessage = async ({ data }) => {
  try {
    self.postMessage({ text: await evaluate(data) });
  } catch (e) {
    self.postMessage({ error: e.message || "Execution stopped" });
  }
};
