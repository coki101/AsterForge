/** Live QA only: requires an actual local Ollama. Creates a disposable database.
 * ASTER_LIVE_MODEL=qwen2.5:0.5b ASTER_LIVE_REPORT=/tmp/report.json node forge/live-core.mjs
 * Never use a user's production state or commercial credentials. */
import {createCore,roles} from './private/core/core.mjs';
import {ollama} from './private/core/ollama.mjs';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {performance} from 'node:perf_hooks';
const dir=mkdtempSync(join(tmpdir(),'aster-live-')),model=process.env.ASTER_LIVE_MODEL??'qwen2.5:0.5b';
const transport=ollama();const before=await transport.status();
if(!before.online||!before.models.includes(model))throw Error('Live test blocked: local model not installed');
const samples=[];
const engine={...transport,generate:async(m,msg,signal,emit,format)=>{let first=null;const start=performance.now();const answer=await transport.generate(m,msg,signal,t=>{first??=performance.now()-start;emit(t)},format);samples.push({model:m,firstTokenMs:Math.round(first??0),durationMs:Math.round(performance.now()-start),chars:answer.length});return answer}};
let core=createCore(join(dir,'core.db'),engine);
const report={model,hardware:{cpu:before.cpu,ramBytes:before.ramBytes,gpus:before.gpus},individual:[],multi:null,samples,artifacts:[]};
async function wait(owner,id){const limit=Date.now()+306000;while(Date.now()<limit){const r=core.getRun(owner,id);if(!['running','queued'].includes(r.status))return r;await new Promise(r=>setTimeout(r,150))}throw Error('Live mission timeout')}
try{
 const {user,token}=core.account('liveqa','Temporary-QA-password-2026',true);
 for(const a of core.agents(user.id))core.saveAgent(user.id,{...a,model,instructions:a.instructions+' Answer in at most 50 words. Do not claim execution or external reads.'},a.id);
 const crew=core.agents(user.id);
 for(const role of process.env.ASTER_LIVE_SKIP_INDIVIDUAL==='1'?[]:roles){
  const agent=crew.find(a=>a.role===role),start=performance.now();const id=core.createRun(user.id,{goal:'In one short sentence, explain your specialty and one useful task involving a simple addition function. Do not claim to have executed anything.',agents:[agent.id]});
  await core.tick();const run=await wait(user.id,id);const item={role,status:run.status,durationMs:Math.round(performance.now()-start),output:run.output,error:run.error};report.individual.push(item);console.log(role,run.status,item.durationMs);
 }
 const requested=['ASTER CORE','RESEARCHER','DEVELOPER','DESIGNER','SECURITY','TEST ENGINEER','DOCUMENTATION'];
 for(const a of core.agents(user.id)){
  let instructions=a.instructions+' Keep your response short (at most 80 words).';
  if(a.role==='DEVELOPER')instructions+=' Return the path sum.js and content containing a simple JavaScript add(a,b) function, an if statement throwing Error when add(2,3) is not 5, and the final string expression PASS. No console, DOM, imports or dependencies.';
  if(a.role==='TEST ENGINEER')instructions+=' Inspect the code and propose an exact assertion. Do not claim you actually ran tests.';
  if(a.role==='RESEARCHER')instructions+=' Describe only evidence given; if unavailable, disclose it.';
  core.saveAgent(user.id,{...a,instructions},a.id)
 }
 const start=performance.now();
 const mission=core.createRun(user.id,{goal:'Create a tiny JavaScript calculator addition function with an assertion that checks 2 + 3 = 5. Research the expected behavior, write code, design a simple interface in text, review safety, propose tests, and document usage. The Developer should return the structured sum.js file with complete standalone JavaScript source, with an explicit throwing assertion and final string PASS. Be brief; no external execution claims.',agents:requested.map(role=>crew.find(a=>a.role===role).id),mode:'coordinated',artifactMode:true});
 await core.tick();const done=await wait(user.id,mission);
 report.multi={status:done.status,error:done.error,durationMs:Math.round(performance.now()-start),output:done.output,events:core.events(user.id,mission)};
 report.artifacts=core.artifacts(user.id,mission).map(a=>core.artifact(user.id,a.id));
 await core.close();core=createCore(join(dir,'core.db'),engine);
 report.persistence=core.auth(token).id===user.id&&core.getRun(user.id,mission).status===done.status&&core.artifacts(user.id,mission).length===report.artifacts.length;
 console.log('Coordinated',done.status,'draft files',report.artifacts.length,'persisted',report.persistence);
 // Verify real abort before storing the final report, not a mocked transport.
 const cancel=core.createRun(user.id,{goal:'Write a detailed essay with many numbered paragraphs about software design.',agents:[crew[0].id]});await core.tick();
 const until=Date.now()+20000;while(Date.now()<until&&!core.getRun(user.id,cancel).output.trim())await new Promise(r=>setTimeout(r,50));
 const running=core.getRun(user.id,cancel).status;if(running==='running'){core.cancel(user.id,cancel);report.cancellation=(await wait(user.id,cancel)).status}
 else report.cancellation='not measured: already '+running;
 report.completed=report.individual.filter(x=>x.status==='completed').length;
 report.rssBytes=process.memoryUsage().rss;
}finally{await core.close();if(process.env.ASTER_LIVE_REPORT)writeFileSync(process.env.ASTER_LIVE_REPORT,JSON.stringify(report,null,2),{mode:0o600});rmSync(dir,{recursive:true,force:true})}
