/* Turns a session into timed steps.
   Warm-up 5 to 10 minutes: one short arrival, then movement. Exercise at least 10 minutes. Rest block at least 20 minutes.
   Changes take 5 seconds, or none when they are natural (body.js). Low energy: shorter strength holds. High energy: longer ones.
   tune (optional): {warm, rest} seconds, {strength} multiplier, {strongMax, softMax} longest holds. */
import {transition} from './body.js';
export const REST=1200, WARM_MIN=300, WARM_MAX=600, PRACTICE_MIN=600, MINUTES_MIN=(REST+WARM_MIN+PRACTICE_MIN)/60;
export const STRENGTH={low:.6,medium:1,high:1.5}, STRONG_MAX={low:40,medium:60,high:90}, ARRIVE=[30,60];
const strong=p=>p.kind==='strength', legs=p=>['stand','lunge','hands'].includes(p.posture), sum=(l,f)=>l.reduce((s,x)=>s+f(x),0);

/* Positions in the order they are done. Neighbouring leg positions stay on one side first, then the whole row on the other. */
function lineUp(items,P,round=1){const out=[];for(let i=0;i<items.length;){const p=P[items[i].position];
    if(!p.sided){out.push({p,side:null,sec:items[i].seconds,round});i++;continue}
    let j=i+1;if(legs(p))while(j<items.length){const a=P[items[j-1].position],b=P[items[j].position];if(b.sided&&legs(b)&&transition(a,b).steps<=1)j++;else break}
    for(const side of['right','left'])for(const it of items.slice(i,j))out.push({p:P[it.position],side,sec:it.seconds,round});i=j}
  return out}
const timed=(seq,before)=>seq.map((u,i)=>{const a=i?seq[i-1]:before;return{...u,tr:transition(a?.p,u.p,a?.side,u.side).seconds}});

/* build(rounds) gives the units; the holds are stretched or shrunk until everything fills "target" seconds. */
function fit(build,target,before,o){
  const weight=u=>u.sec*(strong(u.p)?o.strength:1), free=l=>l.filter(u=>!u.fixed), fixed=l=>sum(l,u=>u.tr+(u.fixed||0));
  let best=1e9,seq=null,rounds=1;
  for(let r=1;r<=o.rounds;r++){const l=timed(build(r),before),k=(target-fixed(l))/Math.max(1,sum(free(l),weight)),d=k>1?Math.log(k)*.6:-Math.log(k);if(!seq||(k>0&&d<best)){seq=l;rounds=r;if(k>0)best=d}} // longer holds are preferred over more rounds
  const f=free(seq),avail=target-fixed(seq);let tight=false;
  if(f.length){
    let lo=u=>u.lo??(strong(u.p)?15:20);const hi=u=>u.hi??(strong(u.p)?o.strongMax:o.softMax);
    if(avail<sum(f,lo)){lo=()=>10;tight=true}
    const at=(u,k)=>Math.min(Math.max(weight(u)*k,lo(u)),Math.max(lo(u),hi(u))),all=k=>sum(f,u=>at(u,k));
    let a=0,b=60;for(let i=0;i<50;i++){const m=(a+b)/2;all(m)<avail?a=m:b=m}
    const got=all(a),grow=f.some(u=>!u.keep)?f.filter(u=>!u.keep):f,base=sum(grow,u=>at(u,a)),k=got-avail>1?avail/got:1,more=avail-got>1?(base+avail-got)/base:1; // limits do not fit: scale plainly
    f.forEach(u=>u.hold=Math.floor(at(u,a)*k*(grow.includes(u)?more:1)));
    let left=Math.round(avail-sum(f,u=>u.hold));for(let i=0;left>0;i=(i+1)%grow.length){grow[i].hold++;left--}}
  return{rounds,tight,last:seq.at(-1),steps:seq.map(u=>({position:u.p.id,side:u.side,round:u.round,transition:u.tr,hold:u.fixed||u.hold}))}}

export function intensity(items,P){const w=sum(items,i=>i.seconds);return w?sum(items,i=>i.seconds*P[i.position].effort)/w:1}

export function plan(session,minutes=session.minutes,energy=session.energy,tune={}){
  const P=session.positions, by=t=>session.blocks.filter(b=>b.type===t), practice=by('practice'), rest=Math.max(REST,Math.round(tune.rest||0));
  const o={strength:tune.strength??STRENGTH[energy],strongMax:tune.strongMax??STRONG_MAX[energy],softMax:tune.softMax??180};
  let total=Math.max(MINUTES_MIN,Math.round(minutes))*60;total=Math.max(total,rest+WARM_MIN+PRACTICE_MIN);
  let warm=tune.warm??Math.round((WARM_MIN+(intensity(practice.flatMap(b=>b.items),P)-1)/3*(WARM_MAX-WARM_MIN))/30)*30;
  warm=Math.max(WARM_MIN,Math.min(Math.round(warm),WARM_MAX,total-rest-PRACTICE_MIN));
  const blocks=[];let before=null;
  const add=(type,title,r)=>{const{last,...b}=r;before=last||before;blocks.push({type,title,seconds:sum(b.steps,x=>x.transition+x.hold),...b})};
  // Warm-up: arrive once for 30 to 60 seconds, then move. Only the moving part repeats. Static stretches stay under a minute.
  const wi=by('warmup').flatMap(b=>b.items),arrive=wi.length>1&&P[wi[0].position].effort===1?1:0,cap=l=>l.map(u=>({...u,hi:strong(u.p)?40:u.p.images?.length>1?90:60}));
  add('warmup','Warm-up',fit(r=>[...lineUp(wi.slice(0,arrive),P).map(u=>({...u,lo:ARRIVE[0],hi:ARRIVE[1],keep:true})),...Array.from({length:r},(_,i)=>cap(lineUp(wi.slice(arrive),P,i+1))).flat()],warm,before,{...o,strength:1,rounds:new Set(wi.slice(arrive).map(i=>i.position)).size>1?4:1}));
  // Exercise: fixed sets first take their time; the rest is shared out. The gentle positions at the very end are done once.
  const work=total-rest-warm,fixedSets=b=>Array.from({length:b.sets.rounds},(_,i)=>lineUp(b.items,P,i+1).map(u=>({...u,fixed:b.sets.hold}))).flat();
  const setTime=practice.map(b=>b.sets?sum(fixedSets(b),u=>u.fixed+5):0),share=practice.map(b=>b.sets?0:sum(lineUp(b.items,P),u=>u.sec*(strong(u.p)?o.strength:1)+3)),all=sum(share,x=>x)||1;let left=work;
  const lastFree=share.reduce((m,x,i)=>x?i:m,-1),numbered=practice.filter(b=>!b.title&&!b.sets).length>1;let n=0;
  const queue=practice.map((b,i)=>({b,i}));let spent=0;
  for(const{b,i}of queue){if(!b.sets)n++;const title=b.title||(b.sets?'Strength sets':numbered?'Exercise '+n:'Exercise');
    if(b.sets){const l=timed(fixedSets(b),before);add('practice',title,{rounds:b.sets.rounds,tight:false,last:l.at(-1),steps:l.map(u=>({position:u.p.id,side:u.side,round:u.round,transition:u.tr,hold:u.fixed}))});spent+=blocks.at(-1).seconds;continue}
    const later=sum(setTime.slice(i+1),x=>x),open=work-sum(setTime,x=>x),t=i===lastFree?work-spent-(later?exactSets(i):0):Math.round(open*share[i]/all);
    let cut=b.items.length;if(i===practice.length-1){while(cut>0&&P[b.items[cut-1].position].effort<=2)cut--;if(!cut)cut=b.items.length}
    const main=b.items.slice(0,cut),tail=b.items.slice(cut);
    add('practice',title,fit(r=>[...Array.from({length:r},(_,k)=>lineUp(main,P,k+1)).flat(),...lineUp(tail,P,r)],Math.max(t,60),before,{...o,rounds:new Set(main.map(x=>x.position)).size>1?8:1}));spent+=blocks.at(-1).seconds}
  function exactSets(i){let a={p:P[practice[i].items.at(-1).position],side:P[practice[i].items.at(-1).position].sided?'left':null},s=0;for(const b of practice.slice(i+1)){const l=timed(fixedSets(b),a);s+=sum(l,u=>u.tr+u.fixed);a=l.at(-1)||a}return s}
  // Rest block: the last position fills whatever the others leave.
  const cu=timed(lineUp(by('close').flatMap(b=>b.items),P),before),others=sum(cu.slice(0,-1),u=>u.sec),scale=Math.min(1,600/Math.max(1,others));let used=0;
  add('close','Savasana',{rounds:1,tight:false,steps:cu.map((u,i)=>{const hold=i===cu.length-1?rest-used-u.tr:Math.floor(u.sec*scale);used+=hold+u.tr;return{position:u.p.id,side:u.side,round:1,transition:u.tr,hold}})});
  total=sum(blocks,b=>b.seconds);
  return{total,minutes:Math.round(total/60),energy,blocks,tight:blocks.some(b=>b.tight)}}
