import {plan,MINUTES_MIN} from './plan.js';
import * as db from './store.js';
import * as snd from './sound.js';
import * as gh from './sync.js';
import {readTraining,match} from './import.js';
export const VERSION='0.2.1';

/* ---------- small helpers ---------- */
const $=s=>document.querySelector(s), view=$('#view'), dlg=$('#dlg'), PV=window.__PREVIEW;
function h(tag,props,...kids){const e=tag==='svg'?null:document.createElement(tag);
  for(const[k,v]of Object.entries(props||{})){if(v==null||v===false)continue;if(k.startsWith('on'))e.addEventListener(k.slice(2),v);else if(k==='value')e.value=v;else if(k==='style')Object.assign(e.style,v);else e.setAttribute(k,v===true?'':v)}
  for(const c of kids.flat(9))if(c!=null&&c!==false)e.append(c);return e}
const ICON={up:'M6 15l6-6 6 6',down:'M6 9l6 6 6-6',x:'M6 6l12 12M18 6L6 18',play:'M7 4.5v15l12-7.5z',pause:'M8 5v14M16 5v14',next:'M6 5l9 7-9 7zM19 5v14',prev:'M18 5l-9 7 9 7zM5 5v14',gear:'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5',on:'M4 9.500v5h3.500L12 19V5L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11',off:'M4 9.500v5h3.500L12 19V5L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5',info:'M12 11v5M12 7.500v.1M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z'};
function icon(n){const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');const p=document.createElementNS('http://www.w3.org/2000/svg','path');p.setAttribute('d',ICON[n]);s.append(p);return s}
const ib=(n,label,onclick,x={})=>h('button',{class:'icon',type:'button','aria-label':label,title:label,onclick,...x},icon(n));
let toastT;function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>e.classList.remove('on'),3800)}
const uid=()=>Array.from(crypto.getRandomValues(new Uint8Array(8)),b=>b.toString(16).padStart(2,'0')).join('');
const clock=s=>{s=Math.max(0,Math.ceil(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
const load=async(f,o)=>{if(PV?.[f])return PV[f];const r=await fetch(f,o);if(!r.ok)throw Error(f+' '+r.status);return r.json()};
const svgURI=s=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(s);
const pic=(p,cls='pic',i=0,flip=false)=>h('img',{class:cls+(flip?' flip':''),src:svgURI(p.images[i%p.images.length]),alt:''});

export const AREAS={'low-back':'Lower back','upper-back':'Upper back',shoulders:'Shoulders',chest:'Chest',hips:'Hips','hip-flexors':'Front of hips',hamstrings:'Hamstrings',calves:'Calves',glutes:'Buttocks',legs:'Legs',core:'Core',arms:'Arms','side-body':'Side body',balance:'Balance',stress:'Calm down'};
export const CAUTIONS={'low-back':'Lower back',neck:'Neck',shoulder:'Shoulder',wrist:'Wrist',knee:'Knee',ankle:'Ankle',headache:'Headache','blood-pressure':'Blood pressure',eyes:'Glaucoma',pregnancy:'Pregnancy'};
const HURTS={neck:'Neck',shoulder:'Shoulder',wrist:'Wrist','low-back':'Lower back',hip:'Hip',knee:'Knee',ankle:'Ankle',headache:'Head'};
const EFFORT={1:'Gentle',2:'Moderate',3:'Strong'}, ENERGY={low:'Low',medium:'Medium',high:'High'}, FEEL=['Drained','Tired','Calm','Good','Energised'];
const BLOCK={warmup:'Warm-up',practice:'Exercise',close:'Savasana and meditation'};

/* ---------- data ---------- */
let LIB={},GENERAL=[],CUES={},AUDIO=null,online=[],tab='run',draft=null;
const lib=load('positions/index.json').then(j=>{LIB=j.positions;GENERAL=j.general}), cues=load('cues/index.json').then(j=>{CUES=j}).catch(()=>{});
const slim=p=>{const{sources,ownJudgement,...r}=p;return r};
/* A saved session carries its own pictures, texts and sound: one file, ready for offline use. */
async function bundle(s){AUDIO??=await load('positions/audio.json');const positions={};
  for(const b of s.blocks)for(const i of b.items)positions[i.position]??=LIB[i.position]?{...slim(LIB[i.position]),audio:{name:AUDIO[i.position]||null,guide:null}}:s.positions[i.position];
  return{format:'yoga-session',version:1,discipline:'yoga',...s,positions}}
function check(s){const bad=()=>{throw Error('This is not a session file from this app.')};
  if(s?.format!=='yoga-session'||!/^[\w-]{1,64}$/.test(s.id)||!Array.isArray(s.blocks)||typeof s.positions!=='object')bad();if(s.version>1)throw Error('This session was made by a newer version of the app.');
  for(const b of s.blocks){if(!BLOCK[b.type]||!Array.isArray(b.items))bad();for(const i of b.items){const p=s.positions[i.position];if(!p||!Array.isArray(p.images)||!p.images.every(x=>typeof x==='string')||!p.images.length||!(i.seconds>0))bad()}}
  for(const t in BLOCK)if(!s.blocks.some(b=>b.type===t&&b.items.length))bad();
  return{...s,name:String(s.name||'Session').slice(0,80),minutes:Math.max(MINUTES_MIN,+s.minutes||45),energy:ENERGY[s.energy]?s.energy:'medium'}}
const mine=async()=>(await db.all('sessions')).sort((a,b)=>a.name.localeCompare(b.name));
const past=async()=>(await db.all('history')).sort((a,b)=>a.start<b.start?1:-1);
const day=iso=>{const d=new Date(iso),n=Math.round((new Date().setHours(0,0,0,0)-new Date(iso).setHours(0,0,0,0))/864e5);return n===0?'Today':n===1?'Yesterday':d.toLocaleDateString([],{weekday:'short',day:'numeric',month:'short',...(n>300&&{year:'numeric'})})};

/* ---------- controls ---------- */
function seg(opts,val,on,label){const box=h('div',{class:'seg',role:'group','aria-label':label});for(const[k,t]of Object.entries(opts))box.append(h('button',{type:'button','aria-pressed':String(k===val),onclick:()=>{for(const b of box.children)b.setAttribute('aria-pressed',String(b.textContent===t));on(k)}},t));return box}
function stepper(val,{min,max,by,show,label},on){const o=h('output',{},show(val)),go=d=>{val=Math.min(max,Math.max(min,val+d));o.textContent=show(val);on(val)};
  return h('div',{class:'step',role:'group','aria-label':label},h('button',{type:'button','aria-label':'Less',onclick:()=>go(-by)},'−'),o,h('button',{type:'button','aria-label':'More',onclick:()=>go(by)},'+'))}
function chips(map,set,on,single=false){const box=h('div',{class:'chips'});for(const[k,t]of Object.entries(map))box.append(h('button',{type:'button',class:'chip','aria-pressed':String(set.has(k)),onclick:e=>{const had=set.has(k);if(single){set.clear();for(const b of box.children)b.setAttribute('aria-pressed','false')}had?set.delete(k):set.add(k);e.currentTarget.setAttribute('aria-pressed',String(!had));on?.(k)}},t));return box}
function breakdown(p){const bar=h('div',{class:'bar','aria-hidden':'true'},p.blocks.map(b=>h('i',{class:b.type,style:{flex:String(b.seconds)}})));
  return[bar,h('div',{class:'key'},p.blocks.map(b=>h('span',{},h('i',{class:b.type}),`${b.title} ${b.seconds%60?clock(b.seconds):b.seconds/60} min`+(b.rounds>1?`, ${b.rounds} rounds`:''))))]}
const head=(title,...right)=>h('div',{class:'row between'},h('h1',{},title),h('div',{class:'row'},right));
function open(title,...body){dlg.replaceChildren(h('div',{class:'head row between'},h('h3',{},title),ib('x','Close',()=>dlg.close())),h('div',{class:'body'},body));if(!dlg.open)dlg.showModal();dlg.scrollTop=0}
function sure(q,yes,then){open(q,h('div',{class:'row wrap'},h('button',{class:'btn bad',type:'button',onclick:()=>{dlg.close();then()}},yes),h('button',{class:'btn',type:'button',onclick:()=>dlg.close()},'Cancel')))}

/* ---------- tabs ---------- */
async function show(t=tab){tab=t;for(const b of $('#tabs').children)b.dataset.tab===t?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current');
  const el=await({build:buildTab,run:runTab,past:pastTab})[t]();if(tab===t){view.replaceChildren(...[el].flat());scrollTo(0,0)}}
$('#tabs').addEventListener('click',e=>{const t=e.target.closest('button')?.dataset.tab;if(t){if(t==='build'&&tab==='build')draft=null;picked=null;show(t)}});

/* ---------- run: choose ---------- */
let picked=null;
const sessItem=(s,sub,onclick,p)=>h('li',{},h('button',{class:'sess',type:'button',onclick},p?pic(p):null,h('span',{class:'grow'},h('b',{},s.name),h('span',{class:'soft small'},sub))));
const face=s=>{const items=s.blocks.find(b=>b.type==='practice').items;return s.positions[items[Math.min(1,items.length-1)].position]};
async function runTab(){
  if(picked)return detail(picked);
  const own=await mine(),hist=await past(),have=new Set(own.map(s=>s.id)),out=[h('p',{class:'brand'},'Cooltrane'),head('Choose a session',ib('gear','Settings',settings))];
  if(hist[0])out.push(h('p',{class:'soft',style:{marginTop:'6px'}},`Last time: ${hist[0].name}, ${day(hist[0].start).toLowerCase()}, ${Math.round(hist[0].seconds/60)} min`+(hist[0].hurts?.length?`. You noted: ${hist[0].hurts.map(k=>HURTS[k]?.toLowerCase()).join(', ')}.`:'.')));
  if(own.length)out.push(h('h2',{},'On this device'),h('ul',{class:'list'},own.map(s=>sessItem(s,`${s.minutes} min, ${ENERGY[s.energy].toLowerCase()} energy${s.own?'':', from the repository'}`,()=>{picked=s;show()},face(s)))));
  const box=h('div',{},h('h2',{},'Session repository'),h('p',{class:'soft'},'Loading …'));out.push(box);
  load('sessions/index.json').then(async j=>{await lib;online=j.sessions;const rest=online.filter(s=>!have.has(s.id));
    box.replaceChildren(h('h2',{},'Session repository'),rest.length?h('ul',{class:'list'},rest.map(s=>sessItem(s,`${s.minutes} min. ${s.note} (${Math.round(s.bytes/1024)} KB)`,async e=>{const b=e.currentTarget;b.disabled=true;
      try{const f={...check(await load('sessions/'+s.file)),own:false};await db.put('sessions',f);navigator.storage?.persist?.();picked=f;toast('Saved on this device. It works offline now.');show()}catch{b.disabled=false;toast('Could not download it. Are you online?')}},LIB[s.positions[Math.min(4,s.positions.length-1)]]))):h('p',{class:'soft'},'You have them all on this device.'))}).catch(()=>box.replaceChildren(h('h2',{},'Session repository'),h('p',{class:'soft'},'You are offline. Your saved sessions still work.')));
  return out}
async function detail(s){
  let minutes=s.minutes,energy=s.energy;const sum=h('div'),listBox=h('div'),last=(await past()).find(e=>e.hurts);
  const sore=(last?.hurts||[]).filter(k=>CAUTIONS[k]),care=[...new Set(s.blocks.flatMap(b=>b.items.map(i=>i.position)))].map(i=>s.positions[i]).filter(p=>p.avoid?.some(a=>sore.includes(a)));
  const draw=()=>{const p=plan(s,minutes,energy);sum.replaceChildren(...breakdown(p),p.tight?h('p',{class:'note'},'That is a lot of positions for this time, so the holds are very short. Add time or take some positions out.'):'');
    listBox.replaceChildren(...p.blocks.map(b=>{const seen=new Set();return h('section',{},h('h2',{},b.title+(b.rounds>1?`, ${b.rounds} rounds`:'')),h('ul',{class:'list'},b.steps.filter(x=>x.round===1&&!seen.has(x.position)&&seen.add(x.position)).map(x=>{const q=s.positions[x.position];return h('li',{class:'pos'},pic(q),h('button',{class:'grow',type:'button',onclick:()=>about(q)},h('b',{},q.name),h('span',{class:'soft small'},clock(x.hold)+(x.side?' each side':'')))) })))}))};
  draw();
  return[h('button',{class:'link',type:'button',onclick:()=>{picked=null;show()}},'‹ All sessions'),h('h1',{},s.name),s.note?h('p',{class:'soft',style:{marginTop:'6px'}},s.note):null,
    h('div',{class:'panel'},h('div',{class:'row between wrap'},h('h3',{},'Time'),stepper(minutes,{min:MINUTES_MIN,max:120,by:5,show:v=>v+' min',label:'Total time'},v=>{minutes=v;draw()})),
      h('h3',{style:{margin:'14px 0 8px'}},'Your energy'),seg(ENERGY,energy,v=>{energy=v;draw()},'Energy'),sum),
    care.length?h('p',{class:'note'},`Last time you noted: ${sore.map(k=>HURTS[k].toLowerCase()).join(', ')}. Take care with ${care.map(p=>p.name).join(', ')}, or leave them out.`):null,
    h('button',{class:'btn main big',type:'button',style:{marginTop:'16px'},onclick:()=>start(s,minutes,energy)},'Start'),listBox,
    h('div',{class:'row wrap',style:{marginTop:'22px'}},h('button',{class:'btn',type:'button',onclick:()=>edit(s)},s.own?'Edit':'Make my own version'),PV?null:h('button',{class:'btn',type:'button',onclick:()=>share(s)},'Export file'),
      h('button',{class:'btn bad',type:'button',onclick:()=>sure(s.own?`Delete "${s.name}"?`:`Remove "${s.name}" from this device?`,s.own?'Delete':'Remove',async()=>{await db.del('sessions',s.id);if(s.own){gh.remember(s.id);gh.sync()}picked=null;show()})},s.own?'Delete':'Remove'))].filter(Boolean)}
async function share(s){const{own,sha,synced,...f}=s,file=new File([JSON.stringify(f)],s.name.replace(/[^\p{L}\p{N}]+/gu,'-').toLowerCase()+'.json',{type:'application/json'});
  if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file]})}catch{}return}
  const a=h('a',{href:URL.createObjectURL(file),download:file.name});a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4)}
function about(p){const full=LIB[p.id]||p,src=full.sources||[];
  open(p.name,pic(p,'hero'),h('p',{class:'soft'},`${p.sanskrit}, ${EFFORT[p.effort].toLowerCase()}`),h('p',{style:{marginTop:'10px'}},p.what),h('p',{style:{marginTop:'10px'}},p.how),
    h('h2',{},'Works on'),h('div',{},p.helps.map(k=>h('span',{class:'tag'},AREAS[k]||k))),p.avoid.length?[h('h2',{},'Take care or skip with'),h('div',{},p.avoid.map(k=>h('span',{class:'tag care'},CAUTIONS[k]||k)))]:null,
    h('h2',{},'Sources'),src.length?h('ul',{class:'src'},src.map(link)):h('p',{class:'soft'},'No page backs these tags yet.'),
    full.ownJudgement?.length?h('p',{class:'soft small'},`Not from a source, our own judgement: ${full.ownJudgement.map(k=>AREAS[k]||CAUTIONS[k]).join(', ')}.`):null,h('p',{class:'soft small',style:{marginTop:'10px'}},'How strong a position is, is our own estimate. This is general information, not medical advice.'))}
const link=s=>h('li',{},h('a',{href:s.url,target:'_blank',rel:'noopener noreferrer'},s.title));

/* ---------- build ---------- */
const blank=()=>({id:uid(),name:'',note:'',minutes:45,energy:'medium',own:true,blocks:[{type:'warmup',items:[]},{type:'practice',items:[]},{type:'close',items:[{position:'savasana',seconds:1200}]}],positions:{}});
function edit(s){draft=structuredClone(s);if(!s.own){draft.id=uid();draft.name=s.name+' (mine)';draft.own=true;delete draft.sha;delete draft.synced}picked=null;show('build')}
async function buildTab(){await lib;
  if(draft)return editor();
  const own=(await mine()).filter(s=>s.own),file=h('input',{type:'file',accept:'.json,application/json',hidden:true,onchange:async()=>{try{const s=check(JSON.parse(await file.files[0].text())),old=await db.get('sessions',s.id);if(old)s.id=uid();await db.put('sessions',{...s,own:true,updated:new Date().toISOString()});toast('Session added.');gh.sync();show()}catch(e){toast(e instanceof SyntaxError?'This file could not be read.':e.message)}}});
  return[head('Build a session'),h('p',{class:'soft',style:{margin:'6px 0 16px'}},'Every session has a warm-up, exercise and savasana. You choose the positions, the app works out the timing.'),
    h('button',{class:'btn main big',type:'button',onclick:()=>{draft=blank();show()}},'New session'),
    own.length?[h('h2',{},'Your sessions'),h('ul',{class:'list'},own.map(s=>sessItem(s,'Tap to edit',()=>edit(s),face(s))))]:null,
    h('div',{class:'row wrap',style:{marginTop:'18px'}},h('button',{class:'btn',type:'button',onclick:()=>picker(null)},'Browse positions'),h('button',{class:'btn',type:'button',onclick:()=>file.click()},'Import file'),file)].flat().filter(Boolean)}
const P=id=>LIB[id]||draft?.positions[id];
function editor(){
  const d=draft,box=h('div'),sum=h('div'),name=h('input',{value:d.name,maxlength:80,placeholder:'For example: Slow Sunday',oninput:()=>d.name=name.value}),note=h('input',{value:d.note||'',maxlength:200,oninput:()=>d.note=note.value});
  const ready=()=>d.blocks.every(b=>b.items.length);
  const total=()=>{if(!ready()){sum.replaceChildren(h('p',{class:'soft',style:{marginTop:'12px'}},'Add at least one position to each block to see the timing.'));return}
    const p=plan({...d,positions:Object.fromEntries(d.blocks.flatMap(b=>b.items.map(i=>[i.position,P(i.position)])))},d.minutes,d.energy);sum.replaceChildren(...breakdown(p),p.tight?h('p',{class:'note'},'That is a lot of positions for this time, so the holds are very short.'):'')};
  const draw=()=>{const np=d.blocks.filter(b=>b.type==='practice').length;let n=0;
    box.replaceChildren(...d.blocks.map((b,bi)=>{if(b.type==='practice')n++;const mv=(i,by)=>{const[x]=b.items.splice(i,1);b.items.splice(i+by,0,x);draw()};
      return h('section',{},h('div',{class:'row between'},h('h2',{},BLOCK[b.type]+(b.type==='practice'&&np>1?' '+n:'')),b.type==='practice'&&np>1?h('button',{class:'link',type:'button',onclick:()=>{d.blocks.splice(bi,1);draw()}},'Remove block'):h('span',{class:'soft small'},{warmup:'5 to 10 min',practice:'10 min or more',close:'always 20 min'}[b.type])),
        b.items.length?h('ul',{class:'list'},b.items.map((it,i)=>{const p=P(it.position),fill=b.type==='close'&&i===b.items.length-1;return h('li',{class:'pos edit'},pic(p),h('button',{class:'grow',type:'button',onclick:()=>about(p)},h('b',{},p.name),h('span',{class:'soft small'},p.sided?'each side':EFFORT[p.effort])),
          h('div',{class:'row grow',style:{flexBasis:'100%',justifyContent:'space-between'}},fill?h('span',{class:'soft small',style:{paddingLeft:'12px'}},'fills the block'):stepper(it.seconds,{min:10,max:600,by:5,show:clock,label:'Hold'},v=>{it.seconds=v;total()}),
          h('span',{class:'tools'},ib('up','Move up',()=>mv(i,-1),{disabled:i===0}),ib('down','Move down',()=>mv(i,1),{disabled:i===b.items.length-1}),ib('x','Remove '+p.name,()=>{b.items.splice(i,1);draw()}))))})):null,
        h('button',{class:'link',type:'button',onclick:()=>picker(b,draw)},'+ Add positions'))}));total()};
  draw();
  const save=async()=>{if(!d.name.trim()){toast('Give the session a name.');name.focus();return}if(!ready()){toast('Each block needs at least one position.');return}
    try{const s=await bundle({...d,name:d.name.trim(),updated:new Date().toISOString()});await db.put('sessions',s);navigator.storage?.persist?.();draft=null;picked=s;toast('Saved on this device.');gh.sync();show('run')}catch(e){toast('Could not save: '+e.message)}};
  return[h('button',{class:'link',type:'button',onclick:()=>{draft=null;show()}},'‹ Cancel'),h('label',{style:{marginTop:0}},'Name',name),h('label',{},'Note (optional)',note),
    h('div',{class:'panel'},h('div',{class:'row between wrap'},h('h3',{},'Usual time'),stepper(d.minutes,{min:MINUTES_MIN,max:120,by:5,show:v=>v+' min',label:'Total time'},v=>{d.minutes=v;total()})),h('h3',{style:{margin:'14px 0 8px'}},'Usual energy'),seg(ENERGY,d.energy,v=>{d.energy=v;total()},'Energy'),sum),
    box,h('button',{class:'btn',type:'button',style:{marginTop:'14px'},onclick:()=>{d.blocks.splice(d.blocks.length-1,0,{type:'practice',items:[]});draw()}},'Add another exercise block'),
    h('p',{class:'soft small',style:{marginTop:'14px'}},'The hold times set the proportions. The app stretches or shrinks them to fit your time and energy.'),h('button',{class:'btn main big',type:'button',style:{marginTop:'14px'},onclick:save},'Save session')]}

const filt={helps:new Set(),sore:new Set(),effort:new Set(),q:''};
async function picker(block,done){await lib;const list=h('ul',{class:'list',style:{marginTop:'14px'}}),count=h('p',{class:'soft small',style:{marginTop:'14px'}});let added=0;
  const draw=()=>{const q=filt.q.toLowerCase(),r=Object.values(LIB).filter(p=>(!block||p.blocks.includes(block.type)||q)&&(!q||(p.name+' '+p.sanskrit).toLowerCase().includes(q))&&(!filt.helps.size||p.helps.some(k=>filt.helps.has(k)))&&!p.avoid.some(k=>filt.sore.has(k))&&(!filt.effort.size||filt.effort.has(String(p.effort))));
    count.textContent=r.length?`${r.length} position${r.length===1?'':'s'}`:'Nothing fits. Take a filter off.';
    list.replaceChildren(...r.map(p=>h('li',{class:'pos'},pic(p),h('button',{class:'grow',type:'button',onclick:()=>{about(p);$('#dlg .head').prepend(h('button',{class:'btn',type:'button',onclick:()=>picker(block,done)},'Back'))}},h('b',{},p.name),h('span',{class:'soft small'},p.helps.slice(0,3).map(k=>AREAS[k]).join(', ')+'. '+EFFORT[p.effort])),
      block?h('button',{class:'btn',type:'button','aria-label':'Add '+p.name,onclick:e=>{block.items.push({position:p.id,seconds:p.seconds});if(block.type==='close'){const i=block.items.findIndex(x=>x.position==='savasana');if(i>=0&&p.id!=='savasana')block.items.push(...block.items.splice(i,1))}added++;e.currentTarget.textContent='Added';draft.positions[p.id]=slim(p);done()}},'Add'):null)))};
  open(block?'Add to '+BLOCK[block.type].toLowerCase():'Positions',h('input',{type:'search',value:filt.q,placeholder:'Search by name','aria-label':'Search',oninput:e=>{filt.q=e.target.value;draw()}}),
    h('h3',{style:{marginTop:'16px'}},'I want to work on'),chips(AREAS,filt.helps,draw),h('h3',{style:{marginTop:'16px'}},'Leave out if this is sore or a concern'),chips(CAUTIONS,filt.sore,draw),h('h3',{style:{marginTop:'16px'}},'Strength'),chips(EFFORT,filt.effort,draw),count,list);draw()}

/* ---------- run: the player ---------- */
const pl=$('#player');let R=null,lock=null;
const wake=async()=>{try{lock=await navigator.wakeLock?.request('screen')}catch{}};
function start(s,minutes,energy){
  const p=plan(s,minutes,energy),steps=p.blocks.flatMap((b,bi)=>b.steps.map((x,i)=>({...x,block:bi,first:i===0})));
  snd.unlock(db.pref.get('mix',false));
  R={s,p,steps,i:0,phase:'prep',left:steps[0].transition,on:true,at:performance.now(),active:0,held:new Set(),begun:new Date().toISOString(),t0:Date.now(),marks:[],timer:setInterval(tick,200),el:{}};
  $('#toast').classList.remove('on');document.body.style.overflow='hidden';pl.hidden=false;wake();draw();announce()}
const muted=()=>!db.pref.get('voice',true);
function announce(){const x=R.steps[R.i],p=R.s.positions[x.position],prev=R.steps[R.i-1];if(muted())return;snd.hush();
  if(prev&&!x.first&&prev.position===x.position&&prev.side&&x.side!==prev.side&&prev.round===x.round)return snd.say(CUES.switch,CUES[x.side]);
  snd.say(x.first?CUES[R.p.blocks[x.block].type]:null,p.audio?.name,x.side?CUES[x.side]:null)}
function tick(){if(!R?.on)return;const now=performance.now(),d=Math.min((now-R.at)/1000,5);R.at=now;R.left-=d;R.active+=d;
  while(R&&R.left<=0){const over=R.left;advance();if(!R)return;R.left+=over}paint()}
function advance(){const x=R.steps[R.i];
  if(R.phase==='prep'){R.phase='hold';R.left=x.hold;if(!muted())snd.bell();draw();return}
  R.held.add(R.i);if(R.i===R.steps.length-1){if(!muted())snd.bell(3);finish(true);return}
  go(R.i+1)}
function go(i){R.i=i;R.phase='prep';R.left=R.steps[i].transition;R.at=performance.now();draw();announce()}
function toggle(on=!R.on){R.on=on;R.at=performance.now();if(on){snd.unlock(db.pref.get('mix',false));wake()}else{snd.hush();lock?.release?.().catch(()=>{});lock=null}draw()}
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
    h('div',{class:'stage'},E.img,h('div',{},h('span',{class:'state'},!R.on?'Paused':prep?'Get into position':x.side?(x.side==='right'?'Right side':'Left side'):p.kind==='rest'?'Rest':'Hold'),h('h1',{},p.name),h('p',{class:'soft small'},(p.sanskrit===p.name?'':p.sanskrit)+(prep&&x.side?', '+x.side+' side':'')),h('p',{class:'how'},p.how))),
    E.time,
    h('div',{},h('div',{class:'ctrl'},h('button',{type:'button','aria-label':'Previous position',onclick:()=>go(Math.max(0,R.i-1))},icon('prev')),h('button',{class:'play',type:'button','aria-label':R.on?'Pause':'Play',onclick:()=>toggle()},icon(R.on?'pause':'play')),h('button',{type:'button','aria-label':'Next position',onclick:()=>R.i<R.steps.length-1?go(R.i+1):leave()},icon('next'))),
      h('p',{class:'soft small',style:{marginTop:'12px',minHeight:'1.5em'}},nx?`Next: ${nx.name}${n.side?', '+n.side+' side':''}`:'This is the last one')));
  paint()}
function paint(){const E=R.el,hidden=E.time.classList.contains('off'),t=hidden?'Show timer':clock(R.left);if(E.time.textContent!==t)E.time.textContent=t;
  if(E.p.images.length>1){const k=Math.floor((R.steps[R.i].hold-R.left)/4)%2&&R.phase==='hold'?1:0;if(E.k!==k||E.src!==E.img){E.k=k;E.src=E.img;E.img.src=svgURI(E.p.images[k])}}
  R.p.blocks.forEach((b,bi)=>{let done=0;R.steps.forEach((x,i)=>{if(x.block!==bi)return;const all=x.transition+x.hold;done+=i<R.i?all:i===R.i?(R.phase==='prep'?x.transition-R.left:all-R.left):0});E.bars[bi].style.width=Math.min(100,done/b.seconds*100)+'%'})}
function close(){clearInterval(R.timer);lock?.release?.().catch(()=>{});lock=null;pl.hidden=true;document.body.style.overflow='';R=null}
function leave(){const was=R.on;toggle(false);
  open('End this session?',h('p',{},`You have practised for ${Math.round(R.active/60)} min.`),h('div',{class:'row wrap',style:{marginTop:'18px'}},h('button',{class:'btn main',type:'button',onclick:()=>{dlg.close();toggle(true)}},'Continue'),h('button',{class:'btn',type:'button',onclick:()=>{dlg.close();finish(false)}},'End and save'),h('button',{class:'btn bad',type:'button',onclick:()=>{dlg.close();close();show()}},'End without saving')))}
async function finish(complete){
  const{s,p,steps,held,active,begun,marks,t0}=R,seen=[...new Set([...held].map(i=>steps[i].position))];if(complete&&!muted())snd.say(CUES.done);close();
  const e={id:uid(),session:s.id,name:s.name,discipline:'yoga',start:begun,updated:new Date().toISOString(),seconds:Math.round(active),planned:p.total,wall:Math.round((Date.now()-t0)/1000),marks,energy:p.energy,complete,positions:seen.map(i=>({id:i,name:s.positions[i].name})),feel:null,hurts:null,note:''};
  try{await db.put('history',e)}catch(x){toast('Could not save this session: '+x.message)}
  ask(e,complete)}
function ask(e,complete=e.complete){picked=null;const feel=new Set(e.feel==null?[]:[String(e.feel)]),hurts=new Set(e.hurts||[]),note=h('textarea',{value:e.note||''});let none=e.hurts?.length===0;
  const nb=h('button',{type:'button',class:'chip','aria-pressed':String(none),onclick:()=>{none=!none;nb.setAttribute('aria-pressed',String(none));if(none){hurts.clear();for(const c of area.children)c.setAttribute('aria-pressed','false')}}},'Nothing'),area=chips(HURTS,hurts,()=>{none=false;nb.setAttribute('aria-pressed','false')});
  open(e.name,h('p',{class:'soft'},`${complete?'Finished':'Ended early'}, ${Math.round(e.seconds/60)} min`),
    h('fieldset',{},h('legend',{},'How do you feel?'),chips(Object.fromEntries(FEEL.map((t,i)=>[String(i),t])),feel,null,true)),
    h('fieldset',{},h('legend',{},'What hurts?'),h('div',{class:'chips'},nb),area),h('label',{},'Note (optional)',note),
    h('button',{class:'btn main big',type:'button',style:{marginTop:'20px'},onclick:async()=>{Object.assign(e,{feel:feel.size?+[...feel][0]:null,hurts:hurts.size?[...hurts]:none?[]:null,note:note.value.trim(),updated:new Date().toISOString()});await db.put('history',e);dlg.close();gh.sync();show('past')}},'Save'))}
dlg.addEventListener('close',()=>{if(!R&&tab!=='build')show();else if(R&&!R.on&&!pl.hidden)draw()});

/* ---------- history ---------- */
async function pastTab(){const l=await past();const imp=importer(l);if(!l.length)return[head('Past sessions'),h('p',{class:'soft',style:{margin:'12px 0 16px'}},'Your finished sessions will show up here, with how you felt and what hurt.'),imp];
  const week=l.filter(e=>Date.now()-new Date(e.start)<7*864e5),min=Math.round(week.reduce((s,e)=>s+e.seconds,0)/60);
  return[head('Past sessions'),h('p',{class:'soft',style:{margin:'6px 0 16px'}},week.length?`Last 7 days: ${week.length} session${week.length===1?'':'s'}, ${min} min`:'No session in the last 7 days'),
    h('ul',{class:'list'},l.map(e=>h('li',{},h('button',{class:'sess',type:'button',style:{paddingLeft:'16px'},onclick:()=>entry(e)},h('span',{class:'grow'},h('b',{},e.name),h('span',{class:'soft small'},`${day(e.start)}, ${Math.round(e.seconds/60)} min${e.complete?'':', ended early'}`),h('span',{style:{display:'block'}},e.feel!=null?h('span',{class:'tag'},FEEL[e.feel]):null,(e.hurts||[]).map(k=>h('span',{class:'tag care'},HURTS[k]||k)),e.heart?.avg?h('span',{class:'tag'},`${e.heart.avg} bpm`):null)))))),h('div',{style:{marginTop:'18px'}},imp)]}
/* Heart rate or another training, from a file. If it ran at the same time as a session here, it is added to that session. */
function importer(list){const file=h('input',{type:'file',accept:'.tcx,.csv,.gpx',multiple:true,hidden:true,onchange:async()=>{let last=null,n=0;
    for(const f of file.files){try{const t=readTraining(await f.text()),e=match(t,list),heart={from:f.name.slice(0,80),...t},now=new Date().toISOString();
      last=e?{...e,heart,updated:now}:{id:'training-'+Date.parse(t.start)/1000,name:t.sport,discipline:'training',start:t.start,seconds:t.seconds,complete:true,positions:[],feel:null,hurts:null,note:'',...(await db.get('history','training-'+Date.parse(t.start)/1000)),heart,updated:now};
      await db.put('history',last);n++}catch(x){toast(/\.(zip|fit)$/i.test(f.name)?'Please export as TCX or CSV, not FIT or a zip package.':x.message)}}
    if(n){gh.sync();await show();if(n===1)entry(last);toast(n>1?`${n} trainings added.`:last.session?'Heart rate added to this session.':'Training added.')}}});
  return h('div',{},h('button',{class:'btn',type:'button',onclick:()=>file.click()},'Import from Polar'),file,h('p',{class:'soft small',style:{marginTop:'8px'}},'In Polar Flow on the web, open the training in your diary and choose Export, then TCX. Works for heart rate and for other trainings.'))}
const NS='http://www.w3.org/2000/svg',sv=(t,a,x)=>{const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,a[k]);if(x!=null)e.textContent=x;return e};
/* Where the session's blocks lie on the time axis of the heart rate file */
function parts(e){if(!e.marks?.length||!e.heart)return[];const off=(Date.parse(e.start)-Date.parse(e.heart.start))/1000,end=off+(e.wall||e.seconds);
  return e.marks.map((m,i)=>{const from=off+m.t,to=i+1<e.marks.length?off+e.marks[i+1].t:end,s=e.heart.samples.filter(x=>x[0]>=from&&x[0]<to);return{type:m.type,from,to,avg:s.length?Math.round(s.reduce((a,x)=>a+x[1],0)/s.length):null}})}
function heart(e){const H=e.heart;if(!H)return null;const p=parts(e),S=H.samples,short={warmup:'Warm-up',practice:'Exercise',close:'Savasana'};
  const facts=[['Average',H.avg],['Highest',H.max],...p.filter(x=>x.avg).map(x=>[short[x.type],x.avg])].filter(x=>x[1]);
  const out=[h('h2',{},'Heart rate'),facts.length?h('dl',{class:'facts'},facts.map(([k,v])=>h('div',{},h('dt',{},k),h('dd',{},v,h('small',{},' bpm'))))):h('p',{},'This file has no heart rate.')];
  if(S.length>4){const W=600,HT=230,L=40,R=8,T=32,B=26,x1=S.at(-1)[0],lo=Math.floor((Math.min(...S.map(x=>x[1]))-4)/20)*20,hi=Math.ceil((Math.max(...S.map(x=>x[1]))+4)/20)*20,X=t=>L+(W-L-R)*Math.max(0,Math.min(1,t/x1)),Y=v=>T+(HT-T-B)*(1-(v-lo)/(hi-lo));
    const g=sv('svg',{viewBox:`0 0 ${W} ${HT}`,class:'chart',role:'img','aria-label':`Heart rate over time, average ${H.avg}, highest ${H.max}`});
    p.forEach((b,i)=>{const a=X(b.from),z=X(b.to);if(i&&a>L)g.append(sv('line',{x1:a,x2:a,y1:T-14,y2:HT-B,class:'cut'}));if(z-a>short[b.type].length*11+8)g.append(sv('text',{x:a+5,y:18},short[b.type]))});
    for(let v=lo;v<=hi;v+=hi-lo>80?40:20)g.append(sv('line',{x1:L,x2:W-R,y1:Y(v),y2:Y(v),class:'grid'}),sv('text',{x:L-6,y:Y(v)+5,'text-anchor':'end'},v));
    const st=x1>5400?1800:x1>2400?900:x1>900?300:60;for(let t=0;t<=x1;t+=st)g.append(sv('text',{x:X(t),y:HT-6,'text-anchor':t?X(t)>W-40?'end':'middle':'start'},t/60+(t?'':' min')));
    const gap=Math.max(30,x1/S.length*4);g.append(sv('path',{class:'hr',d:S.map((q,i)=>(i&&q[0]-S[i-1][0]<gap?'L':'M')+X(q[0]).toFixed(1)+' '+Y(q[1]).toFixed(1)).join('')}));
    const cur=sv('line',{y1:T,y2:HT-B,class:'cur',visibility:'hidden'}),dot=sv('circle',{r:5,class:'dot',visibility:'hidden'}),tip=h('p',{class:'soft small tip'},'Touch the line to read a value.');g.append(cur,dot);
    const move=ev=>{const b=g.getBoundingClientRect(),t=((ev.clientX-b.left)/b.width*W-L)/(W-L-R)*x1,q=S.reduce((a,c)=>Math.abs(c[0]-t)<Math.abs(a[0]-t)?c:a);for(const[k,v]of[['x1',X(q[0])],['x2',X(q[0])],['visibility','visible']])cur.setAttribute(k,v);dot.setAttribute('cx',X(q[0]));dot.setAttribute('cy',Y(q[1]));dot.setAttribute('visibility','visible');tip.textContent=`${clock(q[0])}: ${q[1]} bpm`};
    g.addEventListener('pointermove',move);g.addEventListener('pointerdown',move);out.push(g,tip)}
  if(H.calories)out.push(h('p',{class:'soft small'},`${H.calories} kcal, as counted by your watch`));return out}
function entry(e){const yoga=!!e.session;open(e.name,h('p',{class:'soft'},`${new Date(e.start).toLocaleString([],{dateStyle:'full',timeStyle:'short'})}`),h('p',{style:{marginTop:'8px'}},yoga?`${Math.round(e.seconds/60)} of ${Math.round(e.planned/60)} min, ${ENERGY[e.energy].toLowerCase()} energy`+(e.complete?'':', ended early'):`${Math.round(e.seconds/60)} min, imported`),
  heart(e),h('h2',{},'How you felt'),h('p',{},e.feel!=null?FEEL[e.feel]:'Not answered'),h('h2',{},'What hurt'),h('p',{},e.hurts?e.hurts.length?e.hurts.map(k=>HURTS[k]).join(', '):'Nothing':'Not answered'),e.note?[h('h2',{},'Note'),h('p',{},e.note)]:null,
  yoga?[h('h2',{},'Positions'),h('p',{},e.positions.map(p=>p.name).join(', ')||'None finished')]:null,
  h('div',{class:'row wrap',style:{marginTop:'22px'}},yoga?h('button',{class:'btn main',type:'button',onclick:async()=>{const s=await db.get('sessions',e.session);if(!s){toast('This session is no longer on this device.');return}picked=s;tab='run';dlg.close()}},'Do it again'):null,h('button',{class:'btn',type:'button',onclick:()=>ask(e)},yoga?'Change answers':'Add how you felt'),
    h('button',{class:'btn bad',type:'button',onclick:()=>sure('Delete this entry?','Delete',async()=>{await db.del('history',e.id);gh.remember(e.id);gh.sync();show()})},'Delete')))}

/* ---------- settings ---------- */
const owner=()=>/^(.+)\.github\.io$/.exec(location.hostname)?.[1];
function settings(){const c=gh.cloud(),tick=(k,d,t,sub)=>h('label',{class:'row',style:{fontWeight:'400'}},h('input',{type:'checkbox',...(db.pref.get(k,d)?{checked:true}:{}),onchange:e=>db.pref.set(k,e.target.checked)}),h('span',{},h('b',{},t),h('span',{class:'soft small',style:{display:'block'}},sub)));
  const st=h('p',{class:'soft small',style:{marginTop:'10px'}});gh.state.on=()=>{st.textContent=gh.state.text};gh.state.on();
  const repo=h('input',{value:c?.repo||(owner()?owner()+'/cooltrane-data':''),autocapitalize:'none',spellcheck:'false',placeholder:'your-name/cooltrane-data'}),key=h('input',{type:'password',autocomplete:'off'}),go=h('button',{class:'btn main',type:'button',style:{marginTop:'14px'},onclick:async()=>{go.disabled=true;try{await gh.connect(repo.value,key.value);settings()}catch(e){st.textContent=e.message;go.disabled=false}}},'Connect');
  open('Settings',h('h2',{style:{marginTop:0}},'Sound'),tick('voice',true,'Bell and spoken names','You can also switch this during a session.'),tick('mix',false,'Play over my own music','On a phone, the voice then follows the silent switch.'),
    h('h2',{},'Your data'),h('p',{},'Your sessions and history are stored on this device. To use them on several devices, connect a private GitHub repository.'),
    PV?h('p',{class:'soft small',style:{marginTop:'10px'}},'Connecting is not possible in this preview.'):c?[h('p',{style:{marginTop:'10px'}},'Connected to '+c.repo),h('div',{class:'row wrap',style:{marginTop:'12px'}},h('button',{class:'btn',type:'button',onclick:()=>gh.sync()},'Save now'),h('button',{class:'btn bad',type:'button',onclick:()=>{gh.disconnect();settings()}},'Disconnect')),st]
      :[h('label',{},'Private repository',repo),h('label',{},'Access key',key),h('p',{class:'soft small',style:{marginTop:'8px'}},'Make a fine-grained key on GitHub for this one repository, with "Contents: Read and write". It is stored on this device only.'),go,st],
    h('h2',{},'Sources'),h('p',{},'Every position lists the pages behind its tags. These cover safety and intensity in general:'),h('ul',{class:'src'},GENERAL.map(link)),h('p',{class:'soft small',style:{marginTop:'20px'}},'Cooltrane '+VERSION))}

/* ---------- offline and updates ---------- */
let reg=null;const update=()=>reg?.update().catch(()=>{});
if('serviceWorker'in navigator&&!PV){const offer=w=>{if(!navigator.serviceWorker.controller)return;const b=$('#banner');b.replaceChildren('A new version is ready.',h('button',{class:'btn',type:'button',onclick:()=>{if(R)return toast('Finish your session first.');w.postMessage('update')}},'Update now'));b.hidden=false};
  let had=!!navigator.serviceWorker.controller;navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had)location.reload();had=true});
  navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>{reg=r;if(r.waiting)offer(r.waiting);r.addEventListener('updatefound',()=>{const w=r.installing;w.addEventListener('statechange',()=>{if(w.state==='installed')offer(w)})})}).catch(()=>{})}
addEventListener('online',()=>gh.sync());
await show('run');lib.catch(()=>toast('The positions could not be loaded.'));gh.sync()?.then(()=>{if(gh.cloud()&&!R&&!draft&&!dlg.open&&!picked)show()});
