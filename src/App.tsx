import {useState,lazy,Suspense} from 'react';
import Layout from './components/Layout';
const Dashboard=lazy(()=>import('./pages/Dashboard'));
const Conversations=lazy(()=>import('./pages/Conversations'));
const Automations=lazy(()=>import('./pages/Automations'));
const Backends=lazy(()=>import('./pages/Backends'));
const Settings=lazy(()=>import('./pages/Settings'));
const Agents=lazy(()=>import('./pages/Agents'));
const Library=lazy(()=>import('./pages/Library'));
import Home from './aster/Home';
import {GraphicsProvider} from './aster/visual/Graphics';
import {CoreProvider,useCore} from './aster/core';
function Workspace(){
  const [currentPage,setCurrentPage]=useState('dashboard');
  const {user}=useCore();
  const page=user?currentPage:'home';
  const content=()=>{switch(page){
    case 'dashboard':return <Dashboard navigate={setCurrentPage}/>;
    case 'conversations':return <Conversations/>;
    case 'automations':return <Automations/>;
    case 'backends':return <Backends/>;
    case 'settings':return <Settings/>;
    case 'agents':return <Agents/>;
    case 'library':return <Library/>;
    default:return <Home navigate={setCurrentPage}/>;
  }};
  return <Layout currentPage={page} onNavigate={setCurrentPage}><Suspense fallback={<div className="af-page" role="status">Loading workspace…</div>}>{content()}</Suspense></Layout>;
}
export default function App(){return <GraphicsProvider><CoreProvider><Workspace/></CoreProvider></GraphicsProvider>}
