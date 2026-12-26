import test from 'node:test';
import assert from 'node:assert/strict';
import {sandboxSpec,executeSandbox} from './sandbox.mjs';
test('sandbox requires explicit approval and an immutable allowlisted image',async()=>{
  await assert.rejects(executeSandbox({code:'print(1)',language:'python'}),/approval/);
  assert.throws(()=>sandboxSpec('python',{ASTER_SANDBOX_PYTHON:'python:latest'}),/digest-pinned/);
  assert.throws(()=>sandboxSpec('shell',{}),/Unsupported/);
  const digest='python@sha256:'+'1'.repeat(64),spec=sandboxSpec('python',{ASTER_SANDBOX_PYTHON:digest},'aster-test');
  for(const flag of ['--pull=never','--network=none','--read-only','--cap-drop=ALL','--memory=128m','--pids-limit=32','--user=10000:10000'])assert.ok(spec.args.includes(flag));
  assert.ok(!spec.args.includes('-v'));assert.ok(!spec.args.includes('--privileged'));assert.deepEqual(spec.args.slice(-4),[digest,'-I','-B','-']);
});
test('QuickJS fallback performs actual JavaScript tests in a fresh bounded WASM runtime',async()=>{
 const good=await executeSandbox({confirm:true,language:'quickjs',code:'if(2+2!==4)throw Error("wrong");[typeof process,typeof fetch,typeof require,typeof phantom].join(",")'});
 assert.equal(good.status,'passed');assert.equal(good.stdout,'undefined,undefined,undefined,undefined');
 const bad=await executeSandbox({confirm:true,language:'quickjs',code:'throw Error("assertion failed")'});assert.equal(bad.status,'failed');assert.match(bad.stderr,/assertion failed/);
 const loop=await executeSandbox({confirm:true,language:'quickjs',code:'for(;;){}'});assert.equal(loop.status,'limited');
});
