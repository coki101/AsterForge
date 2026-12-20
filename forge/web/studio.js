import {brand,repository,links} from "./config.ts"
import {templates,parseDraft,formats} from "../contract.ts"
import {missions,steps,tools} from "./catalog.js"
import {landing} from "./landing.js"
import logo from "./mark.svg?raw"
import research from "./researcher.svg?raw"
import dev from "./developer.svg?raw"
import analyst from "./analyst.svg?raw"

const roles=Object.keys(templates), icons=[research,dev,analyst]
const $=q=>document.querySelector(q)
const key="forge.agents.v2"
const legacy="forge.draft.v1"
const pages=["Agents","Templates","Runs","Automations","Settings"]
const fresh=(r=0)=>({id:crypto.randomUUID(),role:roles[r],name:roles[r],goal:templates[roles[r]],format:"Brief",tone:"Concise",memory:"",cap:0,minutes:10,access:[],archived:false})
let saved=[], draft=fresh(), warning="", dirty=false, snapshot
function validate(d){
 const core=parseDraft({role:d.role,goal:d.goal,format:d.format})
 if(![d.name,d.memory,d.tone].every(x=>typeof x==="string")||!d.name.trim()||d.name.length>70||d.memory.length>700||d.tone.length>200||
 !Number.isInteger(d.minutes)||d.minutes<1||d.minutes>120||!Number.isFinite(d.cap)||d.cap<0||d.cap>1000||
 !Array.isArray(d.access)||!d.access.every(n=>[2,3,4,5].includes(n))||typeof d.id!=="string"||typeof d.archived!=="boolean")throw Error("Check name, time and budget limits.")
 for(const field of [d.name,d.memory,d.tone,d.goal]){
 if(field.trim())parseDraft({...core,goal:field})
 if(/(?:password|token|key|secret)\s*[:=]|bearer\s+\S+|(?:secret|seed phrase|private key)\s*[:=]|:\/\/[^/\s]+:[^/\s]+@|\b[A-Fa-f0-9]{64}\b|\b[A-Za-z0-9_-]{80,}/i.test(field))throw Error("Remove credentials from this draft.")
 }
 return {...d,...core}
}
try{
 snapshot=localStorage.getItem(key)
 if(snapshot){
 const data=JSON.parse(snapshot)
 saved=data.items.map(validate)
 draft=structuredClone(saved.find(a=>!a.archived&&a.id===data.active)||saved.find(a=>!a.archived)||draft)
 }else if(localStorage.getItem(legacy)){
 draft=validate({...draft,...parseDraft(JSON.parse(localStorage.getItem(legacy)))})
 draft.name=draft.role
 saved=[structuredClone(draft)]
 }
}catch{warning="Could not read local drafts. Export your work and check browser storage."}
function persist(items,active){
 if(warning||localStorage.getItem(key)!==snapshot)throw Error("Storage changed or unavailable. Export your mission and reload.")
 const next=JSON.stringify({items,active})
 localStorage.setItem(key,next)
 snapshot=next
 saved=items
}
function say(message){$("output").textContent=message}
function save(){
 const clean=validate(draft)
 persist([...saved.filter(a=>a.id!==clean.id),clean],clean.id)
 dirty=false
 say("Draft saved on this device.")
}
function select(next){
 if(dirty&&!confirm("Discard unsaved changes?"))return
 draft=structuredClone(next)
 dirty=!saved.some(a=>a.id===draft.id)
 location.hash="studio"
 render()
 scrollTo(0,0)
}
const route=()=>location.hash.slice(1).toLowerCase()
const nav=()=>pages.map(p=>`<a href="#${p.toLowerCase()}" class="${p.toLowerCase()===route()?'selected':''}">${p}</a>`).join("")
const roleButtons=()=>roles.map((r,i)=>`<button data-role="${i}">${icons[i]}${r}</button>`).join("")
const commands=`<div class="row"><button id="save" class="primary">Save draft</button><button id="export" class="outline">Export JSON</button></div>`
function fields(){
 return `<small>Mission editor</small><h3>${icons[roles.indexOf(draft.role)]}${draft.role}</h3>
 <label>What should your agent do?<textarea id="goal" maxlength="1500" rows="4"></textarea></label>
 Output format<div class="choices">${formats.map(f=>`<button data-format="${f}">${f}</button>`).join("")}</div>
 <p class="note">Keep secrets out of drafts. Stored on this device only.</p>${commands}`
}
function settings(){
 return `<label>Agent name<input id="name" maxlength="70"></label>
 Avatar & specialty<div class="choices">${roleButtons()}</div>
 <label>Personality<input id="tone" maxlength="200"></label>
 <label>Optional memory<textarea id="memory" maxlength="700" rows="2"></textarea></label>
 <button id="clear">Clear memory</button>
 <label>Model<select disabled><option>No model connected · Local draft only</option></select></label>
 <fieldset><legend>Requested tools · No active access</legend>
 ${[2,3,4,5].map(i=>`<label><input type="checkbox" data-access="${i}" ${draft.access.includes(i)?"checked":""}>${tools[i][0]} — ${tools[i][1]}</label>`).join("")}</fieldset>
 <label>Budget limit (USD, 0–1000)<input type="number" id="cap" min="0" max="1000" step=".01"></label>
 <label>Time limit (1–120 minutes)<input id="minutes" type="number" min="1" max="120"></label>
 <div class="row"><a class="outline" href="#studio">Edit mission</a><button id="review">Review access ↗</button></div>`
}
function render(){
 const page=route()
 const wide=page==="studio"||page!=="templates"&&pages.some(p=>p.toLowerCase()===page)
 document.body.classList.toggle("wide",wide)
 $("aside").innerHTML=wide?nav()+'<a href="#studio">Editor</a><button id="new">＋ New agent</button><a href="http://localhost:8000/" rel="noreferrer" target="_blank" title="Requires local npm run dev">Local Canvas ↗</a>':'<small>Specialty</small>'+roleButtons()+'<a href="#settings">Settings ↗</a>'
 let html=""
 if(page==="agents"){
 html='<h3>Saved agents</h3>'+(saved.length?saved.map((a,i)=>`<button data-load="${i}"></button>`).join(""):"<p>No saved agents yet. Open the editor to save one.</p>")
 }else if(["runs","automations"].includes(page)){
 html=page==="runs"?"<h3>Runs & action log</h3><p>No runs here. Sign-in, execution, results and cancellation require a connected worker.</p>":"<h3>Automations</h3><p>No scheduler connected. Use the original local Canvas for automation setup.</p>"
 html+=`<a href="${repository}">Canvas source & setup ↗</a><a href="#studio">Return to draft</a>`
 }else if(page==="settings")html="<h3>Settings</h3>"+settings()+commands
 else html=fields()+(wide?`<div class="row"><a href="#settings">Settings ↗</a><button id="duplicate">Duplicate</button><button id="archive">Archive</button><button id="review">Review access ↗</button></div>`:'')
 $("article").innerHTML=html+'<output aria-live="polite"></output>'
 document.querySelectorAll("[data-load]").forEach(b=>{const a=saved[+b.dataset.load];b.textContent=a.archived?"Restore · "+a.name:a.name})
 for(const k of ["goal","name","tone","memory","minutes","cap"])if($("#"+k))$("#"+k).value=draft[k]
 sync()
 say(warning)
 if(page==="q3")$("#q3").open=true
 if(wide)scrollTo(0,0)
 else if(["home","templates","faq","workflow","cases","tools","q3"].includes(page))document.getElementById(page).scrollIntoView()
}
function sync(){
 document.querySelectorAll("[data-role]").forEach(b=>b.setAttribute("aria-pressed",roles[b.dataset.role]===draft.role))
 document.querySelectorAll("[data-format]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.format===draft.format))
}
function show(title,message){
 $("dialog h3").textContent=title
 $("dialog p").textContent=message
 $("dialog").showModal()
}
function handle(b){
 const {task,role,format,step,tool,load}=b.dataset
 if(task!==undefined){
 const [name,r,input,goal,format]=missions[task]
 select({...fresh(r),name,goal:input+": […]\n"+goal,format})
 }else if(role!==undefined){
 if(draft.goal===templates[draft.role])draft.goal=templates[roles[role]]
 if(roles.includes(draft.name))draft.name=roles[role]
 draft.role=roles[role];dirty=true;render()
 }else if(format){draft.format=format;dirty=true;sync()}
 else if(load!==undefined){
 const a=saved[load]
 if(a.archived){persist(saved.map(x=>x===a?{...x,archived:false}:x),draft.id);render();say("Restored.")}
 else select(a)
 }else if(step!==undefined){
 $("#explain").textContent=steps[step][1]
 document.querySelectorAll("[data-step]").forEach(x=>x.setAttribute("aria-pressed",x===b))
 }else if(tool!==undefined){
 const [name,access,help]=tools[tool]
 show(name,(tool<2?"Available locally":"Not connected")+" · "+access+". "+help)
 }else switch(b.id){
 case "save":save();break
 case "new":select(fresh());break
 case "duplicate":draft={...validate(draft),id:crypto.randomUUID(),name:draft.name.slice(0,63)+" copy"};dirty=true;render();say("Copy created. Save to keep it.");break
 case "archive":{
 const a=validate(draft)
 persist([...saved.filter(x=>x.id!==a.id),{...a,archived:true}],null)
 draft=fresh();dirty=false;render();say("Archived. Restore from Agents.");break}
 case "clear":{
 persist(saved.map(a=>a.id===draft.id?{...a,memory:""}:a),draft.id)
 draft.memory="";$("#memory").value="";say("Memory cleared.");break}
 case "review":validate(draft);show("Requested access", (draft.access.map(i=>tools[i][1]).join(", ")||"No tools")+" · $"+draft.cap+" maximum · "+draft.minutes+" min. No active permissions. Sign-in and execution are unavailable in this review.");break
 case "export":{
 const {role,goal,format}=validate(draft)
 const a=document.createElement("a")
 a.href=URL.createObjectURL(new Blob([JSON.stringify({role,goal,format},null,2)],{type:"application/json"}))
 a.download="mission.json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);break}
 case "copy":navigator.clipboard.writeText(links.mint).then(()=>b.textContent="Copied",()=>b.textContent="Select CA manually");break
 }
}
document.title=brand+" · Agent studio"
$("#root").innerHTML=landing(roles,icons,logo)
render()
window.addEventListener("hashchange",render)
document.addEventListener("input",({target:t})=>{
 if(t.dataset.access){
 const i=+t.dataset.access
 draft.access=t.checked?[...draft.access,i]:draft.access.filter(n=>n!==i)
 }else if(t.id&&Object.hasOwn(draft,t.id))draft[t.id]=t.type==="number"?t.valueAsNumber:t.value
 else return
 dirty=true;say("")
})
document.addEventListener("click",e=>{
 const b=e.target.closest("button")
 if(!b)return
 try{handle(b)}catch(err){say(err.message)}
})
$("dialog button").onclick=()=>$("dialog").close()
import {enhance} from "./motion.js"
enhance()
