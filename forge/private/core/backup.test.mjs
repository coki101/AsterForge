import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createCore} from './core.mjs';
import {backupDatabase} from './backup.mjs';
test('consistent private backup includes committed WAL and restores sessions without overwriting existing files',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'aster-backup-')),source=join(dir,'core.db'),dest=join(dir,'restore.db');
 const core=createCore(source);let restored;
 try{
  const a=core.account('alice','long-password-abc',true);
  await backupDatabase(source,dest);
  if(process.platform!=='win32')assert.equal(statSync(dest).mode&0o777,0o600);
  await assert.rejects(backupDatabase(source,dest),/EEXIST/);
  restored=createCore(dest);assert.equal(restored.auth(a.token).id,a.user.id);assert.equal(restored.agents(a.user.id).length,10);
 }finally{await restored?.close();await core.close();rmSync(dir,{recursive:true,force:true})}
});
