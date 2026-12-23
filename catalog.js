/* Positions, spoken cues and saved sessions. */
import * as db from './store.js';
import {load} from './ui.js';
import {MINUTES_MIN} from './plan.js';
import {BLOCK,ENERGY} from './ui.js';
/* ---------- data ---------- */
export const LIB={},GENERAL=[],CUES={};let AUDIO=null;
export const lib=load('positions/index.json').then(j=>{Object.assign(LIB,j.positions);GENERAL.push(...j.general)}), cues=load('cues/index.json').then(j=>{Object.assign(CUES,j)}).catch(()=>{});
export const slim=p=>{const{sources,ownJudgement,...r}=p;return r};
/* A saved session carries its own pictures, texts and sound: one file, ready for offline use. */
export async function bundle(s){AUDIO??=await load('positions/audio.json');const positions={};
  for(const b of s.blocks)for(const i of b.items)positions[i.position]??=LIB[i.position]?{...slim(LIB[i.position]),audio:{name:AUDIO[i.position]||null,guide:null}}:s.positions[i.position];
  return{format:'yoga-session',version:1,discipline:'yoga',...s,positions}}
export function check(s){const bad=()=>{throw Error('This is not a session file from this app.')};
  if(s?.format!=='yoga-session'||!/^[\w-]{1,64}$/.test(s.id)||!Array.isArray(s.blocks)||typeof s.positions!=='object')bad();if(s.version>1)throw Error('This session was made by a newer version of the app.');
  for(const b of s.blocks){if(!BLOCK[b.type]||!Array.isArray(b.items))bad();for(const i of b.items){const p=s.positions[i.position];if(!p||!Array.isArray(p.images)||!p.images.every(x=>typeof x==='string')||!p.images.length||!(i.seconds>0))bad()}}
  for(const t in BLOCK)if(!s.blocks.some(b=>b.type===t&&b.items.length))bad();
  return{...s,ok:Array.isArray(s.ok)?s.ok.map(String):[],name:String(s.name||'Session').slice(0,80),minutes:Math.max(MINUTES_MIN,+s.minutes||45),energy:ENERGY[s.energy]?s.energy:'medium'}}
/* Pictures, texts and strength follow the catalogue of this app version; a position it no longer has keeps its saved copy. */
export const fresh=s=>({...s,positions:Object.fromEntries(Object.entries(s.positions).map(([id,p])=>[id,LIB[id]?{...slim(LIB[id]),audio:p.audio}:p]))});
export const mine=async()=>(await lib.catch(()=>{}),await db.all('sessions')).map(fresh).sort((a,b)=>a.name.localeCompare(b.name));
export const past=async()=>(await db.all('history')).sort((a,b)=>a.start<b.start?1:-1);

