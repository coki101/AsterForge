import { blueprint } from "./blueprint.ts";
function escapeText(v: string) {
  return v
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}
export function starter(name: string, idea: string) {
  const { title, field, action, done } = blueprint(idea);
  const spec = program(title, idea);
  return `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeText(name)}</title>
<style>
section{border:1px solid #ffffff24;background:#14141dd9;padding:5%;border-radius:16px}
input,button{padding:12px;border:0;border-radius:9px;font:inherit;max-width:100%;box-sizing:border-box}
input{min-width:0;flex:1;background:#262639;color:white}button{background:#ccb0ff;cursor:pointer;color:#171025}
label{max-width:100%}form,article{display:flex;gap:8px;align-items:center;flex-wrap:wrap}article{justify-content:space-between;margin-top:12px;border-top:1px solid #ffffff20;padding-top:12px}
button[aria-pressed=true]{background:#77edbc} h2{margin:0 0 12px}

body{background:radial-gradient(ellipse at 75% 0,#302343,transparent 65%),#0a0a13;color:white;font:18px/1.6 system-ui;padding:6%;overflow-wrap:anywhere}
h1{font-size:clamp(28px,6vw,54px);line-height:1.12;letter-spacing:-.05em}
p{color:#c7c5d4;max-width:560px}small{color:#cbadff;letter-spacing:.1em}
</style>
<small>INTERACTIVE PROTOTYPE · LOCAL</small>
<h1>${escapeText(name)}</h1>
<p>${escapeText(idea)}</p>
${
  spec ??
  `<section><h2>${title}</h2><form><input required maxlength="120" placeholder="${field}" aria-label="${field}"><button type="button">${action}</button></form>
<div aria-live="polite"></div></section>
<script>
const form=document.querySelector('form'), field=form.querySelector('input');
function add(e){e.preventDefault();if(!field.value.trim())return;
const row=document.createElement('article'),btn=document.createElement('button');
row.textContent=field.value.trim();btn.textContent='${done}';btn.setAttribute('aria-pressed','false');
btn.onclick=()=>btn.setAttribute('aria-pressed',String(btn.getAttribute('aria-pressed')!=='true'));
row.append(btn);form.nextElementSibling.prepend(row);form.reset();field.focus()}
form.onsubmit=add;form.querySelector('button').onclick=add;
field.onkeydown=e=>{if(e.key==='Enter')add(e)}
</script>`
}</html>`;
}
function program(title: string, idea: string) {
  const number = (label: string, attrs: string) =>
    `<label>${label} <input type="number" required ${attrs}></label>`;
  const limit = Number(
    Array.from(
      idea.matchAll(
        /(?:below|threshold|mínimo|menos de|umbral)\s*(\d{1,6})\b/gi,
      ),
    ).at(-1)?.[1] ?? 5,
  );
  const specs = {
    Bookings: {
      fields:
        '<label>Customer <input required maxlength="80"></label><label>Start <input required type="datetime-local"></label>' +
        number("Minutes", 'min="1" max="1440" value="60"'),
      action: "Book slot",
      hint: "Local time · one calendar",
      logic: `function overlaps(a,b){return a.start<b.end && b.start<a.end}
function submit([name,time,duration]){
 const start=Date.parse(time), booking={name,start,end:start+Number(duration)*60000};
 if(rows.some(item=>overlaps(item,booking)))return 'Time already booked';
 rows.push(booking); rows.sort((a,b)=>a.start-b.start)
}
function describe(item){return item.name+' · '+new Date(item.start).toLocaleString()+' – '+new Date(item.end).toLocaleString()}
function summary(){return rows.length+' bookings'}`,
      test: "overlaps({start:0,end:5},{start:4,end:7}) && !overlaps({start:0,end:5},{start:5,end:7})",
    },
    Catalog: {
      fields:
        '<label>SKU <input required maxlength="40"></label>' +
        number("Stock change", 'min="-1000000" max="1000000"'),
      hint: "Use negative quantities to issue stock · low stock below " + limit,
      action: "Update stock",
      logic: `function balance(current,delta){return current+delta}
function submit([key,delta]){
 const sku=key.toUpperCase(),item=rows.find(row=>row.sku===sku);
 const count=balance(item?.count??0,Number(delta));
 if(count<0||!Number.isSafeInteger(count))return 'Insufficient or invalid stock';
 if(item)item.count=count;else rows.push({sku,count})
}
function describe(item){return item.sku+' · '+item.count+' units'+(item.count<${limit}?' · Low stock':'')}
function summary(){return rows.reduce((sum,item)=>sum+item.count,0)+' units across '+rows.length+' SKUs'}`,
      test: "balance(8,-3)===5 && balance(0,-1)<0",
    },
    Watchlist: {
      fields:
        '<label>Symbol <input required maxlength="12" pattern="[a-zA-Z0-9]{1,12}"></label>' +
        number(
          "Price USD",
          'min="0.000000000001" max="1000000000" step="any"',
        ) +
        number("Quantity", 'min="0" max="1000000000000" step="any"'),
      action: "Update quote",
      hint: "Manual quotes · change since previous submission",
      logic: `function change(a,b){return (b-a)*100/a}
function submit([key,value,qty]){
 const symbol=key.toUpperCase(),item=rows.find(row=>row.symbol===symbol);
 const price=Number(value),quantity=Number(qty);
 if(item)Object.assign(item,{previous:item.price,price,quantity});else rows.push({symbol,price,quantity})
}
function describe(item){return item.symbol+' · $'+item.price+' × '+item.quantity+' · $'+(item.price*item.quantity).toFixed(2)+(item.previous?' · '+change(item.previous,item.price).toFixed(2)+'%':'')}
function summary(){return 'Portfolio · $'+rows.reduce((sum,item)=>sum+item.price*item.quantity,0).toFixed(2)}`,
      test: "change(100,125)===25 && change(20,10)===-50",
    },
  };
  if (!Object.hasOwn(specs, title)) return null;
  const spec = specs[title as keyof typeof specs];
  return `<section><h2>${title}</h2><p>${spec.hint}</p><form>${spec.fields}<button type="button">${spec.action}</button></form>
<p role="alert"></p><strong></strong><div aria-live="polite"></div><small></small></section>
<script>
const rows=[],form=document.querySelector('form'),list=document.querySelector('div'),error=document.querySelector('[role=alert]');
${spec.logic}
function render(){
 list.replaceChildren();
 document.querySelector('strong').textContent=summary();
 for(const item of rows){
 const row=document.createElement('article'),remove=document.createElement('button');
 row.textContent=describe(item);remove.textContent='Remove';
 remove.onclick=()=>{rows.splice(rows.indexOf(item),1);error.textContent='';render()};
 row.append(remove);list.append(row)
 }}
function save(){
 if(!form.reportValidity())return;
 const values=Array.from(form.querySelectorAll('input'),input=>input.value.trim());
 error.textContent=values[0]?submit(values)||'':'Enter a name or identifier';
 if(!error.textContent){render();form.reset()}
}
form.querySelector('button').onclick=save;
form.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();save()}};
document.querySelector('section small').textContent=(${spec.test})?'Logic check passed · session only':'Logic check failed';
render()
</script>`;
}
