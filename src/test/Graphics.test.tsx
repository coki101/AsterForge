import {describe,it,expect} from 'vitest';
import {corePhase,recommendQuality,qualitySettings,type CoreActivity} from '../aster/visual/state';
import type {Engine,Run} from '../aster/core';
import {profile} from './harness';
const engine:Engine={online:true,models:[],loaded:[],cpu:8,ramBytes:100,freeBytes:40,architecture:'x64',platform:'linux',suggested:'qwen'};
const run=(status:Run['status']):Run=>({id:'r',goal:'test',agents:[profile],status,output:'',error:'',created:1,updated:2,parent:null,flow:null});
const event=(seq:number,agentId:string,phase:string,state:string):CoreActivity=>({seq,kind:'agent',message:'test',at:seq,agentId,phase,state});
describe('graphics state uses backend evidence',()=>{
it('never depicts offline, idle or assigned work as running',()=>{expect(corePhase(null,[])).toBe('offline');expect(corePhase(engine,[])).toBe('idle');expect(corePhase(engine,[run('queued')])).toBe('queued');expect(corePhase(engine,[run('failed')])).toBe('error');expect(corePhase(engine,[run('completed')])).toBe('completed')});
it('derives planning and multi-agent activity only from real structured events',()=>{const r=run('running');expect(corePhase(engine,[r])).toBe('running');expect(corePhase(engine,[r],{r:[event(1,'a','plan','started')]})).toBe('planning');expect(corePhase(engine,[r],{r:[event(1,'a','plan','started'),event(2,'a','plan','completed'),event(3,'a','generate','started'),event(4,'b','generate','started')]})).toBe('multi-agent');expect(corePhase(engine,[r],{r:[event(1,'a','generate','started'),event(2,'a','generate','completed'),event(3,'b','generate','started')]})).toBe('running')});
it('limits mobile and weaker hardware and orders budgets',()=>{expect(recommendQuality(16,16,390)).toBe('Low');expect(recommendQuality(4,4,1440)).toBe('Low');expect(recommendQuality(8,8,1440)).toBe('High');expect(qualitySettings.Low.dpr).toBeLessThan(qualitySettings.Ultra.dpr);expect(qualitySettings.Low.fps).toBeLessThan(qualitySettings.Ultra.fps)});
});
