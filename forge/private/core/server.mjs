import http from 'node:http';
import { mkdirSync, statSync, createReadStream, chmodSync, writeFileSync, unlinkSync } from 'node:fs';
import { join, resolve, extname, sep } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { createCore, Fault } from './core.mjs';
import {executeSandbox} from './sandbox.mjs';
import {publicConfig} from './public-config.mjs';
import {engineFor} from './openhands.mjs';
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon','.glb':'model/gltf-binary','.webp':'image/webp'};
const cookie = (token, age) => 'aster_session='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+age;
const session = req => (req.headers.cookie??'').match(/(?:^|; )aster_session=([a-f0-9]{64})(?:;|$)/)?.[1];
export function createServer(core,{port=4190,dist=resolve('dist')}={}){
  const limit=new Map(), getPublicConfig=publicConfig();
  const server=http.createServer(async(req,res)=>{
    const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; font-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'"};
    const reply=(status,data,extra={})=>{res.writeHead(status,{...headers,'Content-Type':'application/json; charset=utf-8',...extra});res.end(JSON.stringify(data))};
    const body=async()=>{if(req.headers['content-type']!=='application/json')throw new Fault(415,'JSON required');let data='';for await(const chunk of req){data+=chunk;if(Buffer.byteLength(data)>64000)throw new Fault(413,'Request too large')}try{const result=JSON.parse(data);if(!result||Array.isArray(result)||typeof result!=='object')throw Error();return result}catch{throw new Fault(400,'Invalid JSON')}};
    try{
      const p=server.address()?.port??port, host=req.headers.host;
      if(!['127.0.0.1:'+p,'localhost:'+p].includes(host))throw new Fault(403,'Host denied');
      const origin=req.headers.origin;
      if(origin&&origin!=='http://'+host)throw new Fault(403,'Origin denied');
      if(req.method!=='GET'&&origin!=='http://'+host)throw new Fault(403,'Same-origin request required');
      const url=new URL(req.url,'http://'+host), path=url.pathname;
      if(!path.startsWith('/core/')){
        if(req.method!=='GET')throw new Fault(405,'Method denied');
        const target=resolve(dist,'.'+(path==='/'?'/index.html':decodeURIComponent(path)));
        if(!target.startsWith(dist+sep)||!types[extname(target)])throw new Fault(404,'Not found');
        let info;try{info=statSync(target)}catch{throw new Fault(404,'Build the application first (npm run build)')}
        if(!info.isFile())throw new Fault(404,'Not found');
        res.writeHead(200,{...headers,'Content-Type':types[extname(target)],'Content-Length':info.size});createReadStream(target).pipe(res);return;
      }
      if(req.method==='GET'&&path==='/core/public-config')return reply(200,await getPublicConfig());
      if(req.method==='GET'&&path==='/core/health')return reply(200,{ready:true});
      if(req.method==='POST'&&['/core/register','/core/login','/core/wallet/challenge','/core/wallet/login'].includes(path)){
        const key=req.socket.remoteAddress, stamp=Date.now();const previous=limit.get(key)??[];const recent=previous.filter(t=>stamp-t<60000);if(recent.length>=10)throw new Fault(429,'Too many attempts');limit.set(key,[...recent,stamp]);
        const data=await body();
        if(path==='/core/wallet/challenge')return reply(200,core.walletChallenge(data.address,'login',host));
        const {token,user}=path==='/core/wallet/login'?core.walletVerify(data,'login',host):core.account(data.name,data.password,path.endsWith('/register'));
        return reply(200,user,{'Set-Cookie':cookie(token,604800)});
      }
      const token=session(req), user=core.auth(token), owner=user.id;
      if(req.method==='GET'){
        if(path==='/core/me')return reply(200,user);
        if(path==='/core/wallet')return reply(200,{address:core.walletAddress(owner)});
        if(path==='/core/audit')return reply(200,core.audit(owner));
        if(path==='/core/dashboard')return reply(200,{agents:core.agents(owner),runs:core.summaries(owner),flows:core.flows(owner),sandbox:core.sandboxRecords(owner),events:core.visualEvents(owner)});
        if(path==='/core/status')return reply(200,await core.status());
        if(path==='/core/export')return reply(200,{user,...core.exportData(owner)},{'Content-Disposition':'attachment; filename="asterforge-export.json"'});
        const match=path.match(/^\/core\/runs\/([a-f0-9-]+)(?:\/(events|download))?$/);
        if(match){
          const [,id,kind]=match,r=core.getRun(owner,id);
          if(kind==='download')return reply(200,r,{'Content-Disposition':'attachment; filename="mission-'+id+'.json"'});
          if(kind==='events'){
            res.writeHead(200,{...headers,'Content-Type':'text/event-stream','Connection':'keep-alive','X-Accel-Buffering':'no'});
            let cursor=0;let last='';let timer;
            const pump=()=>{try{core.auth(token);const current=core.getRun(owner,id),events=core.events(owner,id,cursor);for(const e of events){cursor=e.seq;res.write('event: activity\ndata: '+JSON.stringify(e)+'\n\n')}const serial=JSON.stringify(current);if(serial!==last){last=serial;res.write('event: snapshot\ndata: '+serial+'\n\n')}if(!['running','queued'].includes(current.status)&&events.length<200){clearInterval(timer);res.end()}else res.write(': heartbeat\n\n')}catch{clearInterval(timer);res.end()}};
            timer=setInterval(pump,750);res.on('close',()=>clearInterval(timer));pump();return;
          }
          return reply(200,r);
        }
      }
      if(req.method==='POST'){
        const data=await body();
        if(path==='/core/wallet/link-challenge')return reply(200,core.walletChallenge(data.address,'link',host,owner));
        if(path==='/core/wallet/link')return reply(200,core.walletVerify(data,'link',host,owner));
        if(path==='/core/wallet/unlink'){core.unlinkWallet(owner);return reply(200,{ok:true})}
        if(path==='/core/logout'){core.logout(token);return reply(200,{ok:true},{'Set-Cookie':cookie('',0)})}
        if(path==='/core/account/delete'){if(data.confirm!==user.name)throw new Fault(400,'Confirm username');core.deleteAccount(owner);return reply(200,{ok:true},{'Set-Cookie':cookie('',0)})}
        if(path==='/core/sandbox'){const result=await executeSandbox(data);core.auth(token);return reply(200,{id:core.recordSandbox(owner,data.language,result),result})}
        if(path==='/core/agents')return reply(201,core.saveAgent(owner,data));
        if(path==='/core/runs')return reply(201,{id:core.createRun(owner,data)});
        if(path==='/core/flows')return reply(201,{id:core.createFlow(owner,data)});
        const match=path.match(/^\/core\/(agents|runs|flows)\/([a-f0-9-]+)\/(update|delete|cancel|retry|pause|resume|run)$/);
        if(match){
          const [,resource,id,action]=match;
          if(resource==='agents'&&action==='update')return reply(200,core.saveAgent(owner,data,id));
          if(resource==='agents'&&action==='delete'){core.deleteAgent(owner,id);return reply(200,{ok:true})}
          if(resource==='runs'&&action==='delete'){core.deleteRun(owner,id);return reply(200,{ok:true})}
          if(resource==='runs'&&action==='cancel'){core.cancel(owner,id);return reply(200,{ok:true})}
          if(resource==='runs'&&action==='retry')return reply(201,{id:core.retry(owner,id)});
          if(resource==='flows'&&['delete','pause','resume','run'].includes(action))return reply(200,{id:core.modifyFlow(owner,id,action)??id});
        }
      }
      throw new Fault(404,'Not found');
    }catch(error){if(!res.headersSent)reply(error.status??500,{error:error instanceof Fault?error.message:'Core request failed'});else res.end()}
  });
  server.requestTimeout=15000;server.headersTimeout=10000;server.maxHeadersCount=40;
  return server;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const state=resolve(process.env.ASTER_STATE_DIR??join(homedir(),'.asterforge'));
  mkdirSync(state,{recursive:true,mode:0o700});if(process.platform!=='win32')chmodSync(state,0o700);
  const lock=join(state,'core.lock');
  try{writeFileSync(lock,String(process.pid),{flag:'wx',mode:0o600})}catch{console.error('Core state already in use. Stop the other instance; remove a stale core.lock only after confirming it has stopped.');process.exit(1)}
  process.once('exit',()=>{try{unlinkSync(lock)}catch{}});
  const core=createCore(join(state,'core.sqlite'),engineFor());
  const server=createServer(core,{dist:resolve(fileURLToPath(new URL('../../../dist/',import.meta.url)))});
  server.listen(4190,'127.0.0.1',()=>console.log('ASTER CORE: http://127.0.0.1:4190'));
  server.on('error',error=>{console.error('Core listen failed:',error.message);process.exit(1)});
  const stop=async()=>{server.closeAllConnections();server.close();await core.close();process.exit(0)};
  process.once('SIGINT',stop);process.once('SIGTERM',stop);
}
