import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { Pool } from "pg";
import { createWorkspaceGateway, validateValue, validFile } from "../asterforge-workspace.mjs";

test("validates collections, records, graph references and allowed files",()=>{
  assert.throws(()=>validateValue("../secret",[]));
  assert.throws(()=>validateValue("agents",[{id:"abc",demo:true}]));
  assert.throws(()=>validateValue("graph:abc",{nodes:[],edges:[{from:"a",to:"b"}]}));
  assert.equal(validateValue("config:workspace","Forge"),"Forge");
  assert.equal(validFile("../../secret.txt","text/plain"),false);
  assert.equal(validFile("script.exe","application/octet-stream"),false);
  assert.equal(validFile("notes.md","text/markdown"),true);
});
const key="test-only-session-key";
async function start(env) {
  const gateway=createWorkspaceGateway({sessionApiKey:key,env});
  const server=createServer((req,res)=>{if(!gateway(req,res)){res.writeHead(404);res.end();}});
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  const root="http://127.0.0.1:"+server.address().port+"/asterforge-workspace/";
  return {root,request:(path,init={})=>fetch(root+path,{...init,headers:{"X-Session-API-Key":key,...init.headers}}),close:async()=>{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));await gateway.close();}};
}
test("disabled gateway never connects, rejects unauthorized and foreign origin",async()=>{
  const s=await start({});
  try {
    assert.equal((await s.request("status")).status,503);
    assert.equal((await fetch(s.root+"status")).status,403);
    assert.equal((await s.request("status",{headers:{Origin:"https://evil.example"}})).status,403);
    assert.equal((await s.request("status",{headers:{"X-Forwarded-For":"203.0.113.8"}})).status,403);
  }finally{await s.close();}
});
const url=process.env.ASTERFORGE_TEST_DATABASE_URL;
test("real PostgreSQL migration, CRUD, revision conflict, files and restart",{skip:!url},async()=>{
  const parsed=new URL(url);
  assert(["127.0.0.1","localhost"].includes(parsed.hostname)&&parsed.pathname==="/af_workspace_test","Use only dedicated local test DB.");
  const p=new Pool({connectionString:url});
  await p.query(await readFile(new URL("../../forge/private/002.sql",import.meta.url),"utf8"));
  await p.query(await readFile(new URL("../../forge/private/003-workspace.sql",import.meta.url),"utf8"));
  await p.end();
  const env={ASTERFORGE_WORKSPACE_ENABLED:"1",ASTERFORGE_DATABASE_URL:url};
  let s=await start(env);
  const put=async(name,revision,value)=>s.request("state/"+name,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({revision,value})});
  const conv=[{id:"conv01",title:"Real test",demo:false,model:"test-model",messages:[{id:"msg1",text:"hello",role:"user",time:"12:00"},{id:"msg2",text:"world",role:"assistant",time:"12:01"}]}];
  const agents=[{id:"agent01",name:"Test agent",description:"A local test",category:"Research",model:"local",instructions:"Test",tools:[],status:"Draft"}];
  const flows=[{id:"flow01",name:"Flow",description:"Local flow",category:"Research",status:"Draft"}];
  const graph={nodes:[{id:"node01",kind:"Manual Trigger",name:"Trigger",x:1,y:2,prompt:"",model:"",profile:""}],edges:[]};
  const runs=[{id:"run01",kind:"workflow",resourceId:"flow01",name:"Flow",status:"Completed",startedAt:new Date().toISOString(),result:"local deterministic result"}];
  const library=[{id:"lib01",name:"Notes",description:"Test",category:"Documents",tags:["a"]}];
  let file;
  try {
    assert.equal((await s.request("status")).status,200);
    for(const [name,value] of Object.entries({conversations:conv,agents,flows,"graph:flow01":graph,executions:runs,library,"config:workspace":"Test workspace"})){
      const response=await put(name,0,value);assert.equal(response.status,200,await response.text().then(x=>x.slice(0,200)));
    }
    assert.equal((await put("conversations",0,[])).status,409);
    assert.equal((await put("agents",1,[{id:"bad",name:""}])).status,400);
    assert.equal((await s.request("files",{method:"POST",headers:{"X-File-Name":"..%2Fsecret.txt","Content-Type":"text/plain"},body:"abc"})).status,415);
    const upload=await s.request("files",{method:"POST",headers:{"X-File-Name":"notes.txt","Content-Type":"text/plain"},body:"persistent test"});
    assert.equal(upload.status,201);file=await upload.json();
  }finally{await s.close();}
  s=await start(env);
  try {
    assert.deepEqual((await (await s.request("state/conversations")).json()).value,conv);
    assert.deepEqual((await (await s.request("state/agents")).json()).value,agents);
    assert.deepEqual((await (await s.request("state/graph:flow01")).json()).value,graph);
    assert.equal((await (await s.request("state/config:workspace")).json()).value,"Test workspace");
    assert.deepEqual((await (await s.request("state/executions")).json()).value,runs);
    assert.deepEqual((await (await s.request("state/library")).json()).value,library);
    const dl=await s.request("files/"+file.id);assert.equal(dl.status,200);assert.equal(await dl.text(),"persistent test");assert.match(dl.headers.get("content-disposition"),/^attachment/);
    const metrics=await (await s.request("metrics")).json();assert.equal(metrics.counts.conversations,1);assert.equal(metrics.executions[0].count,1);
    assert.equal((await put("conversations",1,[])).status,200);
    assert.deepEqual((await (await s.request("state/conversations")).json()).value,[]);
    assert.equal((await s.request("files/"+file.id,{method:"DELETE"})).status,200);
    assert.equal((await s.request("files/"+file.id)).status,404);
  }finally{await s.close();}
  const verify=new Pool({connectionString:url});
  assert.equal((await verify.query("SELECT count(*)::int AS n FROM studio.af_message")).rows[0].n,0);
  await verify.end();
});
