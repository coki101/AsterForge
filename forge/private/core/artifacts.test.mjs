import test from 'node:test';
import assert from 'node:assert/strict';
import {extractArtifacts,safeArtifactPath} from './artifacts.mjs';
import {createCore} from './core.mjs';
const file=(path,content)=>'\x60\x60\x60asterfile\n'+JSON.stringify({path,content})+'\n\x60\x60\x60';
test('untrusted model files cannot escape a project path or replace another file by case',()=>{
  for(const name of ['../test.js','/tmp/test.py','C:/test.ts','src\\test.js','.env','src/.git/config.md','src/CON.txt','test.js.','a//b.js','x.exe'])assert.equal(safeArtifactPath(name),false,name);
  const items=extractArtifacts([file('src/app.js','export const x=1;'),file('SRC/APP.JS','replacement'),file('../x.py','bad'),file('test.py','x'.repeat(24001)),file('README.md','# usage')].join('\n'));
  assert.deepEqual(items.map(x=>x.path),['src/app.js','README.md']);
});
test('only actual completed model output creates private durable draft artifacts',async()=>{
  const text=file('app.py','print(42)')+'\n'+file('../bad.py','false');
  const core=createCore(':memory:',{status:async()=>({online:true,models:['qwen2.5:3b']}),generate:async(_m,_msg,_s,emit)=>{emit(text);return text}});
  try{
    const a=core.account('alice','long-password-abc',true).user,b=core.account('bravo','long-password-def',true).user;
    const run=core.createRun(a.id,{goal:'create a draft',agents:[core.agents(a.id)[0].id]});await core.tick();
    for(let i=0;i<100&&core.getRun(a.id,run).status!=='completed';i++)await new Promise(r=>setTimeout(r,10));
    assert.equal(core.getRun(a.id,run).status,'completed');const [item,...rest]=core.artifacts(a.id,run);assert.equal(rest.length,0);assert.equal(item.path,'app.py');assert.equal(item.bytes,9);assert.equal(core.artifact(a.id,item.id).content,'print(42)');assert.throws(()=>core.artifact(b.id,item.id),/Not found/);assert.throws(()=>core.artifacts(b.id,run),/Not found/);assert.equal(core.exportData(a.id).artifacts.length,1);core.deleteRun(a.id,run);assert.throws(()=>core.artifact(a.id,item.id),/Not found/);
  }finally{await core.close()}
});
test('structured drafts are opt-in, schema-bound and private to their owner',async()=>{
  const text=JSON.stringify({path:'sum.js',content:'2 + 3'});
  let schemaSeen=false;
  const core=createCore(':memory:',{supportsStructuredArtifacts:true,status:async()=>({online:true,models:['qwen2.5:3b']}),generate:async(_m,_msg,_s,emit,format)=>{if(format){schemaSeen=true;assert.deepEqual(format.required,['path','content']);emit(text);return text}emit('text result');return 'text result'}});
  try{
    const a=core.account('charlie','long-password-abc',true).user;
    const developer=core.agents(a.id).find(x=>x.role==='DEVELOPER'),researcher=core.agents(a.id).find(x=>x.role==='RESEARCHER');
    assert.throws(()=>core.createRun(a.id,{goal:'create a draft',agents:[researcher.id],artifactMode:true}),/Developer/);
    const id=core.createRun(a.id,{goal:'create a draft',agents:[developer.id],artifactMode:true});await core.tick();
    for(let i=0;i<100&&core.getRun(a.id,id).status!=='completed';i++)await new Promise(r=>setTimeout(r,10));
    assert.equal(core.getRun(a.id,id).status,'completed');assert.equal(schemaSeen,true);
    const [item]=core.artifacts(a.id,id);assert.equal(item.path,'sum.js');assert.equal(core.artifact(a.id,item.id).content,'2 + 3');
  }finally{await core.close()}
});
