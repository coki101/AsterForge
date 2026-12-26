import http from 'node:http';
import { mkdirSync, statSync, createReadStream, chmodSync, writeFileSync, unlinkSync } from 'node:fs';
import { join, resolve, extname, sep } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { createCore, Fault } from './core.mjs';
import {executeSandbox} from './sandbox.mjs';
import {publicConfig} from './public-config.mjs';
import {engineFor} from './openhands.mjs';
import {checkRequest,deploymentPolicy,makeLimiter,LIMITS} from './policy.mjs';
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon','.glb':'model/gltf-binary','.webp':'image/webp'};
const cookie = (token, age, secure) => 'aster_session='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+age+(secure?'; Secure':'');
const session = req => (req.headers.cookie??'').match(/(?:^|; )aster_session=([a-f0-9]{64})(?:;|$)/)?.[1];
export function createServer(core,{port=4190,dist=resolve('dist'),policy=deploymentPolicy({})}={}){
  const limit=makeLimiter(),requests=makeLimiter({maxKeys:1024}),getPublicConfig=publicConfig(),streams=new Map();let totalStreams=0;
  let statusCache=null,statusFlight=null,statusAt=0;
  const engineStatus=()=>{if(statusCache&&Date.now()-statusAt<2500)return Promise.resolve(statusCache);if(!statusFlight)statusFlight=Promise.resolve().then(()=>core.status()).then(v=>{statusAt=Date.now();statusCache={...v,mode:policy.mode};return statusCache}).finally(()=>{statusFlight=null});return statusFlight};
  const server=http.createServer(async(req,res)=>{
    const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; font-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'", 'Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=()',...(policy.secure?{'Strict-Transport-Security':'max-age=31536000'}:{})};
    const reply=(status,data,extra={})=>{res.writeHead(status,{...headers,'Content-Type':'application/json; charset=utf-8',...extra});res.end(JSON.stringify(data))};
    const body=async()=>{if(req.headers['content-type']!=='application/json')throw new Fault(415,'JSON required');let size=0;const chunks=[];for await(const chunk of req){size+=chunk.length;if(size>LIMITS.bodyBytes)throw new Fault(413,'Request too large');chunks.push(chunk)}try{const result=JSON.parse(Buffer.concat(chunks).toString('utf8'));if(!result||Array.isArray(result)||typeof result!=='object')throw Error();return result}catch{throw new Fault(400,'Invalid JSON')}};
    try{
      const p=server.address()?.port??port;
      const origin=checkRequest(req,p,policy);
      const url=new URL(req.url,origin),path=url.pathname;
      if(url.origin!==origin)throw new Fault(403,'Request target denied');
      if(!path.startsWith('/core/')){
        if(req.method!=='GET')throw new Fault(405,'Method denied');
        const target=resolve(dist,'.'+(path==='/'?'/index.html':decodeURIComponent(path)));
        if(!target.startsWith(dist+sep)||!types[extname(target)])throw new Fault(404,'Not found');
        let info;try{info=statSync(target)}catch{throw new Fault(404,'Build the application first (npm run build)')}
        if(!info.isFile())throw new Fault(404,'Not found');
        res.writeHead(200,{...headers,...(/^\/assets\/[A-Za-z0-9_-]+-[A-Za-z0-9_-]{8,}\.[a-z0-9]+$/.test(path)?{'Cache-Control':'public, max-age=31536000, immutable'}:{}),'Content-Type':types[extname(target)],'Content-Length':info.size});const file=createReadStream(target);file.on('error',()=>res.destroy());res.on('close',()=>file.destroy());file.pipe(res);return;
      }
      if(req.method==='GET'&&path==='/core/public-config')return reply(200,await getPublicConfig());
      if(req.method==='GET'&&path==='/core/health')return reply(200,{ready:true,mode:policy.mode,registration:policy.registration,sandbox:policy.sandbox});
      if(req.method==='POST'&&['/core/register','/core/login','/core/wallet/challenge','/core/wallet/login'].includes(path)){
        limit('auth:'+req.socket.remoteAddress,10);
        if(path==='/core/register'&&!policy.registration)throw new Fault(403,'Registration disabled by the host operator');
        const data=await body();
        if(path==='/core/wallet/challenge')return reply(200,core.walletChallenge(data.address,'login',origin));
        const {token,user}=path==='/core/wallet/login'?core.walletVerify(data,'login',origin):core.account(data.name,data.password,path.endsWith('/register'));
        return reply(200,user,{'Set-Cookie':cookie(token,604800,policy.secure)});
      }
      const token=session(req), user=core.auth(token), owner=user.id;
      requests('owner:'+owner,240);
      if(req.method!=='GET')requests('write:'+owner,60);
      if(req.method==='GET'){
        if(path==='/core/me')return reply(200,user);
        if(path==='/core/wallet')return reply(200,{address:core.walletAddress(owner)});
        if(path==='/core/audit')return reply(200,core.audit(owner));
        if(path==='/core/dashboard')return reply(200,{agents:core.agents(owner),runs:core.summaries(owner),flows:core.flows(owner),sandbox:core.sandboxRecords(owner),events:core.visualEvents(owner)});
        if(path==='/core/status')return reply(200,await engineStatus());
        if(path==='/core/export')return reply(200,{user,...core.exportData(owner)},{'Content-Disposition':'attachment; filename="asterforge-export.json"'});
        const artifactMatch=path.match(/^\/core\/artifacts\/([a-f0-9-]+)(?:\/(download))?$/);
        if(artifactMatch){const file=core.artifact(owner,artifactMatch[1]);if(artifactMatch[2]){res.writeHead(200,{...headers,'Content-Type':'application/octet-stream','Content-Disposition':'attachment; filename="'+file.path.split('/').at(-1)+'"','Content-Length':Buffer.byteLength(file.content)});return res.end(file.content)}return reply(200,file)}
        const match=path.match(/^\/core\/runs\/([a-f0-9-]+)(?:\/(events|download|artifacts))?$/);
        if(match){
          const [,id,kind]=match,r=core.getRun(owner,id);
          if(kind==='artifacts')return reply(200,core.artifacts(owner,id));
          if(kind==='download')return reply(200,{...r,artifacts:core.artifacts(owner,id).map(f=>core.artifact(owner,f.id))},{'Content-Disposition':'attachment; filename="mission-'+id+'.json"'});
          if(kind==='events'){
            if(totalStreams>=LIMITS.concurrentStreams||(streams.get(owner)??0)>=LIMITS.streamsPerAccount)throw new Fault(429,'Too many open event streams');
            totalStreams++;streams.set(owner,(streams.get(owner)??0)+1);
            res.writeHead(200,{...headers,'Content-Type':'text/event-stream','Connection':'keep-alive','X-Accel-Buffering':'no'});
            const rawCursor=req.headers['last-event-id'];let cursor=typeof rawCursor==='string'&&/^\d{1,15}$/.test(rawCursor)?Number(rawCursor):0;let last='';let timer,ended=false;
            const cleanup=()=>{if(ended)return;ended=true;clearInterval(timer);clearTimeout(deadline);totalStreams--;const n=(streams.get(owner)??1)-1;if(n)streams.set(owner,n);else streams.delete(owner)};
            const finish=()=>{cleanup();res.end()};
            const deadline=setTimeout(finish,LIMITS.streamLifetimeMs);deadline.unref();
            const write=value=>{if(res.writableLength+Buffer.byteLength(value)>LIMITS.streamBuffer){cleanup();res.destroy();return false}res.write(value);return true};
            const pump=()=>{if(ended||res.writableNeedDrain)return;try{
              core.auth(token);const current=core.getRun(owner,id),events=core.events(owner,id,cursor);
              for(const e of events){if(!write('id: '+e.seq+'\nevent: activity\ndata: '+JSON.stringify(e)+'\n\n'))return;cursor=e.seq}
              const serial=JSON.stringify(current);if(serial!==last){last=serial;if(!write('event: snapshot\ndata: '+serial+'\n\n'))return}
              if(!['running','queued'].includes(current.status)&&events.length<200)finish();else write(': heartbeat\n\n');
            }catch{finish()}};
            timer=setInterval(pump,750);res.once('close',cleanup);pump();return;
          }
          return reply(200,r);
        }
      }
      if(req.method==='POST'){
        const data=await body();
        if(path==='/core/wallet/link-challenge')return reply(200,core.walletChallenge(data.address,'link',origin,owner));
        if(path==='/core/wallet/link')return reply(200,core.walletVerify(data,'link',origin,owner));
        if(path==='/core/wallet/unlink'){core.unlinkWallet(owner);return reply(200,{ok:true})}
        if(path==='/core/logout'){core.logout(token);return reply(200,{ok:true},{'Set-Cookie':cookie('',0,policy.secure)})}
        if(path==='/core/account/delete'){if(data.confirm!==user.name)throw new Fault(400,'Confirm username');core.deleteAccount(owner);return reply(200,{ok:true},{'Set-Cookie':cookie('',0,policy.secure)})}
        const artifactTest=path.match(/^\/core\/artifacts\/([a-f0-9-]+)\/test$/);
        if(artifactTest){
          if(!policy.sandbox)throw new Fault(403,'Sandbox disabled in self-hosted mode');
          if(data.confirm!==true)throw new Fault(400,'Explicit draft execution approval required');
          if(core.sandboxRecords(owner).length>=100)throw new Fault(429,'Sandbox record capacity reached');
          const file=core.artifact(owner,artifactTest[1]);const mission=core.getRun(owner,file.run);
          if(!mission.agents.some(a=>a.role==='TEST ENGINEER')||mission.status!=='completed')throw new Fault(409,'A completed mission with Test Engineer is required');
          if(!/\.js$/i.test(file.path))throw new Fault(400,'QuickJS requires standalone .js source');
          const controller=new AbortController();res.once('close',()=>controller.abort());
          const result=await executeSandbox({confirm:true,language:'quickjs',code:file.content},process.env,controller.signal);core.auth(token);
          return reply(200,{id:core.recordSandbox(owner,'quickjs',result,file.id),result});
        }
        if(path==='/core/sandbox'){if(!policy.sandbox)throw new Fault(403,'Sandbox disabled in self-hosted mode');if(core.sandboxRecords(owner).length>=100)throw new Fault(429,'Sandbox record capacity reached');const controller=new AbortController();res.once('close',()=>controller.abort());const result=await executeSandbox(data,process.env,controller.signal);core.auth(token);return reply(200,{id:core.recordSandbox(owner,data.language,result),result})}
        const sandboxDelete=path.match(/^\/core\/sandbox\/([a-f0-9-]+)\/delete$/);if(sandboxDelete){core.deleteSandbox(owner,sandboxDelete[1]);return reply(200,{ok:true})}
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
  server.requestTimeout=15000;server.headersTimeout=10000;server.maxHeadersCount=40;server.maxConnections=100;server.keepAliveTimeout=5000;
  return server;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const policy=deploymentPolicy();
  process.umask(0o077);
  const state=resolve(process.env.ASTER_STATE_DIR??join(homedir(),'.asterforge'));
  mkdirSync(state,{recursive:true,mode:0o700});if(process.platform!=='win32')chmodSync(state,0o700);
  const lock=join(state,'core.lock');
  try{writeFileSync(lock,String(process.pid),{flag:'wx',mode:0o600})}catch{console.error('Core state already in use. Stop the other instance; remove a stale core.lock only after confirming it has stopped.');process.exit(1)}
  process.once('exit',()=>{try{unlinkSync(lock)}catch{}});
  const core=createCore(join(state,'core.sqlite'),engineFor());
  const server=createServer(core,{policy,dist:resolve(fileURLToPath(new URL('../../../dist/',import.meta.url)))});
  server.listen(4190,'127.0.0.1',()=>console.log('ASTER CORE ('+policy.mode+'): '+(policy.origin??'http://127.0.0.1:4190')));
  server.on('error',error=>{console.error('Core listen failed:',error.message);process.exit(1)});
  const stop=async()=>{server.closeAllConnections();server.close();await core.close();process.exit(0)};
  process.once('SIGINT',stop);process.once('SIGTERM',stop);
}
