import {spawn} from 'node:child_process';
import {Worker} from 'node:worker_threads';
import {randomUUID} from 'node:crypto';
import {Fault} from './core.mjs';
// Images must be installed locally by the authorized host operator and pinned by digest.
const localDockerHost=process.platform==='win32'?'npipe:////./pipe/docker_engine':'unix:///var/run/docker.sock';
const imagePattern=/^(?:[a-z0-9][a-z0-9._:/-]*@sha256:[a-f0-9]{64}|sha256:[a-f0-9]{64})$/;
export function sandboxSpec(language,env=process.env,name='aster-'+randomUUID()){
  const map={python:{image:env.ASTER_SANDBOX_PYTHON,entry:'/usr/local/bin/python',args:['-I','-B','-']},javascript:{image:env.ASTER_SANDBOX_NODE,entry:'/usr/local/bin/node',args:['--input-type=module','-']},typescript:{image:env.ASTER_SANDBOX_NODE,entry:'/usr/local/bin/node',args:['--input-type=module-typescript','-']}};
  const item=Object.hasOwn(map,language)?map[language]:null;
  if(!item)throw new Fault(400,'Unsupported language');
  if(!imagePattern.test(item.image??''))throw new Fault(503,'No digest-pinned sandbox image configured for this language');
  return {name,args:['--host',localDockerHost,'run','--rm','--log-driver=none','--pull=never','--name',name,'--network=none','--read-only','--cap-drop=ALL','--security-opt=no-new-privileges:true','--memory=128m','--memory-swap=128m','--cpus=0.5','--pids-limit=32','--ulimit','nofile=64:64','--ulimit','fsize=16777216:16777216','--ulimit','core=0:0','--init','--stop-timeout=1','--user=10000:10000','--tmpfs','/tmp:rw,noexec,nosuid,nodev,size=16m','-i','--entrypoint',item.entry,item.image,...item.args]};
}
let busy=false;
export async function executeSandbox(data,env=process.env,signal){
  signal?.throwIfAborted();
  if(data.confirm!==true)throw new Fault(400,'Explicit code execution approval required');
  if(typeof data.code!=='string'||!data.code.trim()||Buffer.byteLength(data.code)>24000)throw new Fault(400,'Code must be 1–24000 bytes');
  const spec=data.language==='quickjs'?null:sandboxSpec(data.language,env);
  if(busy)throw new Fault(429,'Sandbox busy');
  busy=true;
  const started=Date.now();
  try{
    if(!spec)return await new Promise((resolve,reject)=>{
      const worker=new Worker(new URL('./quickjs-worker.mjs',import.meta.url),{workerData:data.code,resourceLimits:{maxOldGenerationSizeMb:32,maxYoungGenerationSizeMb:8,stackSizeMb:2}});
      let finished=false;const settle=async(result,error)=>{if(finished)return;finished=true;clearTimeout(timer);signal?.removeEventListener('abort',stop);await worker.terminate().catch(()=>{});if(error)reject(error);else resolve({...result,durationMs:Date.now()-started})};
      const stop=()=>void settle({status:'limited',stdout:'',stderr:'Execution interrupted',exitCode:null});
      const timer=setTimeout(stop,4000);signal?.addEventListener('abort',stop,{once:true});
      worker.once('message',result=>void settle(result));worker.once('error',()=>void settle(null,new Fault(503,'QuickJS runtime unavailable; install ASTERFORGE CONNECT dependencies')));worker.once('exit',()=>void settle(null,new Fault(503,'QuickJS worker stopped')));
    });
    return await new Promise((resolve,reject)=>{
    const task=spawn('docker',spec.args,{stdio:['pipe','pipe','pipe'],windowsHide:true});
    let stdout='',stderr='',limited=false,settled=false;
    const cleanup=()=>{const child=spawn('docker',['--host',localDockerHost,'rm','-f',spec.name],{stdio:'ignore',windowsHide:true});child.on('error',()=>{});child.unref()};
    const stop=()=>{if(limited)return;limited=true;task.kill('SIGKILL');cleanup()};
    const timer=setTimeout(stop,15000);signal?.addEventListener('abort',stop,{once:true});
    const finished=()=>{clearTimeout(timer);signal?.removeEventListener('abort',stop)};
    const output=(which,chunk)=>{if(stdout.length+stderr.length+chunk.length>48000){stop();return}if(which==='stdout')stdout+=chunk;else stderr+=chunk};
    task.stdout.setEncoding('utf8');task.stderr.setEncoding('utf8');task.stdout.on('data',c=>output('stdout',c));task.stderr.on('data',c=>output('stderr',c));
    task.stdin.on('error',()=>{});
    task.once('error',()=>{if(settled)return;settled=true;finished();reject(new Fault(503,'Docker executable unavailable'))});
    task.once('close',code=>{if(settled)return;settled=true;finished();if(limited){cleanup();resolve({status:'limited',stdout,stderr,exitCode:null,durationMs:Date.now()-started})}else if(code===125){reject(new Fault(503,'Docker daemon or configured image unavailable'))}else resolve({status:code===0?'passed':'failed',stdout,stderr,exitCode:code,durationMs:Date.now()-started})});
    task.stdin.end(data.code);
  })}finally{busy=false}
}
