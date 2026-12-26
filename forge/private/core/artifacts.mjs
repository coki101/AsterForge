import {LIMITS} from './policy.mjs';
// Model output is untrusted. A fenced asterfile JSON object is a proposed
// artifact, NOT a command, filesystem destination or execution authorization.
const allowed=/\.(?:txt|md|json|csv|py|js|mjs|cjs|ts|tsx|jsx|html|css|sql|yaml|yml)$/i;
const reserved=/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i;
export function safeArtifactPath(path){
  return typeof path==='string'&&path.length<=180&&allowed.test(path)&&
    path.split('/').length<=8&&path.split('/').every(part=>
      /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(part)&&!part.endsWith('.')&&!reserved.test(part));
}
export const artifactSchema={type:'object',properties:{path:{type:'string'},content:{type:'string'}},required:['path','content'],additionalProperties:false};
export function structuredArtifact(answer){try{const data=JSON.parse(answer);if(data&&Object.keys(data).length===2&&safeArtifactPath(data.path)&&typeof data.content==='string'&&data.content.trim()&&!data.content.includes('\0')&&Buffer.byteLength(data.content)<=LIMITS.maxArtifactBytes)return [{path:data.path,content:data.content}]}catch{}return []}
export function extractArtifacts(answer){
  if(typeof answer!=='string')return [];
  const files=[],seen=new Set();
  for(const match of answer.matchAll(/^\x60\x60\x60asterfile[ \t]*\r?\n([\s\S]*?)\r?\n\x60\x60\x60[ \t]*(?=\r?\n|$)/gm)){
    if(files.length>=LIMITS.maxArtifactsPerMission)break;
    try{
      const data=JSON.parse(match[1]);
      if(!data||Object.keys(data).length!==2||!safeArtifactPath(data.path)||typeof data.content!=='string'||!data.content.trim()||data.content.includes('\0')||Buffer.byteLength(data.content)>LIMITS.maxArtifactBytes||seen.has(data.path.toLowerCase()))continue;
      files.push({path:data.path,content:data.content});seen.add(data.path.toLowerCase());
    }catch{/* malformed text remains visible as mission output */}
  }
  return files;
}
