import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {createCore} from './core.mjs';
import {solanaKey} from './wallet.mjs';
const alphabet='123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
function encode(raw){let n=BigInt('0x'+raw.toString('hex')),value='';while(n){value=alphabet[Number(n%58n)]+value;n/=58n}let i=0;while(raw[i]===0)i++;return '1'.repeat(i)+value}
test('wallet link and authentication verify genuine Ed25519 signatures, prevent replay and bind ownership',async()=>{
  const core=createCore(':memory:');
  try{
    const {user}=core.account('alice','long-password-123',true),b=core.account('bravo','long-password-456',true).user;
    const {privateKey,publicKey}=generateKeyPairSync('ed25519'),raw=publicKey.export({format:'der',type:'spki'}).subarray(-32),address=encode(raw);
    assert.deepEqual(solanaKey(address),raw);
    const host='127.0.0.1:4190',link=core.walletChallenge(address,'link',host,user.id);
    const signed={id:link.id,signature:sign(null,Buffer.from(link.message),privateKey).toString('base64')};
    assert.throws(()=>core.walletVerify(signed,'link',host,b.id),/challenge/);
    assert.equal(core.walletVerify(signed,'link',host,user.id).address,address);
    assert.throws(()=>core.walletVerify(signed,'link',host,user.id),/challenge/);
    const login=core.walletChallenge(address,'login',host);
    const proof={id:login.id,signature:sign(null,Buffer.from(login.message),privateKey).toString('base64')};
    assert.throws(()=>core.walletVerify(proof,'login','localhost:4190'),/challenge/);
    const session=core.walletVerify(proof,'login',host);assert.equal(core.auth(session.token).id,user.id);
    assert.throws(()=>core.walletVerify(proof,'login',host),/challenge/);
    core.unlinkWallet(user.id);assert.equal(core.walletAddress(user.id),null);
  }finally{await core.close()}
});
