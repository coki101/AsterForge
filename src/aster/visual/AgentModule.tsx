import {Component,lazy,Suspense,useState,type ReactNode} from 'react';
import {useGraphics} from './Graphics';
import AgentGlyph,{specialties} from './AgentGlyph';
import {qualitySettings} from './state';
const Scene=lazy(()=>import('./AgentModuleScene'));
export function moduleSlug(role:string){const name=role.toUpperCase();return specialties.includes(name)?name.toLowerCase().replace(/ /g,'-'):'custom'}
export function AgentModuleImage({role,size=42}:{role:string;size?:number}){
 const [failed,setFailed]=useState(false);
 if(failed)return <AgentGlyph role={role} size={Math.min(26,size)}/>;
 return <span aria-hidden="true" className="agent-module-image" style={{width:size,height:size}}><img src={'/aster/modules/'+moduleSlug(role)+'.webp'} width={size} height={size} alt="" loading="lazy" decoding="async" onError={()=>setFailed(true)}/></span>
}
class Boundary extends Component<{children:ReactNode;fallback:ReactNode},{failed:boolean}>{
 state={failed:false};static getDerivedStateFromError(){return {failed:true}}render(){return this.state.failed?this.props.fallback:this.props.children}
}
export function AgentModuleInspector({role}:{role:string}){
 const {webgl,quality}=useGraphics();const [open,setOpen]=useState(false),[lost,setLost]=useState(false);
 const preview=<div className="module-inspector-preview"><AgentModuleImage role={role} size={180}/></div>;
 return <div className="module-inspector">{open&&webgl&&!lost?<div className="module-inspector-scene"><Boundary key={role} fallback={preview}><Suspense fallback={preview}><Scene slug={moduleSlug(role)} dpr={qualitySettings[quality].dpr} onLost={()=>setLost(true)}/></Suspense></Boundary></div>:preview}<button type="button" className="af-secondary" disabled={!webgl} onClick={()=>{setOpen(v=>!v);setLost(false)}}>{!webgl?'3D unavailable · static render':open?'Close 3D preview':'Inspect 3D module'}</button>{open&&webgl&&!lost&&<p className="text-xs muted mt-2">Drag to inspect · visual identity only, not live activity.</p>}{lost&&<p className="text-xs muted">WebGL context lost. Static view shown.</p>}</div>
}
