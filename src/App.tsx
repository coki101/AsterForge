import {useState} from 'react';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Conversations from './pages/Conversations';
import Automations from './pages/Automations';
import Backends from './pages/Backends';
import Settings from './pages/Settings';
import Agents from './pages/Agents';
import Library from './pages/Library';
import Home from './aster/Home';
import {CoreProvider,useCore} from './aster/core';
function Workspace(){
  const [currentPage,setCurrentPage]=useState('dashboard');
  const {user}=useCore();
  const page=user?currentPage:'home';
  const content=()=>{switch(page){
    case 'dashboard':return <Dashboard/>;
    case 'conversations':return <Conversations/>;
    case 'automations':return <Automations/>;
    case 'backends':return <Backends/>;
    case 'settings':return <Settings/>;
    case 'agents':return <Agents/>;
    case 'library':return <Library/>;
    default:return <Home navigate={setCurrentPage}/>;
  }};
  return <Layout currentPage={page} onNavigate={setCurrentPage}>{content()}</Layout>;
}
export default function App(){return <CoreProvider><Workspace/></CoreProvider>}
