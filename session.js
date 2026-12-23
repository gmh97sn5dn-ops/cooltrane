/* The page of one session: time, intensity, what is in it, and Start. */
import {plan,MINUTES_MIN} from './plan.js';
import * as db from './store.js';
import * as gh from './sync.js';
import {h,clock,pic,seg,stepper,breakdown,sure,about,state,nav,HURTS,CAUTIONS,ENERGY} from './ui.js';
import {past} from './catalog.js';
import {edit} from './build.js';
import {start} from './player.js';

export async function detail(s){
  let minutes=s.minutes,energy=s.energy;const sum=h('div'),listBox=h('div'),last=(await past()).find(e=>e.hurts);
  const sore=(last?.hurts||[]).filter(k=>CAUTIONS[k]),care=[...new Set(s.blocks.flatMap(b=>b.items.map(i=>i.position)))].map(i=>s.positions[i]).filter(p=>p.avoid?.some(a=>sore.includes(a)));
  const draw=()=>{const p=plan(s,minutes,energy);sum.replaceChildren(...breakdown(p),p.tight?h('p',{class:'note'},'That is a lot of positions for this time, so the holds are very short. Add time or take some positions out.'):'');
    listBox.replaceChildren(...p.blocks.map(b=>{const seen=new Set();return h('section',{},h('h2',{},b.title+(b.rounds>1?`, ${b.rounds} rounds`:'')),h('ul',{class:'list'},b.steps.filter(x=>x.round===1&&!seen.has(x.position)&&seen.add(x.position)).map(x=>{const q=s.positions[x.position];return h('li',{class:'pos'},pic(q),h('button',{class:'grow',type:'button',onclick:()=>about(q)},h('b',{},q.name),h('span',{class:'soft small'},clock(x.hold)+(x.side?' each side':'')))) })))}))};
  draw();
  return[h('button',{class:'link',type:'button',onclick:()=>{state.picked=null;nav.show()}},'‹ All sessions'),h('h1',{},s.name),s.note?h('p',{class:'soft',style:{marginTop:'6px'}},s.note):null,
    h('div',{class:'panel'},h('div',{class:'row between wrap'},h('h3',{},'Time'),stepper(minutes,{min:MINUTES_MIN,max:120,by:5,show:v=>v+' min',label:'Total time'},v=>{minutes=v;draw()})),
      h('h3',{style:{margin:'14px 0 8px'}},'Your energy'),seg(ENERGY,energy,v=>{energy=v;draw()},'Energy'),sum),
    care.length?h('p',{class:'note'},`Last time you noted: ${sore.map(k=>HURTS[k].toLowerCase()).join(', ')}. Take care with ${care.map(p=>p.name).join(', ')}, or leave them out.`):null,
    h('button',{class:'btn main big',type:'button',style:{marginTop:'16px'},onclick:()=>start(s,minutes,energy)},'Start'),listBox,
    h('div',{class:'row wrap',style:{marginTop:'22px'}},h('button',{class:'btn',type:'button',onclick:()=>edit(s)},s.own?'Edit':'Make my own version'),h('button',{class:'btn',type:'button',onclick:()=>share(s)},'Export file'),
      h('button',{class:'btn bad',type:'button',onclick:()=>sure(s.own?`Delete "${s.name}"?`:`Remove "${s.name}" from this device?`,s.own?'Delete':'Remove',async()=>{await db.del('sessions',s.id);if(s.own){gh.remember(s.id);gh.sync()}state.picked=null;nav.show()})},s.own?'Delete':'Remove'))].filter(Boolean)}
async function share(s){const{own,sha,synced,...f}=s,file=new File([JSON.stringify(f)],s.name.replace(/[^\p{L}\p{N}]+/gu,'-').toLowerCase()+'.json',{type:'application/json'});
  if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file]})}catch{}return}
  const a=h('a',{href:URL.createObjectURL(file),download:file.name});a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4)}

