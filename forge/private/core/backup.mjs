// SQLite's online backup API includes committed WAL data. The destination is
// an operator-specified private path; never expose this command over HTTP.
import {DatabaseSync,backup} from 'node:sqlite';
import {chmodSync,existsSync,openSync,closeSync,unlinkSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
export async function backupDatabase(source,destination){
 source=resolve(source);destination=resolve(destination);
 if(source===destination||!existsSync(source))throw Error('Choose an existing database and unused backup filename');
 const fd=openSync(destination,'wx',0o600);closeSync(fd);
 let db,check;
 try{
  db=new DatabaseSync(source,{readOnly:true});await backup(db,destination);db.close();db=null;
  check=new DatabaseSync(destination,{readOnly:true});const result=check.prepare('PRAGMA integrity_check').all();
  if(result.length!==1||result[0].integrity_check!=='ok')throw Error('Backup integrity check failed');
  check.close();check=null;if(process.platform!=='win32')chmodSync(destination,0o600);
 }catch(e){try{db?.close()}catch{}try{check?.close()}catch{}try{unlinkSync(destination)}catch{}throw e}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 process.umask(0o077);
 if(process.argv.length!==4){console.error('Usage: node forge/private/core/backup.mjs <core.sqlite> <new-backup.sqlite>');process.exitCode=2}
 else try{await backupDatabase(process.argv[2],process.argv[3]);console.log('Backup created and integrity verified. Keep it private.')}catch(e){console.error('Backup failed: '+e.message);process.exitCode=1}
}
