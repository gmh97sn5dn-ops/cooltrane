/* What the prep space points out. These are hints: nothing here stops anyone. How the body gets from one position to the next comes from body.js. */
import {transition,POSTURES} from './body.js';
import {BLOCK,nameOf} from './ui.js';
const list=a=>a.length>1?a.slice(0,-1).join(', ')+' and '+a.at(-1):a[0];
const OPPOSITE={back:'forward',forward:'back'}, BEND={back:'backbend',forward:'forward fold'};

/* Going from one position to the next: null, or the reason to look at it again. */
export function pair(a,b){
  if(!a?.posture||!b?.posture||a.id===b.id)return null; // sessions from before these facts existed
  const t=transition(a,b),why=[];
  if(t.awkward)why.push(`You go from ${POSTURES[a.ends||a.posture]} to ${POSTURES[b.posture]}`+(t.via.length?`, passing through ${list(t.via.map(v=>POSTURES[v]))}.`:'.'));
  if(a.deep&&b.deep&&OPPOSITE[a.spine]===b.spine)why.push(`A deep ${BEND[a.spine]} straight into a deep ${BEND[b.spine]}. Something neutral in between is kinder to the back.`);
  if(a.effort===1&&b.effort>=4)why.push('From rest straight to strong work. Something gentle in between helps you get ready.');
  return why.length?{text:why.join(' ')}:null}
/* A position in a block that asks for something else. */
export function place(p,type){
  if(!p?.posture)return null;
  if(type==='warmup'&&p.effort>=4)return{text:'This is strong for a warm-up, while the muscles are still cold.'};
  if(type==='warmup'&&p.deep&&!p.blocks.includes('warmup'))return{text:`This is a deep ${BEND[p.spine]||'stretch'} for a warm-up, while the muscles are still cold.`};
  if(type==='close'&&p.effort>=3)return{text:'This is active for the resting part of the session.'};
  return null}

/* Every hint for a session, in order. "key" goes into session.ok when the user keeps it. */
export function review(d,P){
  const all=d.blocks.flatMap((b,bi)=>b.items.map((it,i)=>({p:P(it.position),type:b.type,bi,i}))),out=[];
  const put=(x,key,title,w,from)=>out.push({...w,title,key,kept:!!d.ok?.includes(key),bi:x.bi,i:x.i,from,to:x.p});
  all.forEach((x,n)=>{if(!x.p)return;const a=all[n-1]?.p,w=a&&pair(a,x.p),q=place(x.p,x.type);
    if(w)put(x,a.id+'>'+x.p.id,`${nameOf(a)} to ${nameOf(x.p)}`,w,a);
    if(q)put(x,x.p.id+'@'+x.type,`${nameOf(x.p)} in ${BLOCK[x.type].toLowerCase()}`,q)});
  return out}
/* A position that makes the way from a to b natural, preferring gentle ones that are not in the session yet. */
export function between(a,b,type,lib,used=new Set()){
  return Object.values(lib).filter(p=>p!==a&&p!==b&&p.id!=='savasana'&&p.blocks.includes(type)&&!place(p,type)&&!pair(a,p)&&!pair(p,b)).sort((x,y)=>used.has(x.id)-used.has(y.id)||x.effort-y.effort||!!x.sided-!!y.sided)[0]||null}
