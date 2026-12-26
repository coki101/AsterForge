#!/usr/bin/env node
// Cross-platform launcher. Never installs paid software or exposes the engine.
import {spawn,spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {ollama,supportedModels,hardware} from '../private/core/ollama.mjs';
import {existsSync} from 'node:fs';
const root=fileURLToPath(new URL('../../',import.meta.url));
const npm=process.platform==='win32'?'npm.cmd':'npm';
const action=process.argv[2]??'start';
const local=ollama();
const cleanEnv={...process.env,OLLAMA_HOST:'127.0.0.1:11434',OLLAMA_ORIGINS:'http://127.0.0.1:4190',OLLAMA_NOHISTORY:'1',OLLAMA_NO_CLOUD:'1',OLLAMA_NUM_PARALLEL:'1',OLLAMA_MAX_LOADED_MODELS:'1',OLLAMA_MAX_QUEUE:'8',...(process.env.ASTER_ENGINE==='openhands'?{OLLAMA_CONTEXT_LENGTH:'16384'}:{})};
const execute=(command,args)=>new Promise((resolve,reject)=>{const p=spawn(command,args,{cwd:root,env:cleanEnv,stdio:'inherit',shell:process.platform==='win32'&&command===npm});p.once('error',reject);p.once('exit',code=>code===0?resolve():reject(Error(command+' exited '+code)))});
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function start(){
  if(!existsSync(new URL('../../dist/index.html',import.meta.url)))throw Error('Application not built. Run connect.mjs install.');
  let modelProcess,core;
  const stop=()=>{core?.kill();modelProcess?.kill()};
  process.once('SIGINT',stop);process.once('SIGTERM',stop);
  try{
    if(!(await local.status()).online){
      modelProcess=spawn('ollama',['serve'],{cwd:root,env:cleanEnv,stdio:'inherit'});
      let failed=false;modelProcess.once('error',()=>{failed=true});
      for(let i=0;i<30;i++){if(failed)break;if((await local.status()).online)break;await delay(400)}
      if(!(await local.status()).online)console.warn('Ollama not running. The app will show an offline engine. Install Ollama or start its local service.');
    }
    core=spawn(process.execPath,['forge/private/core/server.mjs'],{cwd:root,stdio:'inherit',env:process.env});
    console.log('Open '+(process.env.ASTER_MODE==='self-hosted'?process.env.ASTER_PUBLIC_ORIGIN:'http://127.0.0.1:4190')+' in your browser. Ctrl+C stops services launched here.');
    await new Promise((resolve,reject)=>{core.once('error',reject);core.once('exit',code=>code===0||code===null?resolve():reject(Error('Core exited '+code)))});
  }finally{stop()}
}
try{
  if(action==='status'){console.log(JSON.stringify(await local.status(),null,2));}
  else if(action==='install'){await execute(npm,['ci','--ignore-scripts','--no-audit','--no-fund']);await execute(npm,['ci','--prefix','forge/isolate','--ignore-scripts','--no-audit','--no-fund']);await execute(npm,['run','build']);console.log('Dependencies installed. Next: node forge/companion/connect.mjs start');}
  else if(action==='pull'){
    const model=process.argv[3]??hardware().suggested;
    if(!supportedModels.includes(model))throw Error('Choose a supported model: '+supportedModels.join(', '));
    if(process.argv[4]!=='--confirm')throw Error('Model downloads may consume several GB. Repeat with --confirm to authorize.');
    if(!(await local.status()).online)throw Error('Start Ollama first.');
    await execute('ollama',['pull',model]);
  }else if(action==='start')await start();
  else if(action==='check'){const result=spawnSync('ollama',['--version'],{env:cleanEnv,encoding:'utf8'});console.log(JSON.stringify({node:process.version,ollama:result.status===0?result.stdout.trim():'Not installed or unavailable',...hardware()},null,2));}
  else throw Error('Commands: check, install, status, pull <model> --confirm, start');
}catch(error){console.error(error.message);process.exitCode=1}
