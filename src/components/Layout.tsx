import {useLayoutEffect,useRef,type ReactNode} from 'react';
import Sidebar from './Sidebar';
import {useCore} from '../aster/core';
export default function Layout({children,currentPage,onNavigate}:{children:ReactNode;currentPage:string;onNavigate:(page:string)=>void}){
 const {user}=useCore();const main=useRef<HTMLElement>(null);useLayoutEffect(()=>{main.current?.scrollTo?.({top:0,left:0})},[currentPage]);
 return <div className={'af-shell '+(currentPage==='home'?'home-shell':'')}><Sidebar currentPage={currentPage} onNavigate={onNavigate}/><main ref={main} id="workspace-main" className="af-main" tabIndex={-1}>{children}</main>{user&&<a href="#workspace-main" className="skip-link">Skip to content</a>}</div>
}
