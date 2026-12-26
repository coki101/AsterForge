import test from 'node:test';
import assert from 'node:assert/strict';
import {createCore} from './core.mjs';
import {publicConfig} from './public-config.mjs';
test('public evidence requires explicit consent and compatible agent; source data is retained',async()=>{
  let source;
  const engine={status:async()=>({online:true,models:['qwen2.5:3b']}),generate:async(_m,msg,_s,emit)=>{assert.match(msg[1].content,/deterministic test data/);emit('answer');return 'answer'}};
  const core=createCore(':memory:',engine,async d=>{source=d;return {sources:[{url:'https://example.test'}],data:'deterministic test data'}});
  try{
    const {user}=core.account('tester','long-password-123',true),crew=core.agents(user.id),research=crew.find(a=>a.role==='RESEARCHER'),developer=crew.find(a=>a.role==='DEVELOPER');
    assert.throws(()=>core.createRun(user.id,{agents:[research.id],goal:'read',evidence:{kind:'github',target:'octocat/Hello-World'}}),/approval/);
    assert.throws(()=>core.createRun(user.id,{agents:[developer.id],goal:'read',evidence:{kind:'github',target:'octocat/Hello-World',confirm:true}}),/appropriate agent/);
    const id=core.createRun(user.id,{agents:[research.id],goal:'read',evidence:{kind:'github',target:'octocat/Hello-World',confirm:true}});
    await core.tick();
    for(let i=0;i<100&&core.getRun(user.id,id).status==='running';i++)await new Promise(r=>setTimeout(r,10));
    assert.equal(core.getRun(user.id,id).status,'completed');assert.equal(source.role,'Researcher');assert.match(core.getRun(user.id,id).output,/Verified public read/);
  }finally{await core.close()}
});
test('operator links fail closed without verified mint and exact buy URL',async()=>{
  const mint='So11111111111111111111111111111111111111112';
  const env={ASTER_PUBLIC_MINT:mint,ASTER_BUY_URL:'https://example.test',ASTER_X_URL:'https://x.com/Example'};
  const invalid=publicConfig(env,async()=>({mint:false}));assert.equal((await invalid()).mint,null);
  const valid=publicConfig(env,async()=>({mint:true}));const cfg=await valid();assert.equal(cfg.mint,mint);assert.equal(cfg.buy,null);assert.equal(cfg.x,env.ASTER_X_URL);
});
