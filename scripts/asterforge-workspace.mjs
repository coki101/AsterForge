import { randomUUID } from "node:crypto";
import { authorized } from "./asterforge-ollama.mjs";
import { statfs } from "node:fs/promises";
import os from "node:os";

const err = (status, message) => Object.assign(new Error(message), { status });
const assert = (condition, message = "Invalid workspace data.") => { if (!condition) throw err(400, message); };
const id = value => typeof value === "string" && /^[a-zA-Z0-9_-]{1,120}$/.test(value);
const str = (v, max = 500) => typeof v === "string" && v.length <= max;
const obj = v => v !== null && typeof v === "object" && !Array.isArray(v);
const arrays = new Set(["agents", "flows", "library", "conversations", "executions"]);
const prefs = new Set(["workspace", "language", "timezone", "density", "theme", "model"]);
export function collectionType(key) {
  if (arrays.has(key)) return "records";
  if (key.startsWith("config:") && prefs.has(key.slice(7))) return "value";
  if (key.startsWith("graph:") && id(key.slice(6))) return "graph";
  throw err(404, "Unknown collection.");
}
export function validateValue(key, value) {
  const type = collectionType(key);
  if (type === "value") { assert(str(value, 200)); return value; }
  if (type === "graph") {
    assert(obj(value) && Array.isArray(value.nodes) && Array.isArray(value.edges) && value.nodes.length <= 100 && value.edges.length <= 300);
    const ids = new Set();
    for (const n of value.nodes) {
      assert(obj(n) && id(n.id) && !ids.has(n.id) && str(n.kind, 80) && str(n.name, 200) && str(n.prompt,32000) && str(n.model,200) && str(n.profile,200) && Number.isFinite(n.x) && Number.isFinite(n.y) && Math.abs(n.x)<=100000 && Math.abs(n.y)<=100000);
      ids.add(n.id);
    }
    for (const e of value.edges) assert(obj(e) && ids.has(e.source ?? e.from) && ids.has(e.target ?? e.to) && (!e.branch || ["true","false"].includes(e.branch)));
    return value;
  }
  assert(Array.isArray(value) && value.length <= 500);
  const seen = new Set();
  for (const item of value) {
    assert(obj(item) && id(item.id) && !seen.has(item.id) && !item.demo);
    seen.add(item.id);
    if (key === "conversations") {
      assert(str(item.title, 200) && Array.isArray(item.messages) && item.messages.length <= 500);
      const messages = new Set();
      for (const m of item.messages) {
        assert(obj(m) && id(m.id) && !messages.has(m.id) && ["user","assistant","draft"].includes(m.role) && str(m.text, 64000) && str(m.time, 80));
        messages.add(m.id);
      }
    } else if (key === "executions") {
      assert(["agent","workflow"].includes(item.kind) && id(item.resourceId) && ["Running","Completed","Failed","Cancelled","Session started","Interrupted"].includes(item.status) && str(item.startedAt, 80) && Number.isFinite(Date.parse(item.startedAt)) && str(item.name,200) && (item.result===undefined||str(item.result,64000)) && (item.error===undefined||str(item.error,64000)) && (item.input===undefined||str(item.input,32000)) && (item.events===undefined||(Array.isArray(item.events)&&item.events.length<=200&&item.events.every(e=>obj(e)&&id(e.node)&&str(e.status,80)&&str(e.at,80)))));
    } else {
      assert(str(item.name, 200) && item.name.trim() && str(item.description, 12000) && str(item.category, 100));
      if (key === "agents") assert(str(item.model, 200) && str(item.instructions, 32000) && Array.isArray(item.tools) && item.tools.length <= 30 && item.tools.every(t => str(t, 100)) && ["Draft","Ready","Paused"].includes(item.status));
      if (key === "flows") assert(["Draft","Active"].includes(item.status));
      if (key === "library") assert(Array.isArray(item.tags) && item.tags.length <= 50 && item.tags.every(t => str(t, 100)));
    }
  }
  return value;
}
const headers = {"Cache-Control":"no-store", "X-Content-Type-Options":"nosniff", "Content-Security-Policy":"default-src 'none'", "Referrer-Policy":"no-referrer"};
const json = (res, status, data) => { res.writeHead(status, {...headers,"Content-Type":"application/json"}); res.end(JSON.stringify(data)); };
async function body(req, limit) {
  const chunks = []; let size = 0;
  if (Number(req.headers["content-length"]) > limit) throw err(413,"Request too large.");
  req.setTimeout(15000, () => req.destroy());
  for await (const chunk of req) { size += chunk.length; if (size > limit) throw err(413,"Request too large."); chunks.push(chunk); }
  req.setTimeout(0);
  return Buffer.concat(chunks);
}
export function validFile(name, type) {
  return str(name, 180) && !/[\\/\x00-\x1f]/.test(name) && /\.(txt|md|csv|json|pdf|png|jpe?g|webp)$/i.test(name)
    && ["text/plain","text/markdown","text/csv","application/json","application/pdf","image/png","image/jpeg","image/webp","application/octet-stream",""].includes(type);
}
/** @param {{sessionApiKey?: string|null, env?: NodeJS.ProcessEnv, basePath?: string}} config */
export function createWorkspaceGateway({sessionApiKey=null, env=process.env, basePath="/"}={}) {
  const prefix = basePath.replace(/\/$/,"") + "/asterforge-workspace/";
  // Never connect implicitly to DATABASE_URL, including on hosted deployments.
  const enabled = env.ASTERFORGE_WORKSPACE_ENABLED === "1";
  let poolPromise;
  const pool = async () => {
    if (!env.ASTERFORGE_DATABASE_URL) throw err(503,"Workspace database is not configured.");
    poolPromise ??= import("pg").then(({Pool}) => {const p=new Pool({connectionString:env.ASTERFORGE_DATABASE_URL, max:4, connectionTimeoutMillis:3000, idleTimeoutMillis:10000, statement_timeout:10000});p.on("error",()=>console.warn(JSON.stringify({level:"warn",component:"asterforge-workspace",code:"pool_idle_error"})));return p;});
    return poolPromise;
  };
  const transaction = async fn => {
    const client = await (await pool()).connect();
    try { await client.query("BEGIN"); const result=await fn(client); await client.query("COMMIT"); return result; }
    catch(e) { await client.query("ROLLBACK").catch(()=>{}); throw e; }
    finally { client.release(); }
  };
  async function get(key) {
    const type = collectionType(key);
    return transaction(async c => {
      // A shared snapshot lock prevents observing a revision and records from different writes.
      const rev = await c.query("SELECT revision FROM studio.af_revision WHERE workspace='local' AND collection=$1 FOR SHARE",[key]);
      if (!rev.rowCount) return {revision:0,value:null};
      const {rows} = await c.query("SELECT id,body FROM studio.af_record WHERE workspace='local' AND collection=$1 ORDER BY position",[key]);
      if (key==="conversations") {
        const messages = await c.query("SELECT conversation,body FROM studio.af_message WHERE workspace='local' ORDER BY position");
        const byId=new Map();
        for(const m of messages.rows) { if(!byId.has(m.conversation)) byId.set(m.conversation,[]); byId.get(m.conversation).push(m.body); }
        for(const row of rows) row.body.messages=byId.get(row.id)??[];
      }
      return {revision:Number(rev.rows[0].revision),value:type==="records"?rows.map(r=>r.body):rows[0]?.body??null};
    });
  }
  async function put(key, revision, value) {
    assert(Number.isSafeInteger(revision) && revision>=0);
    const type=collectionType(key); validateValue(key,value);
    return transaction(async c=>{
      await c.query("INSERT INTO studio.af_revision(workspace,collection) VALUES('local',$1) ON CONFLICT DO NOTHING",[key]);
      const locked=await c.query("SELECT revision FROM studio.af_revision WHERE workspace='local' AND collection=$1 FOR UPDATE",[key]);
      if(Number(locked.rows[0].revision)!==revision) throw err(409,"Workspace changed in another window. Reload before editing.");
      await c.query("DELETE FROM studio.af_record WHERE workspace='local' AND collection=$1",[key]);
      const records=type==="records"?value:[{id:"value",body:value}];
      for(const [position,item] of records.entries()) {
        const payload=type==="records"?{...item}:item.body;
        if(key==="conversations") delete payload.messages;
        await c.query("INSERT INTO studio.af_record(workspace,collection,id,position,body) VALUES('local',$1,$2,$3,$4::jsonb)",[key,item.id,position,JSON.stringify(payload)]);
        if(key==="conversations") for(const [pos,m] of item.messages.entries()) await c.query("INSERT INTO studio.af_message(workspace,collection,conversation,id,position,body) VALUES('local',$1,$2,$3,$4,$5::jsonb)",[key,item.id,m.id,pos,JSON.stringify(m)]);
      }
      await c.query("UPDATE studio.af_revision SET revision=revision+1,updated_at=now() WHERE workspace='local' AND collection=$1",[key]);
      await c.query("INSERT INTO studio.af_activity(workspace,collection,operation) VALUES('local',$1,'save')",[key.startsWith("graph:")?"graph":key]);
      return {revision:revision+1,value};
    });
  }
  let windowStart=Date.now(), requests=0, inflight=0;
  async function handle(req,res,path) {
    if(!authorized(req,sessionApiKey) || (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host) || !["127.0.0.1","::1","::ffff:127.0.0.1"].includes(req.socket.remoteAddress) || req.headers["x-forwarded-for"]) throw err(403,"Local authenticated session required.");
    if (!enabled) return json(res,503,{error:"Database persistence disabled.",code:"DISABLED"});
    if (Date.now()-windowStart>60000) {windowStart=Date.now();requests=0;}
    if (++requests>600 || inflight>=8) throw err(429,"Workspace request limit reached.");
    inflight++;
    try {
      if(path==="status" && req.method==="GET") {
        await (await pool()).query("SELECT id FROM studio.af_workspace WHERE id='local'");
        let disk=null; try { const d=await statfs(process.cwd()); disk={total:d.blocks*d.bsize,free:d.bavail*d.bsize}; } catch {}
        return json(res,200,{database:"Connected",uptimeSeconds:process.uptime(),memory:{total:os.totalmem(),free:os.freemem()},disk,updatedAt:new Date().toISOString()});
      }
      if(path.startsWith("state/")) {
        const key=decodeURIComponent(path.slice(6)); collectionType(key);
        if(req.method==="GET") return json(res,200,await get(key));
        if(req.method==="PUT") {
          if(!String(req.headers["content-type"]).startsWith("application/json")) throw err(415,"Expected JSON.");
          let data; try {data=JSON.parse((await body(req,2*1024*1024)).toString());} catch(e) {if(e.status)throw e;throw err(400,"Invalid JSON.");}
          assert(obj(data)); return json(res,200,await put(key,data.revision,data.value));
        }
      }
      if(path==="metrics" && req.method==="GET") {
        const p=await pool();
        const {rows}=await p.query("SELECT collection,count(*)::int AS count FROM studio.af_record WHERE workspace='local' AND collection IN ('agents','flows','library','conversations','executions') GROUP BY collection");
        const trend=await p.query("SELECT to_char(date_trunc('day',at AT TIME ZONE 'UTC'),'YYYY-MM-DD') AS day,count(*)::int AS count FROM studio.af_activity WHERE workspace='local' AND at>=now()-interval '30 days' GROUP BY 1 ORDER BY 1");
        const executions=await p.query("SELECT body->>'status' AS status,count(*)::int AS count FROM studio.af_record WHERE workspace='local' AND collection='executions' GROUP BY 1");
        return json(res,200,{counts:Object.fromEntries(rows.map(r=>[r.collection,r.count])),trend:trend.rows,executions:executions.rows,updatedAt:new Date().toISOString()});
      }
      if(path==="files" && req.method==="GET") {
        const {rows}=await (await pool()).query("SELECT id,name,type,octet_length(content) AS size,extract(epoch from created_at)*1000 AS \"lastModified\" FROM studio.af_file WHERE workspace='local' ORDER BY created_at DESC LIMIT 500");
        return json(res,200,rows.map(r=>({...r,lastModified:Number(r.lastModified)})));
      }
      if(path==="files" && req.method==="POST") {
        let name; try{name=decodeURIComponent(String(req.headers["x-file-name"]??""));}catch{throw err(400,"Invalid file name.");}
        const type=String(req.headers["content-type"]??"");
        if(!validFile(name,type)) throw err(415,"File format not permitted.");
        const content=await body(req,10485760), fileId=randomUUID();
        const {rows}=await transaction(async c=>{await c.query("SELECT id FROM studio.af_workspace WHERE id='local' FOR UPDATE");const quota=await c.query("SELECT count(*)::int AS n,coalesce(sum(octet_length(content)),0) AS bytes FROM studio.af_file WHERE workspace='local'");if(quota.rows[0].n>=500||Number(quota.rows[0].bytes)+content.length>250*1024*1024)throw err(413,"Workspace file quota reached.");return c.query("INSERT INTO studio.af_file(id,workspace,name,type,content) VALUES($1,'local',$2,$3,$4) RETURNING extract(epoch from created_at)*1000 AS ms",[fileId,name,type,content]);});
        return json(res,201,{id:fileId,name,type,size:content.length,lastModified:Number(rows[0].ms)});
      }
      if(path.startsWith("files/")) {
        const fileId=path.slice(6); assert(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(fileId));
        const p=await pool();
        if(req.method==="DELETE") { const r=await p.query("DELETE FROM studio.af_file WHERE id=$1 AND workspace='local'",[fileId]); return json(res,r.rowCount?200:404,{deleted:!!r.rowCount}); }
        if(req.method==="GET") {
          const {rows}=await p.query("SELECT content,name FROM studio.af_file WHERE id=$1 AND workspace='local'",[fileId]);
          if(!rows.length)throw err(404,"File not found.");
          res.writeHead(200,{...headers,"Content-Type":"application/octet-stream","Content-Disposition":"attachment; filename*=UTF-8''"+encodeURIComponent(rows[0].name)}); return res.end(rows[0].content);
        }
      }
      throw err(404,"Unknown workspace route.");
    } finally { inflight--; }
  }
  const gateway = (req,res)=>{
    const url=req.url??""; if(!url.startsWith(prefix))return false;
    const requestId=randomUUID();
    res.setHeader("X-Request-ID",requestId);
    void handle(req,res,url.slice(prefix.length).split("?")[0]).catch(e=>{
      const status=e.status??503;
      if(status>=500) console.error(JSON.stringify({level:"error",component:"asterforge-workspace",requestId,status,code:e.code??"unavailable"}));
      if(!res.headersSent)json(res,status,{error:e.status?e.message:"Workspace database unavailable or migration missing.",requestId});else res.destroy();
    });
    return true;
  };
  gateway.close=async()=>{if(poolPromise)await (await poolPromise).end();};
  return gateway;
}
