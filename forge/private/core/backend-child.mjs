// Disposable process, empty environment, no host capabilities bridged into the guest.
import { evaluate } from "../../isolate/runtime.mjs";
let data = "";
process.stdin.setEncoding("utf8");
for await (const chunk of process.stdin) {
  data += chunk;
  if (data.length > 90000) process.exit(1);
}
try {
  const { handler, input } = JSON.parse(data);
  const script =
    '"use strict";(()=>{' +
    handler +
    "\n;return JSON.stringify(handle(" +
    JSON.stringify(input) +
    "))})()";
  const result = await evaluate(script);
  JSON.parse(result);
  process.stdout.write(result);
} catch {
  process.exitCode = 1;
}
