import {createContext,useContext,useEffect,useState,type ReactNode} from 'react';
import {MotionConfig} from 'framer-motion';
import {profiles,recommendQuality,type Quality} from './state';
type Graphics={quality:Quality;setQuality:(q:Quality)=>void;recommended:Quality;motion:boolean;systemReduced:boolean;setMotion:(v:boolean)=>void;webgl:boolean;setWebgl:(v:boolean)=>void};
const Context=createContext<Graphics|null>(null);
function read(key:string){try{return localStorage.getItem(key)}catch{return null}}
function write(key:string,value:string){try{localStorage.setItem(key,value)}catch{/* session state is still usable */}}
function detect(){if(/jsdom/i.test(navigator.userAgent))return {available:false,software:false};try{const canvas=document.createElement('canvas');const gl=canvas.getContext('webgl2')??canvas.getContext('webgl');if(!gl)return {available:false,software:false};const ext=gl.getExtension('WEBGL_debug_renderer_info');const renderer=String(ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER));const software=/swiftshader|llvmpipe|software renderer|softpipe/i.test(renderer);gl.getExtension('WEBGL_lose_context')?.loseContext();return {available:true,software}}catch{return {available:false,software:false}}}
export function GraphicsProvider({children}:{children:ReactNode}){
 const [capability]=useState(detect);
 const [recommended]=useState(()=>!capability.available||capability.software?'Low':recommendQuality(navigator.hardwareConcurrency||4,(navigator as Navigator&{deviceMemory?:number}).deviceMemory,window.innerWidth));
 const [quality,setQ]=useState<Quality>(()=>{const value=read('aster-quality') as Quality;return profiles.includes(value)?value:recommended});
 const [preferred,setPreferred]=useState(()=>read('aster-motion')!=='off');
 const [reduced,setReduced]=useState(()=>window.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false);
 const [webgl,setWebgl]=useState(()=>read('aster-webgl')!=='off'&&capability.available);
 useEffect(()=>{const query=window.matchMedia?.('(prefers-reduced-motion: reduce)');const update=()=>setReduced(query?.matches??false);query?.addEventListener('change',update);return()=>query?.removeEventListener('change',update)},[]);
 const motion=preferred&&!reduced;
 useEffect(()=>{document.documentElement.dataset.motion=motion?'on':'off';document.documentElement.dataset.quality=quality},[motion,quality]);
 return <Context.Provider value={{quality,recommended,motion,systemReduced:reduced,webgl,setWebgl:v=>{setWebgl(v&&detect().available);write('aster-webgl',v?'on':'off')},setQuality:q=>{setQ(q);write('aster-quality',q)},setMotion:v=>{setPreferred(v);write('aster-motion',v?'on':'off')}}}><MotionConfig reducedMotion={motion?'never':'always'}>{children}</MotionConfig></Context.Provider>
}
export function useGraphics(){const value=useContext(Context);return value??{quality:'Low',recommended:'Low',motion:false,systemReduced:false,webgl:false,setQuality:()=>{},setMotion:()=>{},setWebgl:()=>{}}}
export function GraphicsControls(){
 const g=useGraphics();
 return <div className="graphics-controls"><div><h3>Scene quality</h3><p className="muted text-sm">Recommended: {g.recommended} · hardware and renderer heuristic, not a GPU benchmark.</p></div><div className="quality-options" role="group" aria-label="Graphics quality">{profiles.map(q=><button type="button" className="quality-option" key={q} aria-pressed={g.quality===q} onClick={()=>g.setQuality(q)}>{q}</button>)}</div><label className="toggle-row"><span>3D rendering (WebGL)</span><input type="checkbox" checked={g.webgl} onChange={e=>g.setWebgl(e.target.checked)}/></label><label className="toggle-row"><span>Cinematic motion (respects system preference)</span><input type="checkbox" checked={g.motion} disabled={g.systemReduced} onChange={e=>g.setMotion(e.target.checked)}/></label></div>
}
