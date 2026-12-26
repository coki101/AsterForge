import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {createCore} from './core.mjs';
import {createServer} from './server.mjs';
import {ollama} from './ollama.mjs';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){for(let i=0;i<80;i++){const value=await fn();if(value)return value;await delay(25)}throw Error('Timed out')}
test('HTTP auth, owner isolation, sequential agent context, persisted history, SSE and flow controls',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'aster-test-')),path=join(dir,'core.db');
  const received=[];
  const engine={status:async()=>({online:true,models:['qwen2.5:3b']}),generate:async(_model,messages,signal,emit)=>{signal.throwIfAborted();received.push(messages);const answer='Test transport output '+received.length;emit(answer);return answer}};
  let core=createCore(path,engine);let server=createServer(core,{port:0});server.listen(0,'127.0.0.1');await once(server,'listening');
  const origin='http://127.0.0.1:'+server.address().port;
  const call=async(path,data,cookie='',requestOrigin=origin)=>{const r=await fetch(origin+'/core'+path,{method:data===undefined?'GET':'POST',headers:{...(data===undefined?{}:{'Content-Type':'application/json',Origin:requestOrigin}),Cookie:cookie},body:data===undefined?undefined:JSON.stringify(data)});return {status:r.status,data:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]}};
  try{
    assert.equal((await call('/dashboard')).status,401);
    assert.equal((await call('/register',{name:'alice',password:'some-password-123'},'','https://invalid.example')).status,403);
    const a=await call('/register',{name:'alice',password:'some-password-123'});assert.equal(a.status,200);assert.ok(a.cookie);
    const b=await call('/register',{name:'bravo',password:'some-password-456'});assert.notEqual(a.data.id,b.data.id);
    const dashboard=(await call('/dashboard',undefined,a.cookie)).data;assert.equal(dashboard.agents.length,10);assert.equal(dashboard.runs.length,0);
    const agents=dashboard.agents.slice(0,3).map(a=>a.id);
    assert.equal((await call('/runs',{goal:'test task',agents},b.cookie)).status,404);
    const mission=await call('/runs',{goal:'test task',agents},a.cookie);assert.equal(mission.status,201);
    const id=mission.data.id;
    assert.equal((await call('/runs/'+id,undefined,b.cookie)).status,404);
    const stream=await fetch(origin+'/core/runs/'+id+'/events',{headers:{Cookie:a.cookie}});assert.equal(stream.status,200);
    const body=await stream.text();assert.match(body,/event: snapshot/);assert.match(body,/completed/);
    const done=(await call('/runs/'+id,undefined,a.cookie)).data;assert.equal(done.status,'completed');assert.equal(received.length,3);assert.match(received[1][1].content,/Test transport output 1/);assert.match(done.output,/Test transport output 3/);
    const flow=await call('/flows',{name:'Flow',goal:'check documentation',interval:15,agents},a.cookie);assert.equal(flow.status,201);
    assert.equal((await call('/flows/'+flow.data.id+'/pause',{},a.cookie)).status,200);
    assert.equal((await call('/flows/'+flow.data.id+'/resume',{},b.cookie)).status,404);
    assert.equal((await call('/logout',{},a.cookie)).status,200);
    assert.equal((await call('/dashboard',undefined,a.cookie)).status,401);
    const login=await call('/login',{name:'alice',password:'some-password-123'});assert.equal(login.status,200);
    assert.equal((await call('/dashboard',undefined,login.cookie)).data.runs[0].id,id);
    server.closeAllConnections();await new Promise(r=>server.close(r));await core.close();
    core=createCore(path,engine);assert.equal(core.runs(a.data.id)[0].status,'completed');assert.equal(core.auth(login.cookie.split('=')[1]).id,a.data.id);
    core.deleteAccount(a.data.id);assert.equal(core.runs(a.data.id).length,0);assert.equal(core.agents(b.data.id).length,10);
  }finally{if(server.listening){server.closeAllConnections();await new Promise(r=>server.close(r))}await core.close();rmSync(dir,{recursive:true,force:true})}
});
test('running cancellation aborts model transport and retains cancelled status; offline is not success',async()=>{
  let aborted=false;
  const engine={status:async()=>({online:true,models:['qwen2.5:3b']}),generate:async(_m,_msg,signal,emit)=>{emit('partial');await new Promise((resolve,reject)=>signal.addEventListener('abort',()=>{aborted=true;reject(signal.reason)},{once:true}));return ''}};
  const core=createCore(':memory:',engine);
  try{
    const {user}=core.account('tester','long-password-123',true),agents=[core.agents(user.id)[0].id],id=core.createRun(user.id,{goal:'cancel example',agents});
    await core.tick();await until(()=>core.getRun(user.id,id).output.includes('partial'));
    core.cancel(user.id,id);await until(()=>aborted);assert.equal(core.getRun(user.id,id).status,'cancelled');
    engine.status=async()=>({online:false,models:[]});const next=core.retry(user.id,id);await core.tick();await until(()=>core.getRun(user.id,next).status==='failed');assert.match(core.getRun(user.id,next).error,/offline/);
  }finally{await core.close()}
});
test('Ollama transport parses actual NDJSON chunks and rejects truncated completion',async()=>{
  const stream=parts=>new Response(new ReadableStream({start(c){for(const p of parts)c.enqueue(new TextEncoder().encode(p));c.close()}}));
  const engine=ollama('http://127.0.0.1:11434',async()=>stream(['{"message":{"content":"hi"}','}\n{"message":{"content":" there"},"done":true}\n']));
  const chunks=[];assert.equal(await engine.generate('model',[],new AbortController().signal,t=>chunks.push(t)),'hi there');assert.deepEqual(chunks,['hi',' there']);
  const truncated=ollama('http://127.0.0.1:11434',async()=>stream(['{"message":{"content":"incomplete"}}\n']));
  await assert.rejects(truncated.generate('model',[],new AbortController().signal,()=>{}),/without a complete response/);
});
