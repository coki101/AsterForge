import {engineFor} from './private/core/openhands.mjs';
const engine=engineFor();let status;
for(let i=0;i<30;i++){status=await engine.status();if(status.online)break;await new Promise(r=>setTimeout(r,500))}
console.log(JSON.stringify({provider:status.provider,online:status.online,agentServerReady:status.agentServerReady,models:status.models}));
if(!status.online||!status.agentServerReady)throw Error('Live Agent Server not ready');
const model=process.env.ASTER_LIVE_MODEL??'qwen2.5:0.5b';const start=Date.now();
const output=await engine.generate(model,[{role:'system',content:'Respond with short plain text. No tools.'},{role:'user',content:'What is 2 + 3? Answer in one sentence.'}],AbortSignal.timeout(90000),()=>{});
console.log(JSON.stringify({durationMs:Date.now()-start,output}));
if(!/\b5\b|\bfive\b/i.test(output))throw Error('Model did not answer the verification question correctly');
