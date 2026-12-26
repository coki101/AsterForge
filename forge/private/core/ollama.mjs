import { availableParallelism, totalmem, freemem, arch, platform } from 'node:os';
const endpoint = 'http://127.0.0.1:11434';
const MAX_TEXT = 48_000;
export const supportedModels = ['qwen2.5:0.5b','qwen2.5:1.5b','qwen2.5:3b','qwen2.5-coder:3b','qwen2.5-coder:7b'];
export const hardware = () => ({ platform: platform(), architecture: arch(), cpu: availableParallelism(), ramBytes: totalmem(), freeBytes: freemem(), suggested: totalmem() >= 16*1024**3 ? 'qwen2.5-coder:7b' : totalmem() >= 8*1024**3 ? 'qwen2.5:3b' : 'qwen2.5:0.5b' });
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
    async status() {
      const result = hardware();
      try {
        const data = await (await request('/api/tags', {signal: AbortSignal.timeout(2500)})).json();
        const ps = await request('/api/ps', {signal: AbortSignal.timeout(2500)}).then(r=>r.json()).catch(() => ({models:[]}));
        return {...result, online:true, models:(data.models ?? []).map(m=>m.name), loaded:(ps.models ?? []).map(m=>({name:m.name, bytes:m.size, vramBytes:m.size_vram}))};
      } catch { return {...result, online:false, models:[], loaded:[]}; }
    },
    async generate(model, messages, signal, onToken) {
      const response = await request('/api/chat', {method:'POST', headers:{'Content-Type':'application/json'}, signal, body: JSON.stringify({model, messages, stream:true, options:{num_ctx:4096,num_predict:1024,temperature:0.2}, keep_alive:'2m'})});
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
