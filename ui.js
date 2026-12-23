/* Shared building blocks for every screen: elements, icons, chips, dialogs, and which screen is showing. */
/* state.draft: session being edited. state.picked: session opened on the Run tab. nav.show(tab) redraws; app.js fills it in. */
export const state={tab:'run',draft:null,picked:null},nav={show:async()=>{}};
import * as db from './store.js';
import {speak} from './sound.js';
/* ---------- small helpers ---------- */
export const $=s=>document.querySelector(s), view=$('#view'), dlg=$('#dlg');
export function h(tag,props,...kids){const e=tag==='svg'?null:document.createElement(tag);
  for(const[k,v]of Object.entries(props||{})){if(v==null||v===false)continue;if(k.startsWith('on'))e.addEventListener(k.slice(2),v);else if(k==='value')e.value=v;else if(k==='style')Object.assign(e.style,v);else e.setAttribute(k,v===true?'':v)}
  for(const c of kids.flat(9))if(c!=null&&c!==false)e.append(c);return e}
export const ICON={up:'M6 15l6-6 6 6',down:'M6 9l6 6 6-6',x:'M6 6l12 12M18 6L6 18',play:'M7 4.5v15l12-7.5z',pause:'M8 5v14M16 5v14',next:'M6 5l9 7-9 7zM19 5v14',prev:'M18 5l-9 7 9 7zM5 5v14',gear:'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5',on:'M4 9.500v5h3.500L12 19V5L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11',off:'M4 9.500v5h3.500L12 19V5L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5',info:'M12 11v5M12 7.500v.1M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z'};
export function icon(n){const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');const p=document.createElementNS('http://www.w3.org/2000/svg','path');p.setAttribute('d',ICON[n]);s.append(p);return s}
export const ib=(n,label,onclick,x={})=>h('button',{class:'icon',type:'button','aria-label':label,title:label,onclick,...x},icon(n));
let toastT;
export function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>e.classList.remove('on'),3800)}
export const uid=()=>Array.from(crypto.getRandomValues(new Uint8Array(8)),b=>b.toString(16).padStart(2,'0')).join('');
export const clock=s=>{s=Math.max(0,Math.ceil(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
export const load=async(f,o)=>{const r=await fetch(f,o);if(!r.ok)throw Error(f+' '+r.status);return r.json()};
export const svgURI=s=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(s);
export const pic=(p,cls='pic',i=0,flip=false)=>h('img',{class:cls+(flip?' flip':''),src:svgURI(p.images[i%p.images.length]),alt:''});

export const AREAS={'low-back':'Lower back','upper-back':'Upper back',shoulders:'Shoulders',chest:'Chest',hips:'Hips','hip-flexors':'Front of hips',hamstrings:'Hamstrings',calves:'Calves',glutes:'Buttocks',legs:'Legs',core:'Core',arms:'Arms','side-body':'Side body',balance:'Balance',stress:'Calm down'};
export const CAUTIONS={'low-back':'Lower back',neck:'Neck',shoulder:'Shoulder',wrist:'Wrist',knee:'Knee',ankle:'Ankle',headache:'Headache','blood-pressure':'Blood pressure',eyes:'Glaucoma',pregnancy:'Pregnancy'};
export const HURTS={neck:'Neck',shoulder:'Shoulder',wrist:'Wrist','low-back':'Lower back',hip:'Hip',knee:'Knee',ankle:'Ankle',headache:'Head'};
export const EFFORT={1:'Restful',2:'Gentle',3:'Moderate',4:'Strong',5:'Very strong'}, ENERGY={low:'Low',medium:'Medium',high:'High'}, FEEL=['Drained','Tired','Calm','Good','Energised'];
export const BLOCK={warmup:'Warm-up',practice:'Exercise',close:'Savasana and meditation'};

/* ---------- controls ---------- */
export function seg(opts,val,on,label){const box=h('div',{class:'seg',role:'group','aria-label':label});for(const[k,t]of Object.entries(opts))box.append(h('button',{type:'button','aria-pressed':String(k===val),onclick:()=>{for(const b of box.children)b.setAttribute('aria-pressed',String(b.textContent===t));on(k)}},t));return box}
export function stepper(val,{min,max,by,show,label},on){const o=h('output',{},show(val)),go=d=>{val=Math.min(max,Math.max(min,val+d));o.textContent=show(val);on(val)};
  return h('div',{class:'step',role:'group','aria-label':label},h('button',{type:'button','aria-label':'Less',onclick:()=>go(-by)},'−'),o,h('button',{type:'button','aria-label':'More',onclick:()=>go(by)},'+'))}
export function chips(map,set,on,single=false){const box=h('div',{class:'chips'});for(const[k,t]of Object.entries(map))box.append(h('button',{type:'button',class:'chip','aria-pressed':String(set.has(k)),onclick:e=>{const had=set.has(k);if(single){set.clear();for(const b of box.children)b.setAttribute('aria-pressed','false')}had?set.delete(k):set.add(k);e.currentTarget.setAttribute('aria-pressed',String(!had));on?.(k)}},t));return box}
export function breakdown(p){const bar=h('div',{class:'bar','aria-hidden':'true'},p.blocks.map(b=>h('i',{class:b.type,style:{flex:String(b.seconds)}})));
  return[bar,h('div',{class:'key'},p.blocks.map(b=>h('span',{},h('i',{class:b.type}),`${b.title} ${Math.round(b.seconds/60)} min`+(b.rounds>1?`, ${b.rounds} rounds`:''))))]}
export const head=(title,...right)=>h('div',{class:'row between'},h('h1',{},title),h('div',{class:'row'},right));
export function open(title,...body){dlg.replaceChildren(h('div',{class:'head row between'},h('h3',{},title),ib('x','Close',()=>dlg.close())),h('div',{class:'body'},body));if(!dlg.open)dlg.showModal();dlg.scrollTop=0}
export function sure(q,yes,then){open(q,h('div',{class:'row wrap'},h('button',{class:'btn bad',type:'button',onclick:()=>{dlg.close();then()}},yes),h('button',{class:'btn',type:'button',onclick:()=>dlg.close()},'Cancel')))}


/* ---------- pieces used on several screens ---------- */
export const sessItem=(s,sub,onclick,p)=>h('li',{},h('button',{class:'sess',type:'button',onclick},p?pic(p):null,h('span',{class:'grow'},h('b',{},s.name),h('span',{class:'soft small'},sub))));
export const face=s=>{const items=s.blocks.find(b=>b.type==='practice').items;return s.positions[items[Math.min(1,items.length-1)].position]};
export function about(p){const full=about.lib?.[p.id]||p,src=full.sources||[];
  open(nameOf(p),pic(p,'hero'),h('p',{class:'soft'},p.sanskrit?`${p.sanskrit}, ${EFFORT[p.effort].toLowerCase()}`:EFFORT[p.effort]),rename(p),h('p',{style:{marginTop:'10px'}},p.what),h('p',{style:{marginTop:'10px'}},p.how),
    h('h2',{},'Works on'),h('div',{},p.helps.map(k=>h('span',{class:'tag'},AREAS[k]||k))),p.avoid.length?[h('h2',{},'Take care or skip with'),h('div',{},p.avoid.map(k=>h('span',{class:'tag care'},CAUTIONS[k]||k)))]:null,
    h('h2',{},'Sources'),src.length?h('ul',{class:'src'},src.map(link)):h('p',{class:'soft'},'No page backs these tags yet.'),
    full.ownJudgement?.length?h('p',{class:'soft small'},`Not from a source, our own judgement: ${full.ownJudgement.map(k=>AREAS[k]||CAUTIONS[k]).join(', ')}.`):null,h('p',{class:'soft small',style:{marginTop:'10px'}},'How strong a position is, is our own estimate. This is general information, not medical advice.'))}
export const link=s=>h('li',{},h('a',{href:s.url,target:'_blank',rel:'noopener noreferrer'},s.title));
export const day=iso=>{const d=new Date(iso),n=Math.round((new Date().setHours(0,0,0,0)-new Date(iso).setHours(0,0,0,0))/864e5);return n===0?'Today':n===1?'Yesterday':d.toLocaleDateString([],{weekday:'short',day:'numeric',month:'short',...(n>300&&{year:'numeric'})})};
/* Your own name for a position, or the name from the catalogue. Always show names through this. */
export const ownNames=()=>db.pref.get('names',{});
export const nameOf=p=>ownNames()[p.id]?.name||p.name;
/* What the player says: the recording, or for your own names the text for the device's voice. */
export const spoken=p=>{const o=ownNames()[p.id];return o?.name?{text:o.say||o.name}:p.audio?.name||{text:p.name}};
/* Does this session need the device's own voice? */
export const ownVoice=s=>{const o=ownNames();return Object.keys(s.positions).some(id=>o[id]?.name)};
/* An empty name brings the original back. The entry stays, so that the change also reaches your other devices. */
export function setName(id,name,say=''){const all=ownNames();all[id]={name:name.trim().slice(0,60),say:say.trim().slice(0,90),updated:new Date().toISOString()};db.pref.set('names',all);document.dispatchEvent(new CustomEvent('names',{detail:id}))}
function rename(p){const o=ownNames()[p.id],name=h('input',{value:nameOf(p),maxlength:60}),say=h('input',{value:o?.say||'',maxlength:90,placeholder:'Only if the voice gets it wrong'}),box=h('details',{class:'rename'});
  const save=(n,s)=>{setName(p.id,n===p.name?'':n,s);dlg.querySelector('.head h3').textContent=nameOf(p);box.replaceWith(rename(p));toast(ownNames()[p.id].name?'Name saved.':'Original name restored.')};
  box.append(h('summary',{},'Change name'),h('label',{},'Name',name),h('label',{},'Say it as (optional)',say),h('p',{class:'soft small',style:{marginTop:'8px'}},`Original name: ${p.name}. Your own names are read by the voice of your device.`),
    h('div',{class:'row wrap',style:{marginTop:'12px'}},h('button',{class:'btn main',type:'button',onclick:()=>save(name.value,say.value)},'Save name'),h('button',{class:'btn',type:'button',onclick:()=>{window.speechSynthesis?.cancel();speak(say.value||name.value)}},'Listen'),o?.name?h('button',{class:'btn',type:'button',onclick:()=>save('','')},'Use original'):null));return box}
