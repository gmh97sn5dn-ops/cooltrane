/* The two questions before a session: how much time, and how strong. Shows at once what the rules in rules.js make of the answers. */
import {plan} from './plan.js';
import {transition} from './body.js';
import {suggestWarmup} from './warmup.js';
import {h,breakdown,nameOf} from './ui.js';
import {LIB} from './catalog.js';
import {pref} from './store.js';
import {clean,decide,timeOf,levelOf,energyOf} from './rules.js';
export const LEVELS=['Breathe and stretch','Gentle','Balanced','Strong','Full power'];
const and=l=>l.length<2?l.join(''):l.slice(0,-1).join(', ')+' and '+l.at(-1);

/* The table from the console, if someone changed it on this device. */
export const ownRules={get:()=>pref.get('rules',null),set:r=>pref.set('rules',r)};
const rough=(a,b)=>transition(a,b).steps;
/* Everything needed to run a session for the given answers. */
export function adapt(session,time,level,o={}){const d=decide(session,time,level,{lib:LIB,rough,suggest:items=>suggestWarmup(items,LIB),...o,rules:clean(o.rules)});return{...d,plan:plan(d.session,d.total,energyOf(d.level),d.tune)}}

/* What the rules did, in sentences. */
export function explain(d,before){
  const out=[],name=id=>{const p=d.session.positions[id]||LIB[id]||before.positions[id];return p?nameOf(p):id},c=d.change;
  if(d.level<d.asked)out.push(`${d.chosen} minutes leave little time to warm up, so the intensity stops at "${LEVELS[d.level-1]}".`);
  if(d.rest>20)out.push(`Savasana is ${d.rest} minutes, because the extra time goes into rest.`);
  if(c.core){const p=c.core.positions.map(k=>name(k).toLowerCase());out.push(`Core set: ${c.core.sets} times ${c.core.hold} seconds of ${and(p)}.`)}
  if(c.swapped.length)out.push(`Swapped for something gentler: ${c.swapped.map(([a,b])=>`${name(b)} instead of ${name(a)}`).join(', ')}.`);
  if(c.removed.length)out.push(`Left out as too strong: ${c.removed.map(name).join(', ')}.`);
  if(c.added.length)out.push(`Added: ${c.added.map(name).join(', ')}.`);
  if(c.warmed.length)out.push(`Added to the warm-up: ${c.warmed.map(name).join(', ')}.`);
  return out}

/* sore: what hurt last time. on(d) is called with the adapted session after every change. */
export function chooser(session,sore,on){
  let time=timeOf(session.minutes,clean(ownRules.get())),level=levelOf(session.energy),fixed=false,keepTime=false;
  const R=clean(ownRules.get()),info=h('div',{'aria-live':'polite'});
  const slider=(title,val,text,set)=>{const o=h('output',{},text(val)),i=h('input',{type:'range',min:1,max:5,step:1,value:val,'aria-label':title,'aria-valuetext':text(val),oninput:()=>{o.textContent=text(+i.value);i.setAttribute('aria-valuetext',text(+i.value));set(+i.value);draw()}});i.value=val;
    return h('div',{class:'ask'},h('div',{class:'row between'},h('h3',{},title),o),i,h('div',{class:'dots','aria-hidden':'true'},[1,2,3,4,5].map(()=>h('i'))))};
  function draw(){const d=adapt(session,time,level,{rules:R,sore,fixed,keepTime}),c=d.change,changed=c.swapped.length+c.removed.length+c.added.length+c.warmed.length+(c.core?1:0);
    info.replaceChildren(...breakdown(d.plan),
      d.couldAdd?h('p',{class:'note row between wrap'},h('span',{class:'grow'},d.longer?`Runs ${d.total} minutes, ${d.longer} more than you chose, so that the strong part fits.`:`Kept to ${d.total} minutes.`),h('button',{class:'link',type:'button',onclick:()=>{keepTime=!keepTime;draw()}},d.longer?`Keep to ${d.chosen}`:`Allow ${d.couldAdd} more`)):'',
      h('ul',{class:'why'},explain(d,session).map(t=>h('li',{},t))),
      d.plan.tight?h('p',{class:'note'},'That is a lot of positions for this time, so the holds are very short. Add time or take some positions out.'):'',
      changed||fixed?h('button',{class:'link',type:'button',onclick:()=>{fixed=!fixed;draw()}},fixed?'Let the positions change with the intensity':'Keep the positions of this session'):'');
    on(d)}
  const el=h('div',{class:'panel'},slider('How much time?',time,v=>R.minutes[v-1]+' min',v=>{time=v;keepTime=false}),slider('How strong?',level,v=>LEVELS[v-1],v=>level=v),info);
  draw();return el}
