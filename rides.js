/* Recorded bike rides in the history: the summary of one ride, and several rides next to each other. */
import {h,open,day,clock} from './ui.js';
import {past} from './catalog.js';
import {chart,lines} from './chart.js';

const MOST=3,round=(x,d)=>x==null?null:+x.toFixed(d);
/* What can be compared: name, unit, value, how to write it */
const FACTS={
  time:['Time','min',e=>e.seconds,clock],distance:['Distance','km',e=>e.ride.distance/1000,x=>x.toFixed(1)],
  power:['Average power','W',e=>e.ride.avg.power],top:['Highest power','W',e=>e.ride.max.power],
  cadence:['Average cadence','rpm',e=>e.ride.avg.cadence],speed:['Average speed','km/h',e=>e.ride.avg.speed,x=>x.toFixed(1)],
  resistance:['Average resistance','',e=>e.ride.avg.resistance,x=>String(round(x,1))],
  heart:['Average heart rate','bpm',e=>e.heart?.avg],peak:['Highest heart rate','bpm',e=>e.heart?.max],
  beat:['Power per heartbeat','W/bpm',e=>e.heart?.avg&&e.ride.avg.power!=null?e.ride.avg.power/e.heart.avg:null,x=>x.toFixed(2)],
  work:['Work','kJ',e=>e.ride.avg.power==null?null:e.ride.avg.power*e.seconds/1000],energy:['Energy, counted by the bike','kcal',e=>e.ride.energy]};
const write=(k,x)=>x==null||!Number.isFinite(x)?'–':(FACTS[k][3]||(x=>String(Math.round(x))))(x);
const CURVES=[['Power','W',e=>points(e,1),true],['Cadence','rpm',e=>points(e,2),true],['Heart rate','bpm',e=>e.heart?.samples||[],false]];
const points=(e,i)=>e.ride.samples.filter(x=>x[i]!=null).map(x=>[x[0],x[i]]);
const rides=async()=>(await past()).filter(e=>e.ride); // newest first
const when=e=>day(e.start)+', '+new Date(e.start).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});

/* One row per value, one column per ride. Rows that are empty everywhere stay out. */
function table(heads,cols){const rows=Object.keys(FACTS).map(k=>[k,cols.map(c=>c(k))]).filter(([,v])=>v.some(x=>x!=null&&Number.isFinite(x)));
  return h('div',{class:'scroll'},h('table',{class:'compare'},h('thead',{},h('tr',{},h('td',{}),heads.map(t=>h('th',{scope:'col'},t)))),
    h('tbody',{},rows.map(([k,v])=>h('tr',{},h('th',{scope:'row'},FACTS[k][0],FACTS[k][1]?h('small',{},' '+FACTS[k][1]):null),v.map(x=>h('td',{},write(k,x))))))))}
const mean=l=>{const v=l.filter(x=>x!=null&&Number.isFinite(x));return v.length?v.reduce((a,b)=>a+b,0)/v.length:null};

/* The summary: this ride, the one before it, and the average of all earlier ones */
export function summary(e){if(!e.ride)return null;const box=h('div',{},table(['This ride'],[k=>FACTS[k][2](e)]));
  rides().then(l=>{const before=l.filter(x=>x.start<e.start&&x.id!==e.id);if(before.length)box.replaceChildren(
      table(['This ride','Ride before',...before.length>1?['Your average']:[]],[k=>FACTS[k][2](e),k=>FACTS[k][2](before[0]),...before.length>1?[k=>mean(before.map(FACTS[k][2]))]:[]]),
      h('p',{class:'soft small',style:{marginTop:'8px'}},`Ride before: ${when(before[0])}.`+(before.length>1?` Average of your ${before.length} earlier rides.`:'')));
    if(l.length>1)box.append(h('button',{class:'btn',type:'button',style:{marginTop:'12px'},onclick:()=>compare(e.id)},'Compare with other rides'))});
  return[h('h2',{},'Summary'),e.training?.tested?h('p',{class:'note'},`This test gives you a threshold power of ${e.training.ftp} W.`):null,box,CURVES.slice(0,2).map(([name,unit,of])=>{const S=of(e);return S.length>4?[h('h2',{},name),chart(S,{unit,zero:true,about:name+' over time'})]:null})]}

export async function compareButton(){return(await rides()).length>1?h('button',{class:'btn main',type:'button',onclick:()=>compare()},'Compare rides'):null}

/* The trend over all rides, and up to three of them side by side */
export async function compare(first){const all=await rides(),old=[...all].reverse();let key='power',picked=[first,...all.map(e=>e.id)].filter((x,i,a)=>x&&a.indexOf(x)===i).slice(0,2);
  if(!old.some(e=>FACTS[key][2](e)!=null))key='distance';
  // the time of day only where two rides share a date
  const same=new Map();for(const e of all)same.set(day(e.start),(same.get(day(e.start))||0)+1);const label=e=>same.get(day(e.start))>1?when(e):day(e.start);
  // a ride keeps its colour while it is chosen
  const slots=new Map(),colour=()=>{for(const id of slots.keys())if(!picked.includes(id))slots.delete(id);for(const id of picked)if(!slots.has(id))slots.set(id,[1,2,3].find(n=>![...slots.values()].includes(n)))};
  const trend=h('div'),side=h('div'),chips=h('div',{class:'chips'});
  const drawTrend=()=>{const v=old.map(e=>[e,FACTS[key][2](e)]).filter(x=>x[1]!=null&&Number.isFinite(x[1])),u=FACTS[key][1];
    trend.replaceChildren(...v.length<2?[h('p',{class:'soft'},'At least two rides with this value are needed.')]:lines([{label:FACTS[key][0],samples:v.map(([,x],i)=>[i,x])}],{about:`${FACTS[key][0]} of ${v.length} rides`,dots:true,show:x=>write(key,x),
      ticks:[[0,new Date(v[0][0].start).toLocaleDateString([],{day:'numeric',month:'short'})],[v.length-1,new Date(v.at(-1)[0].start).toLocaleDateString([],{day:'numeric',month:'short'})]],tell:(i,x)=>`${when(v[i][0])}: ${write(key,x[0])}${u?' '+u:''}`,hint:'Touch a ride to read its value.'}))};
  const drawSide=()=>{colour();const l=picked.map(id=>all.find(e=>e.id===id)).sort((a,b)=>a.start<b.start?-1:1),name=e=>h('span',{},h('i',{class:'mark s'+slots.get(e.id)}),label(e));
    for(const c of chips.children)c.setAttribute('aria-pressed',String(picked.includes(c.dataset.id)));
    side.replaceChildren(...l.length?[table(l.map(name),l.map(e=>k=>FACTS[k][2](e))),...CURVES.flatMap(([title,unit,of,zero])=>{const s=l.map(e=>({label:label(e),slot:slots.get(e.id),samples:of(e)})).filter(x=>x.samples.length>1);if(!s.length)return[];
      return[h('h2',{},title),h('p',{class:'legend small'},s.map(x=>h('span',{},h('i',{class:'mark s'+x.slot}),x.label))),...lines(s,{about:`${title} of ${s.length} rides over time`,zero,tell:(t,x)=>clock(t)+': '+x.map((y,i)=>y==null?null:`${s[i].label} ${Math.round(y)} ${unit}`).filter(Boolean).join('; ')})]})]:[h('p',{class:'soft'},'Choose one or more rides.')])};
  chips.append(...all.map(e=>h('button',{type:'button',class:'chip','data-id':e.id,onclick:()=>{picked=picked.includes(e.id)?picked.filter(x=>x!==e.id):[...picked,e.id].slice(-MOST);drawSide()}},`${label(e)}, ${e.training?e.name+', ':''}${Math.round(e.seconds/60)} min`)));
  const pick=h('select',{'aria-label':'Value',onchange:()=>{key=pick.value;drawTrend()}},Object.entries(FACTS).filter(([,f])=>all.some(e=>f[2](e)!=null)).map(([k,f])=>h('option',{value:k},f[0])));pick.value=key;
  drawTrend();drawSide();open('Compare rides',h('h2',{style:{marginTop:0}},'All rides'),pick,h('div',{style:{marginTop:'14px'}},trend),h('h2',{},'Side by side'),h('p',{class:'soft small'},`Choose up to ${MOST} rides. A fourth one replaces the first you chose.`),chips,h('div',{style:{marginTop:'16px'}},side))}
