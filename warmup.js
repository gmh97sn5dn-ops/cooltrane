/* Suggests a warm-up for the positions that follow: arrive, then move what will be used, plus a counterstretch.
   Movement comes before long holds, and big efforts are prepared in small steps.
   Sources: ACE, The art of intelligently sequencing yoga classes; Chaabene et al. 2019, Front Physiol (static stretches under 60 s). */
import {transition} from './body.js';
const COUNTER={back:'forward',forward:'back',side:'twist',twist:'side'};
export function suggestWarmup(items,LIB,count=5){
  const main=items.map(i=>LIB[i.position]).filter(Boolean);if(!main.length)return[];
  const need={},spine={};for(const p of main){const w=p.effort>=3?2:1;for(const k of p.helps)need[k]=(need[k]||0)+w;spine[p.spine]=(spine[p.spine]||0)+w}
  const most=Object.keys(COUNTER).sort((a,b)=>(spine[b]||0)-(spine[a]||0))[0],counter=spine[most]?COUNTER[most]:null;
  const pool=Object.values(LIB).filter(p=>p.blocks.includes('warmup')),ids=new Set(main.map(p=>p.id)),still=['cushion','block','wall'],
    moves=pool.filter(p=>p.effort<=3&&p.kind!=='rest'&&!ids.has(p.id)&&!still.some(w=>(p.how||'').toLowerCase().includes(w))),picks=[],left={...need};
  while(picks.length<count){let best=null,top=-1e9;
    for(const p of moves){if(picks.includes(p))continue;
      const near=picks.length?Math.min(...picks.map(q=>transition(q,p).steps)):Math.min(2,transition(p,main[0]).steps);
      const s=p.helps.reduce((a,k)=>a+(left[k]||0),0)/Math.sqrt(p.helps.length)+(p.images?.length>1?3:0)+(p.blocks.includes('practice')?0:.5)+(counter&&p.spine===counter&&!picks.some(q=>q.spine===counter)?3:0)-near*1.2-(p.effort===3?.5:0)-(p.sided?.3:0);
      if(s>top){top=s;best=p}}
    if(!best)break;picks.push(best);for(const k of best.helps)if(left[k])left[k]*=.35}
  // shortest way from lying or sitting down to the first exercise
  const quiet=pool.filter(p=>p.effort===1&&p.kind==='rest'),cost=l=>l.reduce((s,p,i)=>s+(i?transition(l[i-1],p).steps:0),0)+transition(l.at(-1),main[0]).steps;
  let best=null,min=1e9;for(const a of quiet)for(const l of orders(picks)){const c=cost([a,...l])-a.helps.filter(k=>need[k]).length*.2+(a.effort===1&&['constructive-rest','easy-seat','accomplished-seat','thunderbolt'].includes(a.id)?0:1);if(c<min){min=c;best=[a,...l]}}
  return(best||picks).map((p,i)=>({position:p.id,seconds:i===0&&p.effort===1?45:p.images?.length>1?50:p.sided?30:35}))}
function orders(l){if(l.length<2)return[l];return l.flatMap((x,i)=>orders([...l.slice(0,i),...l.slice(i+1)]).map(r=>[x,...r]))}
