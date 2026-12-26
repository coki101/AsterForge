import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {once} from 'node:events';
import {createCore} from './core.mjs';
import {createServer} from './server.mjs';
import {makeLimiter,deploymentPolicy} from './policy.mjs';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
test('rate limiter rejects floods, expires buckets and bounds cardinality',()=>{
 const limit=makeLimiter({maxKeys:2,windowMs:100});
 limit('a',2,0);limit('a',2,1);assert.throws(()=>limit('a',2,2),/Too many/);limit('b',2,3);
 assert.throws(()=>limit('c',2,4),/limit reached/);limit('c',2,104);
});
test('self-hosted exact origin, secure cookie, registration and sandbox default deny; forwarded headers never authorize',async()=>{
 assert.throws(()=>deploymentPolicy({ASTER_MODE:'self-hosted',ASTER_PUBLIC_ORIGIN:'http://example.test'}),/HTTPS/);
 assert.throws(()=>deploymentPolicy({ASTER_MODE:'web'}),/must be/);
 const core=createCore(':memory:');core.account('alice','long-password-abc',true);
 const policy=deploymentPolicy({ASTER_MODE:'self-hosted',ASTER_PUBLIC_ORIGIN:'https://forge.example.test'});
 const server=createServer(core,{port:0,policy});server.listen(0,'127.0.0.1');await once(server,'listening');
 const call=(path,data,headers={})=>new Promise((resolve,reject)=>{
  const raw=data===undefined?undefined:JSON.stringify(data);
  const req=http.request({hostname:'127.0.0.1',port:server.address().port,path:'/core'+path,method:raw?'POST':'GET',headers:{Host:'forge.example.test',...(raw?{Origin:'https://forge.example.test','Content-Type':'application/json','Content-Length':Buffer.byteLength(raw)}:{}),...headers}},res=>{let body='';res.on('data',c=>body+=c);res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:JSON.parse(body)}))});req.on('error',reject);req.end(raw)
 });
 try{
  assert.equal((await call('/health',undefined,{Host:'attacker.test','X-Forwarded-Host':'forge.example.test'})).status,403);
  assert.equal((await call('/login',{name:'alice',password:'long-password-abc'},{Origin:'https://attacker.test'})).status,403);
  assert.equal((await call('/register',{name:'other',password:'long-password-def'})).status,403);
  const health=await call('/health');assert.equal(health.body.mode,'self-hosted');assert.equal(health.body.sandbox,false);
  const result=await call('/login',{name:'alice',password:'long-password-abc'});assert.equal(result.status,200);assert.match(result.headers['set-cookie'][0],/HttpOnly; SameSite=Strict; Max-Age=604800; Secure/);assert.match(result.headers['strict-transport-security'],/max-age/);
  const cookie=result.headers['set-cookie'][0].split(';')[0];
  assert.equal((await call('/sandbox',{language:'javascript',code:'1+1',confirm:true},{Cookie:cookie})).status,403);
  assert.equal((await call('/dashboard',undefined,{Cookie:cookie,'Sec-Fetch-Site':'cross-site'})).status,403);
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));await core.close()}
});
test('private download prevents HTML execution and cross-account artifact access; SSE connection limit and cancellation',async()=>{
 const payload='\x60\x60\x60asterfile\n'+JSON.stringify({path:'index.html',content:'<script>throw Error("untrusted")</script>'})+'\n\x60\x60\x60';
 const engine={status:async()=>({online:true,models:['qwen2.5:3b']}),generate:async(_m, messages,signal,emit)=>{if(messages[1].content.includes('hold'))await new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}));signal.throwIfAborted();emit(payload);return payload}};
 const core=createCore(':memory:',engine);
 const a=core.account('alice','long-password-abc',true),b=core.account('bravo','long-password-def',true);
 const server=createServer(core,{port:0});server.listen(0,'127.0.0.1');await once(server,'listening');const origin='http://127.0.0.1:'+server.address().port;
 const call=(path,who=a,opts={})=>fetch(origin+'/core'+path,{...opts,headers:{Cookie:'aster_session='+who.token,...opts.headers}});
 let readers=[];
 try{
  const ids=core.agents(a.user.id).map(a=>a.id);const job=core.createRun(a.user.id,{goal:'create artifacts',agents:ids,mode:'coordinated'});await core.tick();
  for(let i=0;i<100&&core.getRun(a.user.id,job).status!=='completed';i++)await delay(20);
  assert.equal(core.getRun(a.user.id,job).status,'completed');assert.equal(core.artifacts(a.user.id,job).length,11);
  const file=core.artifacts(a.user.id,job)[0];
  assert.equal((await call('/artifacts/'+file.id,b)).status,404);
  const download=await call('/artifacts/'+file.id+'/download');assert.equal(download.status,200);assert.equal(download.headers.get('content-type'),'application/octet-stream');assert.match(download.headers.get('content-disposition'),/attachment/);assert.equal(download.headers.get('x-content-type-options'),'nosniff');assert.match(await download.text(),/untrusted/);
  const waiting=core.createRun(a.user.id,{goal:'hold',agents:[ids[0]]});await core.tick();
  for(let i=0;i<3;i++){const res=await call('/runs/'+waiting+'/events');assert.equal(res.status,200);readers.push(res.body.getReader())}
  assert.equal((await call('/runs/'+waiting+'/events')).status,429);
  core.cancel(a.user.id,waiting);
  for(const reader of readers)await reader.cancel();readers=[];
  const old=core.events(a.user.id,job).at(-2).seq;
  const sse=await call('/runs/'+job+'/events',a,{headers:{'Last-Event-ID':String(old)}});const content=await sse.text();assert.ok(!content.includes('id: '+old+'\n'));assert.match(content,/event: snapshot/);
 }finally{for(const r of readers)await r.cancel();server.closeAllConnections();await new Promise(r=>server.close(r));await core.close()}
});
test('reviewed generated JavaScript is only executed after approval and Test Engineer participation',async()=>{
 const payload='\x60\x60\x60asterfile\n'+JSON.stringify({path:'test.js',content:'if (2+3!==5) throw Error("wrong"); "PASS"'} )+'\n\x60\x60\x60';
 const core=createCore(':memory:',{status:async()=>({online:true,models:['qwen2.5:3b']}),generate:async(_m,_msg,_s,emit)=>{emit(payload);return payload}});
 const a=core.account('alice','long-password-abc',true),b=core.account('bravo','long-password-def',true),crew=core.agents(a.user.id);
 const id=core.createRun(a.user.id,{goal:'create test',agents:crew.filter(a=>['DEVELOPER','TEST ENGINEER'].includes(a.role)).map(a=>a.id)});await core.tick();for(let i=0;i<100&&core.getRun(a.user.id,id).status!=='completed';i++)await delay(20);
 const file=core.artifacts(a.user.id,id)[0];
 const server=createServer(core,{port:0});server.listen(0,'127.0.0.1');await once(server,'listening');const origin='http://127.0.0.1:'+server.address().port;
 const call=(owner,confirm)=>fetch(origin+'/core/artifacts/'+file.id+'/test',{method:'POST',headers:{Origin:origin,Cookie:'aster_session='+owner.token,'Content-Type':'application/json'},body:JSON.stringify({confirm})});
 try{
  assert.equal((await call(a,false)).status,400);assert.equal((await call(b,true)).status,404);
  const approved=await call(a,true);assert.equal(approved.status,200);assert.equal((await approved.json()).result.stdout,'PASS');
  assert.equal(core.sandboxRecords(a.user.id)[0].artifactId,file.id);assert.ok(core.events(a.user.id,id).some(e=>e.kind==='sandbox'&&e.message.endsWith('passed')));
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));await core.close()}
});
