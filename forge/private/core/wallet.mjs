import {createPublicKey,verify} from 'node:crypto';
const alphabet='123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
// Solana keys are exactly 32 Ed25519 bytes, encoded in base58.
export function solanaKey(value){
  if(typeof value!=='string'||value.length<32||value.length>44||[...value].some(c=>!alphabet.includes(c)))throw Error('Invalid Solana address');
  let n=0n;for(const c of value)n=n*58n+BigInt(alphabet.indexOf(c));
  let hex=n.toString(16);if(hex.length%2)hex='0'+hex;
  const bytes=n===0n?Buffer.alloc(0):Buffer.from(hex,'hex');
  const leading=value.match(/^1*/)[0].length;
  const raw=Buffer.concat([Buffer.alloc(leading),bytes]);if(raw.length!==32)throw Error('Invalid Solana public key length');
  return raw;
}
export function signatureValid(address,message,signature){
  try{
    if(typeof signature!=='string'||!/^([A-Za-z0-9+/]{86}==)$/.test(signature))return false;
    const raw=Buffer.from(signature,'base64');if(raw.length!==64)return false;
    const publicKey=createPublicKey({key:Buffer.concat([Buffer.from('302a300506032b6570032100','hex'),solanaKey(address)]),format:'der',type:'spki'});
    return verify(null,Buffer.from(message,'utf8'),publicKey,raw);
  }catch{return false}
}
