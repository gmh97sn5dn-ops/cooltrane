/* The page of one session: time, intensity, what is in it, and Start. */
import {chooser} from './adapt.js';
import {energyOf} from './rules.js';
import {unlock} from './sound.js';
import * as db from './store.js';
import * as gh from './sync.js';
import {h,clock,pic,sure,about,state,nav,nameOf,ownVoice,HURTS,CAUTIONS} from './ui.js';
import {lib,past,bundle} from './catalog.js';
import {edit} from './build.js';
import {start} from './player.js';

export async function detail(s){
  await lib.catch(()=>{});let now=null;const listBox=h('div'),last=(await past()).find(e=>e.hurts);
  const sore=(last?.hurts||[]).filter(k=>CAUTIONS[k]),careBox=h('div');
  const draw=d=>{now=d;const p=d.plan,care=Object.values(d.session.positions).filter(q=>q.avoid?.some(a=>sore.includes(a)));
    careBox.replaceChildren(care.length?h('p',{class:'note'},`Last time you noted: ${sore.map(k=>HURTS[k].toLowerCase()).join(', ')}. Take care with ${care.map(nameOf).join(', ')}, or leave them out.`):'');
    listBox.replaceChildren(...p.blocks.map(b=>{const seen=new Set();return h('section',{},h('h2',{},b.title+(b.rounds>1?`, ${b.rounds} rounds`:'')),h('ul',{class:'list'},b.steps.filter(x=>x.round===1&&!seen.has(x.position)&&seen.add(x.position)).map(x=>{const q=d.session.positions[x.position];return h('li',{class:'pos'},pic(q),h('button',{class:'grow',type:'button',onclick:()=>about(q)},h('b',{},nameOf(q)),h('span',{class:'soft small'},clock(x.hold)+(x.side?' each side':'')))) })))}))};
  const ask=chooser(s,sore,draw);
  bundle(s).catch(()=>{}); // fetches the spoken names early, for positions the rules add
  const go=async()=>{unlock({voice:ownVoice(s)});const d=now;let r=d.session;try{r=await bundle(r)}catch{} // without the names it still runs
    start(r,d.total,energyOf(d.level),d.tune,{time:d.time,level:d.level})};
  return[h('button',{class:'link',type:'button',onclick:()=>{state.picked=null;nav.show()}},'‹ All sessions'),h('h1',{},s.name),s.note?h('p',{class:'soft',style:{marginTop:'6px'}},s.note):null,
    ask,
    careBox,
    h('button',{class:'btn main big',type:'button',style:{marginTop:'16px'},onclick:go},'Start'),listBox,
    h('div',{class:'row wrap',style:{marginTop:'22px'}},h('button',{class:'btn',type:'button',onclick:()=>edit(s)},s.own?'Edit':'Make my own version'),h('button',{class:'btn',type:'button',onclick:()=>share(s)},'Export file'),
      h('button',{class:'btn bad',type:'button',onclick:()=>sure(s.own?`Delete "${s.name}"?`:`Remove "${s.name}" from this device?`,s.own?'Delete':'Remove',async()=>{await db.del('sessions',s.id);if(s.own){gh.remember(s.id);gh.sync()}state.picked=null;nav.show()})},s.own?'Delete':'Remove'))].filter(Boolean)}
async function share(s){const{own,sha,synced,...f}=s,file=new File([JSON.stringify(f)],s.name.replace(/[^\p{L}\p{N}]+/gu,'-').toLowerCase()+'.json',{type:'application/json'});
  if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file]})}catch{}return}
  const a=h('a',{href:URL.createObjectURL(file),download:file.name});a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4)}

