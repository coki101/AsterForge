import {api,type User} from './core';
export type Key={toString():string};
export type Wallet={isPhantom?:boolean;connect:()=>Promise<{publicKey:Key}>;disconnect:()=>Promise<void>;signMessage:(message:Uint8Array,display?:'utf8')=>Promise<{signature:Uint8Array;publicKey:Key}>;on:(event:string,callback:(key?:Key)=>void)=>void;off:(event:string,callback:(key?:Key)=>void)=>void};
export const phantom=()=> (window as unknown as {phantom?:{solana?:Wallet}}).phantom?.solana;
export async function signedWallet<T>(purpose:'login'|'link',provider:Wallet,address:string):Promise<T>{
  const challenge=await api<{id:string;message:string}>(purpose==='login'?'/wallet/challenge':'/wallet/link-challenge',{address});
  const proof=await provider.signMessage(new TextEncoder().encode(challenge.message),'utf8');
  if(proof.publicKey.toString()!==address)throw Error('Wallet changed; retry with the intended address');
  const signature=btoa(String.fromCharCode(...proof.signature));
  return api<T>(purpose==='login'?'/wallet/login':'/wallet/link',{id:challenge.id,signature});
}
export async function loginWallet():Promise<User>{
  const provider=phantom();if(!provider?.isPhantom)throw Error('Phantom extension not detected.');
  const {publicKey}=await provider.connect();
  return signedWallet<User>('login',provider,publicKey.toString());
}
