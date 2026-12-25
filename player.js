import * as db from './store.js';
import * as snd from './sound.js';
import * as gh from './sync.js';
import {plan} from './plan.js';
import {$,h,ib,icon,toast,uid,clock,pic,svgURI,chips,open,dlg,state,nav,nameOf,spoken,ownVoice,HURTS,FEEL} from './ui.js';
import {CUES} from './catalog.js';

/* ---------- run: the player ---------- */
const pl=$('#player');let R=null,lock=null;
export const playing=()=>!!R;
const wake=async()=>{try{lock=await navigator.wakeLock?.request('screen')}catch{}};
/* The caller unlocks the sound first, directly in the tap. tune: see plan.js. asked: the two answers {time, level}, kept in the history. */
export function start(s,minutes,energy,tune,asked=null){
  const p=plan(s,minutes,energy,tune),steps=p.blocks.flatMap((b,bi)=>b.steps.map((x,i)=>({...x,block:bi,first:i===0})));
  R={s,p,asked,steps,i:0,phase:steps[0].transition?'prep':'hold',left:steps[0].transition||steps[0].hold,told:0,on:true,at:performance.now(),active:0,held:new Set(),begun:new Date().toISOString(),t0:Date.now(),marks:[],timer:setInterval(tick,200),el:{}};
  $('#toast').classList.remove('on');document.body.style.overflow='hidden';pl.hidden=false;wake();draw();announce()}
const muted=()=>!db.pref.get('voice',true);
/* A change without a pause is named a few seconds early, while the current position still runs. */
const EARLY=5;
function announce(i=R.i){R.told=i;const x=R.steps[i],p=R.s.positions[x.position],prev=R.steps[i-1];if(muted())return;snd.hush();
  if(prev&&!x.first&&prev.position===x.position&&prev.side&&x.side!==prev.side&&prev.round===x.round)return snd.say(CUES.switch,CUES[x.side]);
  const type=R.p.blocks[x.block].type,fresh=x.first&&(!prev||R.p.blocks[prev.block].type!==type); // several exercise blocks are announced once
  snd.say(fresh?CUES[type]:null,spoken(p),x.side?CUES[x.side]:null)}
function tick(){if(!R?.on)return;const now=performance.now(),d=Math.min((now-R.at)/1000,5);R.at=now;R.left-=d;R.active+=d;
  while(R&&R.left<=0){const over=R.left;advance();if(!R)return;R.left+=over}
  const n=R.steps[R.i+1];if(R.phase==='hold'&&n&&!n.transition&&R.told<=R.i&&R.left<=EARLY)announce(R.i+1);paint()}
function advance(){const x=R.steps[R.i];
  if(R.phase==='prep'){R.phase='hold';R.left=x.hold;if(!muted())snd.bell();draw();return}
  R.held.add(R.i);if(R.i===R.steps.length-1){if(!muted())snd.bell(3);finish(true);return}
  go(R.i+1,false)}
function go(i,byHand=true){const x=R.steps[i],told=R.told===i&&!byHand;R.i=i;R.phase=x.transition?'prep':'hold';R.left=x.transition||x.hold;R.at=performance.now();draw();if(!told)announce();else if(!muted())snd.bell()}
function toggle(on=!R.on){R.on=on;R.at=performance.now();if(on){snd.unlock({voice:ownVoice(R.s)});wake()}else{snd.hush();lock?.release?.().catch(()=>{});lock=null}draw()}
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(R?.on){toggle(false);R.auto=true}}else{if(R?.auto){R.auto=false;toast('Paused while the app was in the background.')}update()}});
function draw(){
  const x=R.steps[R.i];if(R.marks.at(-1)?.type!==R.p.blocks[x.block].type)R.marks.push({t:Math.round((Date.now()-R.t0)/1000),type:R.p.blocks[x.block].type});
  const p=R.s.positions[x.position],b=R.p.blocks[x.block],prep=R.phase==='prep',n=R.steps[R.i+1],hidden=db.pref.get('hideTime',false),E=R.el;
  const flip=!!x.side&&x.side!==(p.shows||'right');
  pl.className=(prep?'prep ':'')+(b.type==='close'&&!prep&&R.on?'dim':'');
  E.img=pic(p,'',0,flip);E.p=p;E.flip=flip;E.time=h('button',{class:'time'+(hidden?' off':''),type:'button','aria-label':hidden?'Show timer':'Hide timer',onclick:()=>{db.pref.set('hideTime',!hidden);draw()}});
  E.bars=R.p.blocks.map(b=>h('b'));const nx=n?R.s.positions[n.position]:null;
  pl.replaceChildren(h('div',{class:'row between'},ib('x','End session',leave),h('span',{class:'soft small'},b.title+(b.rounds>1?`, round ${x.round} of ${b.rounds}`:'')),h('button',{class:'icon',type:'button','aria-label':muted()?'Turn sound on':'Turn sound off',onclick:()=>{const m=muted();db.pref.set('voice',m);if(!m)snd.hush();draw()}},icon(muted()?'off':'on'))),
    h('div',{class:'prog','aria-hidden':'true'},R.p.blocks.map((b,i)=>h('i',{style:{flex:String(b.seconds)}},E.bars[i]))),
    h('div',{class:'stage'},E.img,h('div',{},h('span',{class:'state'},!R.on?'Paused':prep?'Get into position':x.side?(x.side==='right'?'Right side':'Left side'):p.kind==='rest'?(b.type==='warmup'&&!R.i?'Arrive and breathe':'Rest'):p.images.length>1?'Move with your breath':'Hold'),h('h1',{},nameOf(p)),h('p',{class:'soft small'},(p.sanskrit===p.name?'':p.sanskrit||'')+(prep&&x.side?', '+x.side+' side':'')),h('p',{class:'how'},p.how))),
    E.time,
    h('div',{},h('div',{class:'ctrl'},h('button',{type:'button','aria-label':'Previous position',onclick:()=>go(Math.max(0,R.i-1))},icon('prev')),h('button',{class:'play',type:'button','aria-label':R.on?'Pause':'Play',onclick:()=>toggle()},icon(R.on?'pause':'play')),h('button',{type:'button','aria-label':'Next position',onclick:()=>R.i<R.steps.length-1?go(R.i+1):leave()},icon('next'))),
      E.next=h('p',{class:'soft small',style:{marginTop:'12px',minHeight:'1.5em'}},nx?`Next: ${nameOf(nx)}${n.side?', '+n.side+' side':''}`:'This is the last one')));
  paint()}
function paint(){const E=R.el;E.next.classList.toggle('soon',R.on&&R.phase==='hold'&&R.left<=EARLY&&R.i<R.steps.length-1);const hidden=E.time.classList.contains('off'),t=hidden?'Show timer':clock(R.left);if(E.time.textContent!==t)E.time.textContent=t;
  if(E.p.images.length>1){const k=Math.floor((R.steps[R.i].hold-R.left)/4)%2&&R.phase==='hold'?1:0;if(E.k!==k||E.src!==E.img){E.k=k;E.src=E.img;E.img.src=svgURI(E.p.images[k])}}
  R.p.blocks.forEach((b,bi)=>{let done=0;R.steps.forEach((x,i)=>{if(x.block!==bi)return;const all=x.transition+x.hold;done+=i<R.i?all:i===R.i?(R.phase==='prep'?x.transition-R.left:all-R.left):0});E.bars[bi].style.width=Math.min(100,done/b.seconds*100)+'%'})}
function close(){clearInterval(R.timer);lock?.release?.().catch(()=>{});lock=null;pl.hidden=true;document.body.style.overflow='';R=null}
function leave(){const was=R.on;toggle(false);
  open('End this session?',h('p',{},`You have practised for ${Math.round(R.active/60)} min.`),h('div',{class:'row wrap',style:{marginTop:'18px'}},h('button',{class:'btn main',type:'button',onclick:()=>{dlg.close();toggle(true)}},'Continue'),h('button',{class:'btn',type:'button',onclick:()=>{dlg.close();finish(false)}},'End and save'),h('button',{class:'btn bad',type:'button',onclick:()=>{dlg.close();close();nav.show()}},'End without saving')))}
async function finish(complete){
  const{s,p,asked,steps,held,active,begun,marks,t0}=R,seen=[...new Set([...held].map(i=>steps[i].position))];if(complete&&!muted())snd.say(CUES.done);close();
  const e={id:uid(),session:s.id,name:s.name,discipline:'yoga',start:begun,updated:new Date().toISOString(),seconds:Math.round(active),planned:p.total,wall:Math.round((Date.now()-t0)/1000),marks,energy:p.energy,asked,complete,positions:seen.map(i=>({id:i,name:s.positions[i].name})),feel:null,hurts:null,note:''};
  try{await db.put('history',e)}catch(x){toast('Could not save this session: '+x.message)}
  ask(e,complete)}
export function ask(e,complete=e.complete,then=null){state.picked=null;const feel=new Set(e.feel==null?[]:[String(e.feel)]),hurts=new Set(e.hurts||[]),note=h('textarea',{value:e.note||''});let none=e.hurts?.length===0;
  const nb=h('button',{type:'button',class:'chip','aria-pressed':String(none),onclick:()=>{none=!none;nb.setAttribute('aria-pressed',String(none));if(none){hurts.clear();for(const c of area.children)c.setAttribute('aria-pressed','false')}}},'Nothing'),area=chips(HURTS,hurts,()=>{none=false;nb.setAttribute('aria-pressed','false')});
  open(e.name,h('p',{class:'soft'},`${complete?'Finished':'Ended early'}, ${Math.round(e.seconds/60)} min`),
    h('fieldset',{},h('legend',{},'How do you feel?'),chips(Object.fromEntries(FEEL.map((t,i)=>[String(i),t])),feel,null,true)),
    h('fieldset',{},h('legend',{},'What hurts?'),h('div',{class:'chips'},nb),area),h('label',{},'Note (optional)',note),
    h('button',{class:'btn main big',type:'button',style:{marginTop:'20px'},onclick:async()=>{Object.assign(e,{feel:feel.size?+[...feel][0]:null,hurts:hurts.size?[...hurts]:none?[]:null,note:note.value.trim(),updated:new Date().toISOString()});await db.put('history',e);dlg.close();gh.sync();await nav.show('past');then?.()}},'Save'))}
dlg.addEventListener('close',()=>{if(!R&&state.tab!=='build')nav.show();else if(R&&!R.on&&!pl.hidden)draw()});

