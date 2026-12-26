/* Hidden console: change the rule table and see at once what it does to all 25 answers. Changes apply on this device only. */
import {RULES,LIMITS,clean,range} from './rules.js';
import {adapt,explain,ownRules,LEVELS} from './adapt.js';
import {h,open,breakdown,clock,toast,load,chips,nameOf,CAUTIONS} from './ui.js';
import {LIB,lib,mine,check} from './catalog.js';
/* key, title, unit, step, factor for showing it */
const GROUPS=[
 ['By time',i=>['1','2','3','4','5'][i],[['minutes','Length','min',5,1],['longer','May run longer when strong','min',5,1],['maxLevel','Strongest intensity allowed','1 to 5',1,1]]],
 ['By intensity: time',i=>['1','2','3','4','5'][i],[['warm','Warm-up','min',.5,1],['want','Exercise it asks for','min',5,1],['restShare','Spare time that goes to savasana','%',5,100],['restMax','Longest savasana','min',5,1]]],
 ['By intensity: strength',i=>['1','2','3','4','5'][i],[['maxLoad','Hardest position allowed','1 to 5',1,1],['strength','Strength holds, 0 leaves them out','%',10,100],['strongMax','Longest strength hold','sec',5,1],['softMax','Longest stretch hold','sec',10,1],['strongShare','Least share of strength work','%',5,100],['coreSets','Rounds of plank and reverse plank','rounds',1,1],['coreHold','Seconds per plank','sec',5,1]]],
];
const round=x=>Math.round(x*100)/100;
/* Opens from the version number in Personal settings, or with #console in the address. */
export async function rulesConsole(){await lib.catch(()=>{});const list=await mine(),have=new Set(list.map(s=>s.id));
  try{for(const s of (await load('sessions/index.json')).sessions)if(!have.has(s.id))list.push(check(await load('sessions/'+s.file)))}catch{} // offline: only the saved ones
  if(!list.length)return toast('Save a session first, then there is something to try the rules on.');
  open('Session rules',view(list))}
function view(sessions){
  let R=clean(ownRules.get()),s=sessions[0],at=[3,3];const grid=h('div',{class:'grid25'}),out=h('div'),table=h('div'),sore=new Set();
  const run=(t,l)=>adapt(s,t,l,{rules:R,sore:[...sore]});
  const changed=()=>{const own=Object.entries(R).filter(([k,v])=>String(v)!==String(RULES[k]));ownRules.set(own.length?Object.fromEntries(own):null);draw()};
  function draw(){
    grid.replaceChildren(h('span'),...[1,2,3,4,5].map(t=>h('b',{class:'small'},round(R.minutes[t-1])+' min')),...[5,4,3,2,1].flatMap(l=>[h('b',{class:'small'},LEVELS[l-1]),...[1,2,3,4,5].map(t=>{const d=run(t,l),on=at[0]===t&&at[1]===l,m=k=>d.plan.blocks.filter(b=>b.type===k).reduce((a,b)=>a+b.seconds,0);
      return h('button',{type:'button','aria-pressed':String(on),'aria-label':`${R.minutes[t-1]} minutes, ${LEVELS[l-1]}: runs ${d.total} minutes`,onclick:()=>{at=[t,l];draw()}},h('span',{},round(d.total)+(d.longer?'+':'')+(d.level<l?'!':'')),h('span',{class:'mini'},['warmup','practice','close'].map(k=>h('i',{class:k,style:{flex:String(m(k))}}))))})]));
    const d=run(...at);
    out.replaceChildren(h('h2',{},`${round(d.chosen)} min, ${LEVELS[at[1]-1]}`),...breakdown(d.plan),h('ul',{class:'why'},(d.longer?[`Runs ${d.longer} minutes longer than chosen.`]:[]).concat(explain(d,s)).map(t=>h('li',{},t))),
      ...d.plan.blocks.map(b=>h('p',{class:'small',style:{marginTop:'8px'}},h('b',{},b.title+(b.rounds>1?`, ${b.rounds} rounds`:'')+(b.tight?', tight':'')+': '),b.steps.filter(x=>x.round===1&&x.side!=='left').map(x=>`${nameOf(d.session.positions[x.position])} ${clock(x.hold)}${x.side?' each side':''}`).join(', '))))}
  const form=()=>table.replaceChildren(...GROUPS.map(([title,col,rows])=>h('section',{},h('h2',{},title),rows.map(([k,label,unit,step,f])=>{const[lo,hi]=range(k);
    return h('div',{class:'rule'},h('div',{class:'small'},h('b',{},label),h('span',{class:'soft'},`, ${unit}`)),h('div',{class:'five'},R[k].map((v,i)=>{const e=h('input',{type:'number',inputmode:'decimal',min:lo*f,max:hi*f,step,value:round(v*f),class:v===RULES[k][i]?null:'mine','aria-label':`${label}, step ${col(i)}`,onchange:()=>{const x=e.value===''?RULES[k][i]:+e.value/f,next={...R,[k]:R[k].map((y,j)=>j===i?x:y)};R=clean(next);e.value=round(R[k][i]*f);e.classList.toggle('mine',R[k][i]!==RULES[k][i]);changed()}});return e})))}))));
  const pick=h('select',{'aria-label':'Session to try',onchange:()=>{s=sessions[+pick.value];draw()}},sessions.map((x,i)=>h('option',{value:i},x.name)));
  const paste=h('textarea',{'aria-label':'Table as text',placeholder:'Paste a table here'});
  draw();form();
  return[h('p',{class:'soft'},'Each cell is one pair of answers. "+" runs longer than chosen, "!" is held at a lower intensity. Tap a cell to see the session.'),h('label',{},'Try it with',pick),h('h3',{style:{marginTop:'14px'}},'Sore last time'),chips(CAUTIONS,sore,draw),grid,out,
    h('h2',{},'The rules'),h('p',{class:'soft small'},`Changes count at once, on this device only. Five values per rule, from step 1 to step 5. Always kept: warm-up ${LIMITS.warmMin} to ${LIMITS.warmMax} min, exercise at least ${LIMITS.practiceMin}, savasana at least ${LIMITS.restMin}, ${LIMITS.totalMin} to ${LIMITS.totalMax} min in all.`),table,
    h('div',{class:'row wrap',style:{marginTop:'18px'}},h('button',{class:'btn bad',type:'button',onclick:()=>{R=clean(null);changed();form();toast('Back to the original rules.')}},'Reset'),h('button',{class:'btn',type:'button',onclick:async()=>{const t=JSON.stringify(R);paste.value=t;try{await navigator.clipboard.writeText(t);toast('Copied.')}catch{paste.select();toast('Copy the text from the field.')}}},'Copy table'),
      h('button',{class:'btn',type:'button',onclick:()=>{try{const j=JSON.parse(paste.value);if(!j||typeof j!=='object'||!Object.keys(RULES).some(k=>Array.isArray(j[k])))throw 0;R=clean(j);changed();form();toast('Table loaded.')}catch{toast('This is not a rule table.')}}},'Load table')),paste].flat().filter(Boolean)}
