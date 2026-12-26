import { availableParallelism, totalmem, freemem, arch, platform } from 'node:os';
import {spawnSync} from 'node:child_process';
const endpoint = 'http://127.0.0.1:11434';
const MAX_TEXT = 48_000;
export const supportedModels = ['qwen2.5:0.5b','qwen2.5:1.5b','qwen2.5:3b','qwen2.5-coder:3b','qwen2.5-coder:7b'];
let gpuCache={at:0,devices:[]};
function gpuDevices(){
  if(Date.now()-gpuCache.at<60000)return gpuCache.devices;
  const devices=[];
  const result=spawnSync('nvidia-smi',['--query-gpu=name,memory.total','--format=csv,noheader,nounits'],{timeout:1000,encoding:'utf8',maxBuffer:65536,windowsHide:true});
  if(result.status===0)for(const row of result.stdout.trim().split('\n')){const [name,mem]=row.split(',').map(s=>s.trim());if(name&&Number.isFinite(Number(mem))&&Number(mem)>0)devices.push({name,vramBytes:Number(mem)*1024**2})}
  if(!devices.length&&platform()==='darwin'){
    const report=spawnSync('system_profiler',['SPDisplaysDataType','-json'],{encoding:'utf8',timeout:2000,maxBuffer:65536});
    if(report.status===0)try{for(const display of JSON.parse(report.stdout).SPDisplaysDataType??[]){const name=display.sppci_model??display._name;if(name){const raw=String(display.spdisplays_vram??display._spdisplays_vram??'');const match=raw.match(/([0-9.]+)\s*(GB|MB)/i);devices.push({name,vramBytes:match?Number(match[1])*1024**(match[2].toUpperCase()==='GB'?3:2):null})}}}catch{}
  }
  gpuCache={at:Date.now(),devices};return devices;
}
export const hardware = () => ({platform:platform(),architecture:arch(),cpu:availableParallelism(),ramBytes:totalmem(),freeBytes:freemem(),gpus:gpuDevices(),suggested:totalmem()>=16*1024**3?'qwen2.5-coder:7b':totalmem()>=8*1024**3?'qwen2.5:3b':'qwen2.5:0.5b'});

export function ollama(base = endpoint, transport = fetch) {
  async function request(path, options = {}) {
    const response = await transport(base + path, { redirect: 'error', ...options });
    if (!response.ok) throw Error('Ollama returned HTTP ' + response.status);
    return response;
  }
  async function *lines(response) {
    const reader = response.body.getReader(), decoder = new TextDecoder();
    let buffer = '';
    try {
      while (true) {
        const {value, done} = await reader.read();
        buffer += decoder.decode(value, {stream: !done});
        if (buffer.length > 1_000_000) throw Error('Model response exceeds limit');
        const parts = buffer.split('\n'); buffer = parts.pop() ?? '';
        if (done && buffer.trim()) parts.push(buffer);
        for (const part of parts) if (part.trim()) {
          const message = JSON.parse(part);
          if (message.error) throw Error('Ollama reported a generation error');
          yield message;
        }
        if (done) break;
      }
    } finally { await reader.cancel().catch(() => {}); reader.releaseLock(); }
  }
  return {
    supportsStructuredArtifacts:true,
    async status() {
      const result = hardware();
      try {
        const data = await (await request('/api/tags', {signal: AbortSignal.timeout(2500)})).json();
        const ps = await request('/api/ps', {signal: AbortSignal.timeout(2500)}).then(r=>r.json()).catch(() => ({models:[]}));
        return {...result, online:true, models:(data.models ?? []).filter(m=>typeof m.name==='string'&&Number(m.size)>0&&!m.remote_host&&!m.remote_model&&!/(:|-)cloud(?:$|:)/i.test(m.name)).map(m=>m.name), loaded:(ps.models ?? []).map(m=>({name:m.name, bytes:m.size, vramBytes:m.size_vram}))};
      } catch { return {...result, online:false, models:[], loaded:[]}; }
    },
    async generate(model, messages, signal, onToken, format) {
      const response = await request('/api/chat', {method:'POST', headers:{'Content-Type':'application/json'}, signal, body: JSON.stringify({model, messages, stream:true, ...(format?{format}:{}), options:{num_ctx:4096,num_predict:1024,temperature:0.2}, keep_alive:'2m'})});
      let output = '', finished = false;
      for await (const part of lines(response)) {
        signal.throwIfAborted();
        const token = part.message?.content;
        if (typeof token === 'string') {
          output += token;
          if (output.length > MAX_TEXT) throw Error('Output exceeds limit');
          onToken(token);
        }
        if (part.done === true) finished = true;
      }
      if (!finished || !output.trim()) throw Error('Model stream ended without a complete response');
      return output;
    },
  };
}
