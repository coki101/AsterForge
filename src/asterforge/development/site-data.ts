export const bridge = `<script>
(()=>{let i=0;const calls=new Map;
addEventListener('message',e=>{
 if(e.source!==parent||e.data?.type!=='aster.result')return
 const task=calls.get(e.data.id);if(!task)return
 calls.delete(e.data.id);e.data.error?task.reject(Error(e.data.error)):task.resolve(e.data.value)
})
const call=(op,key,value)=>new Promise((resolve,reject)=>{
 const id=++i;calls.set(id,{resolve,reject});parent.postMessage({type:'aster.data',id,op,key,value},'*')
 setTimeout(()=>{if(calls.delete(id))reject(Error('Data request timed out'))},15000)
})
window.asterAPI={call:request=>call("call","handler",request)};
window.asterDB={get:key=>call('get',key),put:(key,value)=>call('put',key,value),remove:key=>call('remove',key)}
})()
</script>`;
export function connect(frame: HTMLIFrameElement, site: string) {
  let inflight = 0;
  const receive = async (e: MessageEvent) => {
    if (
      !frame.contentWindow ||
      e.source !== frame.contentWindow ||
      e.data?.type !== "aster.data" ||
      inflight >= 6
    )
      return;
    const { op, id, key, value } = e.data;
    if (!Number.isSafeInteger(id) || typeof key !== "string" || key.length > 60)
      return;
    inflight++;
    try {
      const cache = "studio-visitor:" + site;
      const secret = localStorage.getItem(cache) || crypto.randomUUID();
      localStorage.setItem(cache, secret);
      const body = JSON.stringify({ op, key, value, secret });
      if (body.length > 20000) throw Error("Value too large");
      const result = await fetch(
        "/api/v1/sites/" + encodeURIComponent(site) + "/data",
        {
          method: "POST",
          credentials: "omit",
          headers: { "Content-Type": "application/json" },
          body,
        },
      );
      const data = await result.json();
      frame.contentWindow?.postMessage(
        { type: "aster.result", id, value: data.value, error: data.error },
        "*",
      );
    } catch {
      frame.contentWindow?.postMessage(
        { type: "aster.result", id, error: "Data unavailable" },
        "*",
      );
    } finally {
      inflight--;
    }
  };
  window.addEventListener("message", receive);
  return () => window.removeEventListener("message", receive);
}
