import test from 'node:test';
import assert from 'node:assert/strict';
import {createCore} from './core.mjs';
test('parallel work respects global inference limit; coordinator plans and reviews',async()=>{
  let concurrent=0,max=0;const calls=[];
  const engine={status:async()=>({online:true,models:['qwen2.5:3b']}),generate:async(_model,messages,signal,emit)=>{concurrent++;max=Math.max(concurrent,max);calls.push(messages[1].content);try{await new Promise(r=>setTimeout(r,30));signal.throwIfAborted();emit('checked');return 'checked'}finally{concurrent--}}};
  const core=createCore(':memory:',engine);
  async function finish(owner,id){for(let i=0;i<100;i++){const r=core.getRun(owner,id);if(!['queued','running'].includes(r.status))return r;await new Promise(r=>setTimeout(r,15))}throw Error('Timeout')}
  try{
    const {user}=core.account('tester','long-password-123',true),crew=core.agents(user.id),selected=crew.slice(0,4).map(a=>a.id);
    const id=core.createRun(user.id,{agents:selected,goal:'Collaborate',mode:'parallel'});await core.tick();assert.equal((await finish(user.id,id)).status,'completed');assert.equal(max,2);
    const coordinator=crew.find(a=>a.role==='ASTER CORE');const dev=crew.find(a=>a.role==='DEVELOPER');
    const mission=core.createRun(user.id,{agents:[coordinator.id,dev.id],goal:'Plan development',mode:'coordinated'});await core.tick();const result=await finish(user.id,mission);
    assert.equal(result.status,'completed');assert.match(result.output,/ASTER CORE · plan/);assert.match(result.output,/ASTER CORE · final review/);assert.match(calls.at(-1),/Synthesize/);const events=core.events(user.id,mission);assert.ok(events.some(e=>e.agentId===coordinator.id&&e.phase==='plan'&&e.state==='started'));assert.ok(events.some(e=>e.agentId===dev.id&&e.phase==='generate'&&e.state==='completed'));assert.ok(events.some(e=>e.agentId===coordinator.id&&e.phase==='review'&&e.state==='completed'));const other=core.account('other','other-password-123',true).user;assert.deepEqual(core.visualEvents(other.id),{});assert.throws(()=>core.events(other.id,mission));
  }finally{await core.close()}
});
