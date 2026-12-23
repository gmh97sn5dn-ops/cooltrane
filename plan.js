/* Turns a session into timed steps.
   Rules: warm-up 5 to 10 minutes, longer before a stronger session. Exercise at least 10 minutes. Rest block always 20 minutes.
   Low energy: longer transitions, shorter strength holds. High energy: the reverse. */
export const REST=1200, WARM_MIN=300, WARM_MAX=600, PRACTICE_MIN=600, MINUTES_MIN=(REST+WARM_MIN+PRACTICE_MIN)/60;
export const TRANSITION={low:15,medium:10,high:5}, STRENGTH={low:.6,medium:1,high:1.5};
const strong=p=>p.kind==='strength';
const units=(items,positions)=>items.flatMap(i=>{const p=positions[i.position];return(p.sided?['right','left']:[null]).map(side=>({p,side,sec:i.seconds}))});
const weight=(u,e)=>u.sec*(strong(u.p)?STRENGTH[e]:1);

/* Spreads "target" seconds over the units, repeating the block in rounds when there is a lot of time. */
export function fit(list,target,energy){
  if(!list.length)return{steps:[],rounds:1,tight:false};
  const w=list.reduce((s,u)=>s+weight(u,energy),0);let tr=TRANSITION[energy],rounds=1,best=1e9; // longer holds are preferred over more rounds
  const most=new Set(list.map(u=>u.p.id)).size>1?8:1;for(let r=1;r<=most;r++){const k=(target-r*list.length*tr)/(r*w),d=k>1?Math.log(k)*.6:-Math.log(k);if(k>0&&d<best){best=d;rounds=r}}
  const all=Array.from({length:rounds},(_,r)=>list.map(u=>({...u,round:r+1}))).flat(), n=all.length;
  let lo=u=>strong(u.p)?15:20; const hi=u=>strong(u.p)?{low:40,medium:60,high:90}[energy]:180;
  let avail=target-n*tr, tight=false; const least=()=>all.reduce((s,u)=>s+lo(u),0);
  if(avail<least()){lo=()=>10;tr=Math.max(4,Math.min(tr,Math.floor((target-least())/n)));avail=target-n*tr;tight=true}
  const sum=k=>all.reduce((s,u)=>s+Math.min(Math.max(weight(u,energy)*k,lo(u)),hi(u)),0);
  let a=0,b=50;for(let i=0;i<50;i++){const m=(a+b)/2;sum(m)<avail?a=m:b=m}
  let holds=all.map(u=>Math.min(Math.max(weight(u,energy)*a,lo(u)),hi(u)));
  const total=holds.reduce((s,x)=>s+x,0); if(Math.abs(total-avail)>1)holds=holds.map(x=>x*avail/total); // nothing left to clamp: scale plainly
  holds=holds.map(Math.floor);let rest=Math.round(avail-holds.reduce((s,x)=>s+x,0));
  for(let i=0;rest>0;i=(i+1)%n){holds[i]++;rest--}
  return{steps:all.map((u,i)=>({position:u.p.id,side:u.side,round:u.round,transition:tr,hold:holds[i]})),rounds,tight};
}
export function intensity(list,energy){const w=list.reduce((s,u)=>s+weight(u,energy),0);return w?list.reduce((s,u)=>s+weight(u,energy)*u.p.effort,0)/w:1}

export function plan(session,minutes=session.minutes,energy=session.energy){
  const total=Math.max(MINUTES_MIN,Math.round(minutes))*60, P=session.positions, by=t=>session.blocks.filter(b=>b.type===t);
  const practice=by('practice'), pu=practice.flatMap(b=>units(b.items,P));
  let warm=Math.round((WARM_MIN+(intensity(pu,energy)-1)/1.6*(WARM_MAX-WARM_MIN))/30)*30;
  warm=Math.max(WARM_MIN,Math.min(warm,WARM_MAX,total-REST-PRACTICE_MIN));
  const work=total-REST-warm, blocks=[];
  const add=(type,title,r)=>blocks.push({type,title,seconds:r.steps.reduce((s,x)=>s+x.transition+x.hold,0),...r});
  add('warmup','Warm-up',fit(units(by('warmup').flatMap(b=>b.items),P),warm,energy));
  const share=practice.map(b=>units(b.items,P).reduce((s,u)=>s+weight(u,energy)+TRANSITION[energy],0)), all=share.reduce((s,x)=>s+x,0);
  let left=work;practice.forEach((b,i)=>{const t=i===practice.length-1?left:Math.round(work*share[i]/all);left-=t;add('practice',b.title||(practice.length>1?'Exercise '+(i+1):'Exercise'),fit(units(b.items,P),t,energy))});
  // Rest block: the last position fills whatever the others leave.
  const cu=units(by('close').flatMap(b=>b.items),P), T=15, others=cu.slice(0,-1).reduce((s,u)=>s+u.sec,0), scale=Math.min(1,600/Math.max(1,others));let used=0;
  const cs=cu.map((u,i)=>{const hold=i===cu.length-1?REST-used-T:Math.floor(u.sec*scale);used+=hold+T;return{position:u.p.id,side:u.side,round:1,transition:T,hold}});
  add('close','Savasana',{steps:cs,rounds:1,tight:false});
  return{total,minutes:total/60,energy,blocks,tight:blocks.some(b=>b.tight)};
}
