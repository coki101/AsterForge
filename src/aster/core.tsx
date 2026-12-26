import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
export type Profile = {id:string;name:string;role:string;model:string;instructions:string;memory:string;created:number};
export type Run = {id:string;goal:string;agents:Profile[];status:'queued'|'running'|'completed'|'failed'|'cancelled';output:string;error:string;created:number;updated:number;parent:string|null;flow:string|null};
export type Flow = {id:string;name:string;goal:string;agents:string[];interval:number;due:number;paused:boolean};
export type Engine = {online:boolean;provider?:string;agentServerConfigured?:boolean;agentServerReady?:boolean;models:string[];loaded:{name:string;bytes:number;vramBytes:number}[];cpu:number;ramBytes:number;freeBytes:number;architecture:string;platform:string;gpus?:{name:string;vramBytes:number|null}[];suggested:string};
export type SandboxResult={status:string;stdout:string;stderr:string;exitCode:number|null;durationMs:number};
export type Data = {agents:Profile[];runs:Run[];flows:Flow[];sandbox?:{id:string;language:string;result:SandboxResult;created:number}[]};
export type User = {id:string;name:string};
export async function api<T>(path:string, data?:unknown):Promise<T>{
  const response=await fetch('/core'+path,{method:data===undefined?'GET':'POST',headers:data===undefined?{}:{'Content-Type':'application/json'},body:data===undefined?undefined:JSON.stringify(data),credentials:'same-origin',cache:'no-store'});
  if(!response.headers.get('content-type')?.includes('application/json'))throw Error('ASTER CORE is not available. Start ASTERFORGE CONNECT.');
  const result=await response.json();if(!response.ok)throw Error(result.error||'Request failed');return result;
}
const empty:Data={agents:[],runs:[],flows:[]};
type State={user:User|null;data:Data;engine:Engine|null;error:string;refresh:()=>Promise<void>;setUser:(u:User|null)=>void};
const Context=createContext<State|null>(null);
export function useCore(){const c=useContext(Context);if(!c)throw Error('Core provider missing');return c}
export function CoreProvider({children}:{children:ReactNode}){
  const [user,setUserState]=useState<User|null>(null),[data,setData]=useState<Data>(empty),[engine,setEngine]=useState<Engine|null>(null),[error,setError]=useState('');
  const epoch=useRef(0);
  const setUser=useCallback((u:User|null)=>{epoch.current++;setData(empty);setEngine(null);setUserState(u)},[]);
  useEffect(()=>{let active=true;api<User>('/me').then(u=>{if(active)setUser(u)}).catch(e=>{if(active&&e.message!=='Sign in required'&&e.message!=='Session expired')setError(e.message)});return()=>{active=false}},[]);
  const refresh=useCallback(async()=>{if(!user)return;const version=epoch.current;try{const next=await api<Data>('/dashboard');if(version!==epoch.current)return;setData(next);setError('')}catch(e){if(version!==epoch.current)return;setError((e as Error).message);setData(empty);if((e as Error).message==='Session expired'||(e as Error).message==='Sign in required')setUser(null)}},[user,setUser]);
  useEffect(()=>{if(!user){setData(empty);setEngine(null);return}let active=true;const status=()=>api<Engine>('/status').then(value=>{if(active)setEngine(value)}).catch(()=>{if(active)setEngine(null)});void refresh();void status();const a=setInterval(refresh,2000),b=setInterval(status,10000);return()=>{active=false;clearInterval(a);clearInterval(b)}},[user,refresh]);
  return <Context.Provider value={{user,data,engine,error,refresh,setUser}}>{children}</Context.Provider>;
}
export const busy=(r:Run)=>r.status==='queued'||r.status==='running';
export const inputClass='w-full rounded-xl bg-white/[0.04] border border-white/10 px-4 py-3 text-sm text-white focus:outline-none focus:border-indigo-400';
export const buttonClass='px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-sm font-medium';
export const secondaryClass='px-4 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 hover:bg-white/10 disabled:opacity-40 text-white/80 text-sm';
