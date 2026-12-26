import {useEffect,useState} from 'react';
import {api,secondaryClass} from './core';
type Config={mint:string|null;buy:string|null;x:string|null;verifiedAt:number|null};
export default function PublicLinks(){
  const [config,setConfig]=useState<Config|null>(null),[copied,setCopied]=useState(false),[error,setError]=useState('');
  useEffect(()=>{let mounted=true;const load=()=>api<Config>('/public-config').then(c=>{if(mounted)setConfig(c)}).catch(()=>{if(mounted)setConfig(null)});void load();const timer=setInterval(load,60000);return()=>{mounted=false;clearInterval(timer)}},[]);
  const mint=config?.mint;
  if(!mint&&!config?.x)return null;
  return <div className="mt-5 space-y-3">{mint&&<><label className="block text-xs text-white/50">Solana Mainnet CA</label><p className="font-mono text-xs break-all">{mint}</p><div className="flex flex-wrap gap-2"><button className={secondaryClass} onClick={async()=>{try{await navigator.clipboard.writeText(mint);setCopied(true);setError('')}catch{setError('Copy unavailable; select the address manually.')}}}>{copied?'Copied':'Copy CA'}</button>{config?.buy&&<a href={config.buy} target="_blank" rel="noopener noreferrer" className={secondaryClass}>BUY-IN</a>}</div>{error&&<p role="alert" className="text-xs text-rose-300">{error}</p>}</>}{config?.x&&<a className="text-sm text-indigo-300" href={config.x} target="_blank" rel="noopener noreferrer">X / Twitter</a>}</div>;
}
