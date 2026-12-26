import {render,waitFor} from '@testing-library/react';
import {vi} from 'vitest';
import {CoreProvider} from '../aster/core';
import type {ReactNode} from 'react';
export const profile={id:'a',name:'QA Analyst',role:'TEST ENGINEER',model:'qwen2.5:3b',instructions:'Review',memory:'',created:1};
export const initial={agents:[profile],runs:[],flows:[]};
export function transport({signed=true,handle,records=initial}: {signed?:boolean;handle?:(path:string,data:unknown)=>Response|undefined;records?:unknown}={}){
  const fetcher=vi.fn(async (url:string,opts?:RequestInit)=>{
    const data=opts?.body?JSON.parse(String(opts.body)):undefined;
    const custom=handle?.(url,data);if(custom)return custom;
    if(url==='/core/health')return Response.json({ready:true,mode:'local',registration:true,sandbox:true});
    if(url==='/core/me')return signed?Response.json({id:'owner',name:'alice'}):Response.json({error:'Sign in required'},{status:401});
    if(url==='/core/dashboard')return Response.json(records);
    if(url==='/core/status')return Response.json({online:false,models:[],loaded:[],cpu:4,ramBytes:8000,freeBytes:4000,platform:'linux',architecture:'x64',suggested:'qwen2.5:3b'});
    return Response.json({error:'Unhandled test endpoint'},{status:404});
  });
  vi.stubGlobal('fetch',fetcher);return fetcher;
}
export async function renderCore(node:ReactNode){const view=render(<CoreProvider>{node}</CoreProvider>);await waitFor(()=>{if(!vi.mocked(fetch).mock.calls.some(([url])=>url==='/core/dashboard'))throw Error('Waiting for dashboard')});return view}
