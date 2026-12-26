import * as db from './store.js';
import * as gh from './sync.js';
import {readTraining,match} from './import.js';
import {$,h,toast,load,pic,head,open,sure,sessItem,face,nameOf,about,view,dlg,day,state,nav,HURTS,ENERGY,FEEL} from './ui.js';
import {LIB,lib,check,fresh,mine,past} from './catalog.js';
import {buildTab} from './build.js';
import {ask,playing} from './player.js';
import {detail} from './session.js';
import {settingsTab} from './settings.js';
import {linksTab} from './connections.js';
import {bikeTab,riding} from './bike.js';
import {chart} from './chart.js';
import {heartBands,zoneTimes} from './coach.js';
import {summary,compareButton} from './rides.js';
import {LEVELS} from './adapt.js';
import {rulesConsole} from './console.js';


about.lib=LIB;
/* ---------- tabs ---------- */
const inMenu=t=>['past','build','me','links'].includes(t);
async function show(t=state.tab){const mark=(b,on)=>on?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current');state.tab=t;for(const b of $('#tabs').children)mark(b,b.dataset.tab?b.dataset.tab===t:inMenu(t));for(const b of $('#menu').querySelectorAll('[data-tab]'))mark(b,b.dataset.tab===t);
  let el;try{el=await({build:buildTab,run:runTab,past:pastTab,bike:bikeTab,me:settingsTab,links:linksTab})[t]()}catch(e){if(state.tab===t)window.trouble?.(e);return}if(state.tab===t){view.replaceChildren(...[el].flat());scrollTo(0,0)}}
nav.show=show;
const menu=$('#menu'),go=e=>{const t=e.target.closest('[data-tab]')?.dataset.tab;if(t){menu.close();state.picked=null;nav.show(t)}};
$('#tabs').addEventListener('click',go);$('#more').addEventListener('click',()=>menu.showModal());
menu.addEventListener('click',e=>{if(e.target===menu)menu.close();else go(e)}); // a tap beside the menu closes it

/* ---------- run: choose ---------- */
const fetchPreset=async s=>{const f={...check(await load('sessions/'+s.file)),own:false};await db.put('sessions',f);return f};
async function runTab(){
  if(state.picked)return detail(state.picked);
  const own=await mine(),hist=await past(),have=new Set(own.map(s=>s.id)),out=[h('p',{class:'brand'},'Cooltrane'),head('Choose a session')];
  if(hist[0])out.push(h('p',{class:'soft',style:{marginTop:'6px'}},`Last time: ${hist[0].name}, ${day(hist[0].start).toLowerCase()}, ${Math.round(hist[0].seconds/60)} min`+(hist[0].hurts?.length?`. You noted: ${hist[0].hurts.map(k=>HURTS[k]?.toLowerCase()).join(', ')}.`:'.')));
  if(own.length)out.push(h('h2',{},'On this device'),h('ul',{class:'list'},own.map(s=>sessItem(s,`${s.minutes} min, ${ENERGY[s.energy].toLowerCase()} energy${s.own?'':', from the repository'}`,()=>{state.picked=s;nav.show()},face(s)))));
  const box=h('div',{},h('h2',{},'Session repository'),h('p',{class:'soft'},'Loading …'));out.push(box);
  load('sessions/index.json').then(async j=>{await lib;
    // presets on this device follow the repository when it has a newer edition
    const old=j.sessions.filter(s=>own.some(o=>o.id===s.id&&!o.own&&o.rev!==s.rev));if(old.length&&(await Promise.allSettled(old.map(fetchPreset))).some(r=>r.status==='fulfilled')&&state.tab==='run'&&!state.picked&&!playing()&&!dlg.open&&!state.fetched){state.fetched=true;return nav.show()}
    const rest=j.sessions.filter(s=>!have.has(s.id));
    box.replaceChildren(h('h2',{},'Session repository'),rest.length?h('ul',{class:'list'},rest.map(s=>sessItem(s,`${s.minutes} min. ${s.note} (${Math.round(s.bytes/1024)} KB)`,async e=>{const b=e.currentTarget;b.disabled=true;
      try{const f=await fetchPreset(s);navigator.storage?.persist?.();state.picked=f;toast('Saved on this device. It works offline now.');nav.show()}catch{b.disabled=false;toast('Could not download it. Are you online?')}},LIB[s.positions[Math.min(4,s.positions.length-1)]]))):h('p',{class:'soft'},'You have them all on this device.'))}).catch(()=>box.replaceChildren(h('h2',{},'Session repository'),h('p',{class:'soft'},'You are offline. Your saved sessions still work.')));
  return out}
/* ---------- history ---------- */
async function pastTab(){const l=await past(),both=await compareButton();const imp=importer(l);if(!l.length)return[head('Past sessions'),h('p',{class:'soft',style:{margin:'12px 0 16px'}},'Your finished sessions will show up here, with how you felt and what hurt.'),imp];
  const week=l.filter(e=>Date.now()-new Date(e.start)<7*864e5),min=Math.round(week.reduce((s,e)=>s+e.seconds,0)/60);
  return[head('Past sessions'),h('p',{class:'soft',style:{margin:'6px 0 16px'}},week.length?`Last 7 days: ${week.length} session${week.length===1?'':'s'}, ${min} min`:'No session in the last 7 days'),
    both?h('div',{style:{marginBottom:'16px'}},both):'',h('ul',{class:'list'},l.map(e=>h('li',{},h('button',{class:'sess',type:'button',style:{paddingLeft:'16px'},onclick:()=>entry(e)},h('span',{class:'grow'},h('b',{},e.name),h('span',{class:'soft small'},`${day(e.start)}, ${Math.round(e.seconds/60)} min${e.complete?'':', ended early'}`),h('span',{style:{display:'block'}},e.feel!=null?h('span',{class:'tag'},FEEL[e.feel]):null,(e.hurts||[]).map(k=>h('span',{class:'tag care'},HURTS[k]||k)),e.ride?[(e.ride.distance/1000).toFixed(1)+' km',e.ride.avg.power!=null?e.ride.avg.power+' W':null].filter(Boolean).map(t=>h('span',{class:'tag'},t)):null,e.heart?.avg?h('span',{class:'tag'},`${e.heart.avg} bpm`):null)))))),h('div',{style:{marginTop:'18px'}},imp)]}
/* Heart rate or another training, from a file. If it ran at the same time as a session here, it is added to that session. */
function importer(list){const file=h('input',{type:'file',accept:'.tcx,.csv,.gpx',multiple:true,hidden:true,onchange:async()=>{let last=null,n=0;
    for(const f of file.files){try{const t=readTraining(await f.text()),e=match(t,list),heart={from:f.name.slice(0,80),...t},now=new Date().toISOString();
      last=e?{...e,heart,updated:now}:{id:'training-'+Date.parse(t.start)/1000,name:t.sport,discipline:'training',start:t.start,seconds:t.seconds,complete:true,positions:[],feel:null,hurts:null,note:'',...(await db.get('history','training-'+Date.parse(t.start)/1000)),heart,updated:now};
      await db.put('history',last);n++}catch(x){toast(/\.(zip|fit)$/i.test(f.name)?'Please export as TCX or CSV, not FIT or a zip package.':x.message)}}
    if(n){gh.sync();await nav.show();if(n===1)entry(last);toast(n>1?`${n} trainings added.`:last.session||last.ride?'Heart rate added to this session.':'Training added.')}}});
  return h('div',{},h('button',{class:'btn',type:'button',onclick:()=>file.click()},'Import from Polar'),file,h('p',{class:'soft small',style:{marginTop:'8px'}},'In Polar Flow on the web, open the training in your diary and choose Export, then TCX. Works for heart rate and for other trainings.'))}
/* Where the session's blocks lie on the time axis of the heart rate file */
function parts(e){if(!e.marks?.length||!e.heart)return[];const off=(Date.parse(e.start)-Date.parse(e.heart.start))/1000,end=off+(e.wall||e.seconds);
  return e.marks.map((m,i)=>{const from=off+m.t,to=i+1<e.marks.length?off+e.marks[i+1].t:end,s=e.heart.samples.filter(x=>x[0]>=from&&x[0]<to);return{type:m.type,from,to,avg:s.length?Math.round(s.reduce((a,x)=>a+x[1],0)/s.length):null}})}
function heart(e){const H=e.heart;if(!H)return null;const p=parts(e),S=H.samples,short={warmup:'Warm-up',practice:'Exercise',close:'Savasana'};
  const facts=[['Average',H.avg],['Highest',H.max],...p.filter(x=>x.avg).map(x=>[short[x.type],x.avg])].filter(x=>x[1]);
  const out=[h('h2',{},'Heart rate'),facts.length?h('dl',{class:'facts'},facts.map(([k,v])=>h('div',{},h('dt',{},k),h('dd',{},v,h('small',{},' bpm'))))):h('p',{},'This file has no heart rate.')];
  if(S.length>4)out.push(...chart(S,{unit:'bpm',about:`Heart rate over time, average ${H.avg}, highest ${H.max}`,blocks:p.map(b=>({...b,label:short[b.type]})),bands:heartBands()}),zoneTimes(S)||'');
  if(H.calories)out.push(h('p',{class:'soft small'},`${H.calories} kcal, as counted by your watch`));return out}
function entry(e){const yoga=!!e.session;open(e.name,h('p',{class:'soft'},`${new Date(e.start).toLocaleString([],{dateStyle:'full',timeStyle:'short'})}`),h('p',{style:{marginTop:'8px'}},yoga?`${Math.round(e.seconds/60)} of ${Math.round(e.planned/60)} min, ${e.asked?LEVELS[e.asked.level-1]?.toLowerCase():ENERGY[e.energy].toLowerCase()+' energy'}`+(e.complete?'':', ended early'):`${Math.round(e.seconds/60)} min`+(e.ride?' on the bike':', imported')),
  summary(e),heart(e),h('h2',{},'How you felt'),h('p',{},e.feel!=null?FEEL[e.feel]:'Not answered'),h('h2',{},'What hurt'),h('p',{},e.hurts?e.hurts.length?e.hurts.map(k=>HURTS[k]).join(', '):'Nothing':'Not answered'),e.note?[h('h2',{},'Note'),h('p',{},e.note)]:null,
  yoga?[h('h2',{},'Positions'),h('p',{},e.positions.map(nameOf).join(', ')||'None finished')]:null,
  h('div',{class:'row wrap',style:{marginTop:'22px'}},yoga?h('button',{class:'btn main',type:'button',onclick:async()=>{const s=await db.get('sessions',e.session);if(!s){toast('This session is no longer on this device.');return}state.picked=fresh(s);state.tab='run';dlg.close()}},'Do it again'):null,h('button',{class:'btn',type:'button',onclick:()=>ask(e)},yoga?'Change answers':'Add how you felt'),
    h('button',{class:'btn bad',type:'button',onclick:()=>sure('Delete this entry?','Delete',async()=>{await db.del('history',e.id);gh.remember(e.id);gh.sync();nav.show()})},'Delete')))}

document.addEventListener('names',()=>gh.sync());
document.addEventListener('entry',e=>entry(e.detail)); // someone asks to open this entry

/* ---------- offline and updates ---------- */
let reg=null;const update=()=>reg?.update().catch(()=>{});
if('serviceWorker'in navigator){const offer=w=>{if(!navigator.serviceWorker.controller)return;const b=$('#banner');b.replaceChildren('A new version is ready.',h('button',{class:'btn',type:'button',onclick:()=>{if(playing()||riding())return toast('Finish your session first.');w.postMessage('update')}},'Update now'));b.hidden=false};
  let had=!!navigator.serviceWorker.controller;navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had)location.reload();had=true});
  navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>{reg=r;if(r.waiting)offer(r.waiting);r.addEventListener('updatefound',()=>{const w=r.installing;w.addEventListener('statechange',()=>{if(w.state==='installed')offer(w)})})}).catch(()=>{})}
addEventListener('online',()=>gh.sync());
addEventListener('hashchange',()=>{if(location.hash==='#bike'&&!playing()&&!state.draft)nav.show('bike')});
await nav.show(location.hash==='#bike'?'bike':'run');if(location.hash==='#console')rulesConsole();lib.catch(()=>toast('The positions could not be loaded.'));gh.sync()?.then(()=>{if(gh.cloud()&&!playing()&&!state.draft&&!dlg.open&&!state.picked&&!['bike','me','links'].includes(state.tab))nav.show()});
