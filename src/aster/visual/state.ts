import type { Engine, Run } from '../core';
export const profiles = ['Low','Balanced','High','Ultra'] as const;
export type Quality = typeof profiles[number];
export const qualitySettings = {
  Low: { dpr: 0.75, segments: 24, blades: 12, particles: 24, fps: 24 },
  Balanced: { dpr: 1, segments: 40, blades: 20, particles: 48, fps: 30 },
  High: { dpr: 1.5, segments: 64, blades: 28, particles: 96, fps: 60 },
  Ultra: { dpr: 2, segments: 80, blades: 36, particles: 160, fps: 60 },
} satisfies Record<Quality,{dpr:number;segments:number;blades:number;particles:number;fps:number}>;
export type CorePhase = 'unavailable'|'offline'|'idle'|'queued'|'planning'|'running'|'multi-agent'|'completed'|'error';
export type CoreActivity={seq:number;kind:string;message:string;at:number;agentId?:string;phase?:string;state?:string};
export function corePhase(engine:Engine|null,runs:Run[],events:Record<string,CoreActivity[]>={}):CorePhase{
  const running=runs.filter(r=>r.status==='running');
  if(running.length){
    const active=running.flatMap(r=>(events[r.id]??[]).filter(e=>e.kind==='agent'&&e.state==='started'&&!events[r.id]?.some(n=>n.seq>e.seq&&n.agentId===e.agentId&&n.phase===e.phase&&n.state==='completed')));
    if(active.some(e=>e.phase==='plan'))return 'planning';
    if(new Set(active.map(e=>e.agentId).filter(Boolean)).size>1)return 'multi-agent';
    return 'running';
  }
  if(runs.some(r=>r.status==='queued'))return 'queued';
  if(!engine?.online)return 'offline';
  const recent=[...runs].sort((a,b)=>b.updated-a.updated)[0];
  if(recent?.status==='failed')return 'error';
  if(recent?.status==='completed')return 'completed';
  return 'idle';
}
export const phaseLabels:Record<CorePhase,string>={unavailable:'Not connected',offline:'Offline',idle:'Idle',queued:'Queued',planning:'Planning',running:'Running','multi-agent':'Multi-agent',completed:'Last mission completed',error:'Last mission failed'};
export function recommendQuality(threads:number,memory:number|undefined,width:number):Quality{
  if(width<600||threads<=4||(memory!==undefined&&memory<=4))return 'Low';
  return threads>=8&&memory!==undefined&&memory>=8&&width>=1200?'High':'Balanced';
}
