import * as db from './store.js';
import * as gh from './sync.js';
import {plan,MINUTES_MIN} from './plan.js';
import {$,h,toast,uid,pic,seg,stepper,chips,breakdown,head,open,sessItem,about,face,nameOf,state,nav,AREAS,CAUTIONS,EFFORT,ENERGY,BLOCK} from './ui.js';
import {prepSpace} from './builder.js';
import {LIB,lib,bundle,check,mine} from './catalog.js';

/* ---------- build ---------- */
const blank=()=>({id:uid(),name:'',note:'',minutes:45,energy:'medium',own:true,blocks:[{type:'warmup',items:[]},{type:'practice',items:[]},{type:'close',items:[{position:'savasana',seconds:1200}]}],positions:{}});
export function edit(s){state.draft=structuredClone(s);if(!s.own){state.draft.id=uid();state.draft.name=s.name+' (mine)';state.draft.own=true;delete state.draft.sha;delete state.draft.synced}state.picked=null;nav.show('build')}
export async function buildTab(){await lib;
  if(state.draft)return editor();
  const own=(await mine()).filter(s=>s.own),file=h('input',{type:'file',accept:'.json,application/json',hidden:true,onchange:async()=>{try{const s=check(JSON.parse(await file.files[0].text())),old=await db.get('sessions',s.id);if(old)s.id=uid();await db.put('sessions',{...s,own:true,updated:new Date().toISOString()});toast('Session added.');gh.sync();nav.show()}catch(e){toast(e instanceof SyntaxError?'This file could not be read.':e.message)}}});
  return[head('Build a session'),h('p',{class:'soft',style:{margin:'6px 0 16px'}},'Every session has a warm-up, exercise and savasana. You choose the positions, the app works out the timing.'),
    h('button',{class:'btn main big',type:'button',onclick:()=>{state.draft=blank();nav.show()}},'New session'),
    own.length?[h('h2',{},'Your sessions'),h('ul',{class:'list'},own.map(s=>sessItem(s,'Tap to edit',()=>edit(s),face(s))))]:null,
    h('div',{class:'row wrap',style:{marginTop:'18px'}},h('button',{class:'btn',type:'button',onclick:()=>picker(null)},'Browse positions'),h('button',{class:'btn',type:'button',onclick:()=>file.click()},'Import file'),file)].flat().filter(Boolean)}
const P=id=>LIB[id]||state.draft?.positions[id];
export function editor(){
  const d=state.draft,sum=h('div'),name=h('input',{value:d.name,maxlength:80,placeholder:'For example: Slow Sunday',oninput:()=>d.name=name.value}),note=h('input',{value:d.note||'',maxlength:200,oninput:()=>d.note=note.value});
  const ready=()=>d.blocks.every(b=>b.items.length);
  const total=()=>{if(!ready()){sum.replaceChildren(h('p',{class:'soft',style:{marginTop:'12px'}},'Add at least one position to each block to see the timing.'));return}
    const p=plan({...d,positions:Object.fromEntries(d.blocks.flatMap(b=>b.items.map(i=>[i.position,P(i.position)])))},d.minutes,d.energy);sum.replaceChildren(...breakdown(p),p.tight?h('p',{class:'note'},'That is a lot of positions for this time, so the holds are very short.'):'')};
  const save=async()=>{if(!d.name.trim()){toast('Give the session a name.');name.focus();return}if(!ready()){toast('Each block needs at least one position.');return}
    try{const s=await bundle({...d,name:d.name.trim(),updated:new Date().toISOString()});await db.put('sessions',s);navigator.storage?.persist?.();state.draft=null;state.picked=s;toast('Saved on this device.');gh.sync();nav.show('run')}catch(e){toast('Could not save: '+e.message)}};
  const when=h('span',{class:'soft'}),label=()=>when.textContent=`${d.minutes} min, ${ENERGY[d.energy].toLowerCase()} energy`;label();
  return[h('div',{class:'row between'},h('button',{class:'link',type:'button',onclick:()=>{state.draft=null;nav.show()}},'‹ Cancel'),h('button',{class:'btn main',type:'button',onclick:save},'Save session')),
    h('label',{style:{marginTop:'6px'}},'Name',name),
    h('details',{class:'panel'},h('summary',{},h('b',{},'Time and energy '),when),h('div',{class:'row between wrap',style:{marginTop:'12px'}},h('h3',{},'Usual time'),stepper(d.minutes,{min:MINUTES_MIN,max:120,by:5,show:v=>v+' min',label:'Total time'},v=>{d.minutes=v;label();total()})),h('h3',{style:{margin:'14px 0 8px'}},'Usual energy'),seg(ENERGY,d.energy,v=>{d.energy=v;label();total()},'Energy'),
      h('label',{},'Note (optional)',note),h('p',{class:'soft small',style:{marginTop:'14px'}},'The hold times set the proportions. The app stretches or shrinks them to fit your time and energy.')),
    sum,prepSpace(d,P,{search:picker,changed:total})]}

const filt={helps:new Set(),sore:new Set(),effort:new Set(),q:''};
async function picker(block,add){await lib;const list=h('ul',{class:'list',style:{marginTop:'14px'}}),count=h('p',{class:'soft small',style:{marginTop:'14px'}});
  const draw=()=>{const q=filt.q.toLowerCase(),r=Object.values(LIB).filter(p=>(!block||p.blocks.includes(block.type)||q)&&(!q||(nameOf(p)+' '+p.name+' '+p.sanskrit).toLowerCase().includes(q))&&(!filt.helps.size||p.helps.some(k=>filt.helps.has(k)))&&!p.avoid.some(k=>filt.sore.has(k))&&(!filt.effort.size||filt.effort.has(String(p.effort))));
    count.textContent=r.length?`${r.length} position${r.length===1?'':'s'}`:'Nothing fits. Take a filter off.';
    list.replaceChildren(...r.map(p=>h('li',{class:'pos'},pic(p),h('button',{class:'grow',type:'button',onclick:()=>{about(p);$('#dlg .head').prepend(h('button',{class:'btn',type:'button',onclick:()=>picker(block,add)},'Back'))}},h('b',{},nameOf(p)),h('span',{class:'soft small'},p.helps.slice(0,3).map(k=>AREAS[k]).join(', ')+'. '+EFFORT[p.effort])),
      block?h('button',{class:'btn',type:'button','aria-label':'Add '+nameOf(p),onclick:e=>{add(p);e.currentTarget.textContent='Added'}},'Add'):null)))};
  open(block?'Add to '+BLOCK[block.type].toLowerCase():'Positions',h('input',{type:'search',value:filt.q,placeholder:'Search by name','aria-label':'Search',oninput:e=>{filt.q=e.target.value;draw()}}),
    h('h3',{style:{marginTop:'16px'}},'I want to work on'),chips(AREAS,filt.helps,draw),h('h3',{style:{marginTop:'16px'}},'Leave out if this is sore or a concern'),chips(CAUTIONS,filt.sore,draw),h('h3',{style:{marginTop:'16px'}},'Strength'),chips(EFFORT,filt.effort,draw),count,list);draw()}

