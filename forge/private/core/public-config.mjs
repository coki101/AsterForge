import {collect} from '../evidence.mjs';
import {solanaKey} from './wallet.mjs';
// Only operator-supplied links. An on-chain mint check does not attest platform affiliation.
export function publicConfig(env=process.env,read=collect){
  const mint=env.ASTER_PUBLIC_MINT??'',buy=env.ASTER_BUY_URL??'',x=env.ASTER_X_URL??'';
  const social=/^https:\/\/x\.com\/[A-Za-z0-9_]{1,15}$/.test(x)?x:null;
  let cache=null;
  return async()=>{
    if(!mint)return {mint:null,buy:null,x:social,verifiedAt:null};
    try{solanaKey(mint)}catch{return {mint:null,buy:null,x:social,verifiedAt:null}}
    if(cache&&Date.now()-cache.verifiedAt<60000)return cache;
    try{
      const evidence=await read({role:'Solana Analyst',target:mint,access:[5]},AbortSignal.timeout(6000));
      if(!evidence.mint)return {mint:null,buy:null,x:social,verifiedAt:null};
      cache={mint,buy:buy==='https://pump.fun/coin/'+mint?buy:null,x:social,verifiedAt:Date.now()};
      return cache;
    }catch{return {mint:null,buy:null,x:social,verifiedAt:null}}
  }
}
