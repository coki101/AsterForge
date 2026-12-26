import {Component,lazy,Suspense,useCallback,useEffect,useRef,useState,type ReactNode} from 'react';
import {useGraphics} from './Graphics';
import {phaseLabels,type CorePhase} from './state';
const Scene=lazy(()=>import('./ReactorScene'));
class SceneBoundary extends Component<{children:ReactNode;fallback:ReactNode;onError:()=>void},{failed:boolean}>{
 state={failed:false};static getDerivedStateFromError(){return {failed:true}} componentDidCatch(){this.props.onError()}
 render(){return this.state.failed?this.props.fallback:this.props.children}
}
export default function Reactor({phase,compact=false}:{phase:CorePhase;compact?:boolean}){
 const {quality,motion,webgl}=useGraphics();
 const ref=useRef<HTMLDivElement>(null),[inView,setInView]=useState(true),[tab,setTab]=useState(!document.hidden),[failed,setFailed]=useState(false);
 const onLost=useCallback(()=>setFailed(true),[]);
 useEffect(()=>{const el=ref.current;if(!el||!('IntersectionObserver' in window))return;const o=new IntersectionObserver(entries=>setInView(entries[0].isIntersecting),{rootMargin:'40px'});o.observe(el);return()=>o.disconnect()},[]);
 useEffect(()=>{const change=()=>setTab(!document.hidden);document.addEventListener('visibilitychange',change);return()=>document.removeEventListener('visibilitychange',change)},[]);
 useEffect(()=>{if(!webgl)setFailed(false)},[webgl]);
 const fallback=<div className="reactor-fallback"><img src="/aster/reactor-fallback.svg" alt="" width="640" height="560"/><span className="fallback-label">{failed?'3D unavailable · static illustration':'Static illustration'}</span></div>;
 return <div ref={ref} className={'reactor-stage '+(compact?'compact':'')} data-core-phase={phase}><span className="reactor-corner top-left"/><span className="reactor-corner top-right"/><span className="reactor-corner bottom-left"/><span className="reactor-corner bottom-right"/><div className="reactor-topline"><span>ASTER CORE</span><span className={'status-pill phase-'+phase}><i/>{phaseLabels[phase]}</span></div><div className="reactor-geometry">{webgl&&!failed&&inView?<SceneBoundary fallback={fallback} onError={onLost}><Suspense fallback={fallback}><Scene phase={phase} quality={quality} motion={motion} visible={inView&&tab} onLost={onLost}/></Suspense></SceneBoundary>:fallback}</div><div className="reactor-bottomline"><span>{webgl&&!failed?'DRAG TO ROTATE':'STATIC VIEW'}</span><span>{quality.toUpperCase()} / LOCAL RENDER</span></div></div>
}
