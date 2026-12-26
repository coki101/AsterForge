// Operator-reviewed test for the sum.js fixture produced by forge/live-core.mjs.
// Never run this script against arbitrary mission reports; inspect the file first.
import {readFileSync} from 'node:fs';
import {executeSandbox} from './private/core/sandbox.mjs';
import {createHash} from 'node:crypto';
if(process.argv[3]!=='--confirm')throw Error('Usage: node forge/live-artifact-test.mjs <reviewed-report.json> --confirm');
const artifact=JSON.parse(readFileSync(process.argv[2])).artifacts.find(x=>x.path==='sum.js');
if(!artifact||createHash('sha256').update(artifact.content).digest('hex')!==artifact.sha256)throw Error('Missing artifact or hash mismatch');
const original=await executeSandbox({language:'quickjs',code:artifact.content,confirm:true});
// Original file remains unchanged. The console is defined only inside the VM.
// This fixture intentionally tests the generated addNumbers function.
const code="const console = Object.freeze({assert(condition,message){if(!condition)throw Error(message)},log(){}});\n"+artifact.content+"\nif(addNumbers(2,3)!==5||addNumbers(-1,1)!==0||addNumbers(0,0)!==0) throw Error('Independent assertions failed'); 'PASS: 3 independent assertions';";
const withHarness=await executeSandbox({language:'quickjs',code,confirm:true});
console.log(JSON.stringify({path:artifact.path,sha256:artifact.sha256,original,withHarness},null,2));
if(withHarness.status!=='passed')process.exitCode=1;
