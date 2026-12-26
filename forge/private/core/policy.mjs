// Security policy for the independent AsterForge API, not the upstream Canvas API.
export class Fault extends Error { constructor(status,message){super(message);this.status=status;} }
export const LIMITS=Object.freeze({
  bodyBytes:64_000, concurrentStreams:24, streamsPerAccount:3,
  streamBuffer:1_500_000, streamLifetimeMs:360_000, maxCrew:10,
  maxArtifactsPerMission:24, maxArtifactBytes:24_000, maxMissionBytes:540_000,
});
export function deploymentPolicy(env=process.env){
  const mode=env.ASTER_MODE??'local';
  if(mode==='local')return Object.freeze({mode,origin:null,host:null,secure:false,registration:true,sandbox:true});
  if(mode!=='self-hosted')throw Error('ASTER_MODE must be local or self-hosted; Web Mode is the static public frontend');
  let url;try{url=new URL(env.ASTER_PUBLIC_ORIGIN??'')}catch{throw Error('Self-hosted mode needs an exact HTTPS origin')}
  if(url.protocol!=='https:'||url.username||url.password||url.pathname!=='/'||url.search||url.hash||!url.hostname)throw Error('Self-hosted mode needs an exact HTTPS origin');
  // The HTTP server stays bound to loopback. A separately managed TLS reverse
  // proxy must preserve the configured Host. Never trust X-Forwarded-* headers.
  return Object.freeze({mode,origin:url.origin,host:url.host,secure:true,registration:env.ASTER_ALLOW_REGISTRATION==='1',sandbox:false});
}
export function checkRequest(req,port,policy){
  const host=req.headers.host;
  if(policy.host?host!==policy.host:!['127.0.0.1:'+port,'localhost:'+port].includes(host))throw new Fault(403,'Host denied');
  const expected=policy.origin??'http://'+host;
  const origin=req.headers.origin;
  if(origin&&origin!==expected)throw new Fault(403,'Origin denied');
  if(req.method!=='GET'&&origin!==expected)throw new Fault(403,'Same-origin request required');
  if(req.headers['sec-fetch-site']==='cross-site')throw new Fault(403,'Cross-site request denied');
  return expected;
}
export function makeLimiter({maxKeys=512,windowMs=60_000}={}){
  const buckets=new Map();
  return (key,max,now=Date.now())=>{
    for(const [k,v] of buckets){if(v.until<=now)buckets.delete(k)}
    let bucket=buckets.get(key);
    if(!bucket){if(buckets.size>=maxKeys)throw new Fault(429,'Request limit reached');bucket={count:0,until:now+windowMs};buckets.set(key,bucket)}
    if(bucket.count>=max)throw new Fault(429,'Too many requests');
    bucket.count++;
  };
}
