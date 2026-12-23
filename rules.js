/* Decides how a session adapts to two answers, both on a scale of 1 to 5: how much time, and how strong.
   No AI and no network: only the table below and the steps in decide(). The console changes the table on one device.
   This file sets the budgets and picks the positions. plan.js turns the result into timed steps. */

/* One value per step of the scale. */
export const RULES={
  minutes:[35,45,60,75,90],      // by time: the length you choose
  longer:[0,5,10,10,0],          // by time: minutes a strong session may add
  maxLevel:[4,5,5,5,5],          // by time: the strongest level that fits, because a short session has a short warm-up
  warm:[5,6,7,8.5,10],           // by intensity: warm-up minutes
  want:[10,10,15,30,40],         // by intensity: exercise minutes it asks for before it uses "longer"
  restShare:[.5,.35,.15,0,0],    // by intensity: share of the spare minutes that goes to savasana
  restMax:[40,35,25,20,20],      // by intensity: longest rest block in minutes
  maxLoad:[2,3,5,5,5],           // by intensity: hardest position allowed
  strength:[0,.6,1,1.25,1.5],    // by intensity: factor on strength holds, 0 leaves them out
  strongMax:[0,30,45,60,75],     // by intensity: longest strength hold in seconds
  softMax:[180,150,120,90,75],   // by intensity: longest stretch hold in seconds
  strongShare:[0,0,0,.3,.5],     // by intensity: smallest share of strength work in the exercise block
  coreSets:[0,0,0,2,3],          // by intensity: rounds of plank and reverse plank
  coreHold:[0,0,0,45,60],        // by intensity: seconds per plank
};
/* Always kept, whatever the table says. In minutes. */
export const LIMITS={warmMin:5,warmMax:10,practiceMin:10,restMin:20,totalMin:35,totalMax:90};
const RANGE={minutes:[35,90],longer:[0,20],maxLevel:[1,5],warm:[5,10],want:[10,60],restShare:[0,1],restMax:[20,60],maxLoad:[1,5],strength:[0,2],strongMax:[0,120],softMax:[30,300],strongShare:[0,.8],coreSets:[0,5],coreHold:[0,90]};
export const range=k=>RANGE[k];
const mid=(x,a,b)=>Math.min(b,Math.max(a,x));
/* Takes a saved or pasted table and returns one that is safe to use. Anything unusable falls back to the default. */
export function clean(r){const out={};
  for(const k in RULES)out[k]=RULES[k].map((d,i)=>{const v=r?.[k]?.[i],x=typeof v==='number'&&Number.isFinite(v)?mid(v,...RANGE[k]):d;return k==='maxLevel'||k==='maxLoad'||k==='coreSets'?Math.round(x):x});
  return out}

/* How strong a position is, 1 to 5. Positions without a posture come from sessions saved before that scale, with 1 to 3. */
export const loadOf=p=>p.posture?p.effort:p.kind==='strength'?p.effort+2:p.effort;
const strong=p=>p.kind==='strength', sides=p=>p.sided?2:1;
const near=(list,x)=>list.reduce((b,v,i)=>Math.abs(v-x)<Math.abs(list[b]-x)?i:b,0)+1;
/* Where the two sliders start for a session that has its own time and energy. */
export const timeOf=(minutes,rules=RULES)=>near(rules.minutes,minutes);
export const levelOf=energy=>({low:2,medium:3,high:4})[energy]||3;
export const energyOf=level=>level<3?'low':level>3?'high':'medium';

/* Minutes per block. Savasana never goes below 20, exercise never below 10. */
export function budget(time,level,rules=RULES,keepTime=false){
  const L=LIMITS,asked=level;level=Math.min(level,rules.maxLevel[time-1]);const i=level-1;
  const chosen=mid(rules.minutes[time-1],L.totalMin,L.totalMax), warmFor=t=>Math.min(mid(rules.warm[i],L.warmMin,L.warmMax),t-L.restMin-L.practiceMin);
  const lack=rules.want[i]-(chosen-warmFor(chosen)-L.restMin);
  const extra=lack>0?Math.min(Math.ceil(lack),rules.longer[time-1],L.totalMax-chosen):0, longer=keepTime||level<4?0:extra;
  const total=chosen+longer, warm=warmFor(total), spare=total-warm-L.restMin-L.practiceMin;
  const rest=mid(L.restMin+Math.round(spare*rules.restShare[i]),L.restMin,Math.max(L.restMin,Math.min(rules.restMax[i],total-warm-L.practiceMin)));
  return{time,asked,level,chosen,longer,couldAdd:level<4?0:extra,total,warm,rest,practice:total-warm-rest};
}

/* session + answers -> an adapted copy of the session, the budgets, and a list of what changed.
   lib: all positions. sore: areas that hurt last time; nothing that strains them is ever added.
   fixed: keep the session's own positions. rough(a,b): how awkward it is to go from position a to b, 0 is natural.
   suggest(items): warm-up positions that prepare for these exercises. */
export function decide(session,time,level,{rules=RULES,lib={},sore=[],fixed=false,keepTime=false,rough=()=>0,suggest=()=>[]}={}){
  const b=budget(time,level,rules,keepTime), i=b.level-1, all={...session.positions,...lib}, change={swapped:[],removed:[],added:[],warmed:[],core:null};
  const blocks=session.blocks.map(x=>({...x,items:x.items.map(y=>({...y}))})), used=new Set(blocks.flatMap(x=>x.items.map(y=>y.position)));
  const allowed=p=>loadOf(p)<=rules.maxLoad[i]&&!(strong(p)&&!rules.strength[i]), safe=p=>!p.avoid?.some(a=>sore.includes(a));
  const lighter=p=>{const l=[];while((p=all[p.easier])&&!l.includes(p))l.push(p);return l}; // the easier version, then the version easier than that, and so on
  const item=p=>({position:p.id,seconds:p.seconds});
  const practice=blocks.filter(x=>x.type==='practice');
  if(!fixed){
    // 1. Too strong for the chosen intensity: use the easier version, or the closest gentler position, or leave it out.
    for(const x of blocks)if(x.type!=='close'){const keep=[];
      for(const it of x.items){const p=all[it.position];if(allowed(p)){keep.push(it);continue}
        const ok=q=>q&&allowed(q)&&safe(q)&&!used.has(q.id)&&q.blocks.includes(x.type), prev=keep.length?all[keep.at(-1).position]:null;
        const score=q=>q.helps.filter(h=>p.helps.includes(h)).length*2-(prev?rough(prev,q)*1.5:0);
        const q=lighter(p).find(ok)||Object.values(lib).filter(q=>ok(q)&&q.kind!=='rest'&&q.helps.some(h=>p.helps.includes(h))).sort((a,c)=>score(c)-score(a)||(a.id<c.id?-1:1))[0];
        if(q){used.add(q.id);keep.push(item(q));change.swapped.push([p.id,q.id])}else change.removed.push(p.id)}
      if(!keep.length){const q=Object.values(lib).find(q=>allowed(q)&&safe(q)&&q.blocks.includes(x.type));
        if(q){keep.push(item(q));change.added.push(q.id)}else{keep.push(...x.items);change.removed=change.removed.filter(k=>!x.items.some(y=>y.position===k))}}
      x.items=keep}
    // 2. Strong: the last stretches become a cool-down, and strength work goes in front of them.
    const last=practice.at(-1), P=x=>all[x.position];
    if(rules.strongShare[i]||rules.coreSets[i]){
      let cut=last.items.length;while(cut&&!strong(P(last.items[cut-1])))cut--;
      cut=Math.max(cut,last.items.length-3);if(!cut&&!practice.some(x=>x!==last&&x.items.length))cut=1; const cool=last.items.splice(cut);
      for(const k of ['childs-pose','supine-twist','knees-to-chest','seated-forward-fold']){const q=lib[k];if(cool.length>1)break;if(q&&allowed(q)&&safe(q)&&!used.has(k)){cool.push(item(q));used.add(k);change.added.push(k)}}
      const secs=l=>l.reduce((s,x)=>s+x.seconds*sides(P(x))*(strong(P(x))?rules.strength[i]:1),0), hard=l=>l.filter(x=>strong(P(x)));
      const main=practice.flatMap(x=>x.items), wants=new Set(main.concat(cool).flatMap(x=>P(x).helps)), room=Math.floor(b.practice*60/45); // about 45 s per hold, or it gets hectic
      const count=()=>practice.flatMap(x=>x.items).concat(cool).reduce((s,x)=>s+sides(P(x)),0);
      // 3. Core set: as many rounds as fit into about a third of the exercise time.
      const pair=['plank','reverse-plank'].map(k=>all[k]).filter(p=>p&&safe(p)&&allowed(p));
      const hold=Math.min(rules.coreHold[i],90), sets=hold&&pair.length?Math.min(rules.coreSets[i],Math.max(1,Math.floor(b.practice*60*.35/(pair.length*(hold+5))))):0;
      if(sets)for(const x of practice)if(x.items.some(y=>!pair.some(p=>p.id===y.position)))x.items=x.items.filter(y=>!pair.some(p=>p.id===y.position));
      const coreSecs=sets*pair.length*hold;
      // 4. Add strength positions until the share is reached.
      for(let n=0;n<6;n++){const now=practice.flatMap(x=>x.items), h=secs(hard(now)), a=secs(now);
        const scale=Math.max(1,(b.practice*60-coreSecs-secs(cool))/Math.max(1,secs(now))); // short lists get repeated, the core set and the cool-down do not
        if((h*scale+coreSecs)/(a*scale+secs(cool)+coreSecs)>=rules.strongShare[i]||count()+2>room)break;
        const here=last.items, i0=blocks.indexOf(last), before=i0>0?P(blocks[i0-1].items.at(-1)):null, q=Object.values(lib).filter(q=>strong(q)&&allowed(q)&&safe(q)&&!used.has(q.id)&&q.blocks.includes('practice')&&!pair.some(p=>p.id===q.id)).map(q=>{
          let at=here.length,cost=1e9;for(let k=0;k<=here.length;k++){const l=k?P(here[k-1]):before,r=here[k]?P(here[k]):cool[0]?P(cool[0]):null,c=(l?rough(l,q):0)+(r?rough(q,r):0)-(l&&r?rough(l,r):0);if(c<=cost){cost=c;at=k}}
          return{q,at,score:q.helps.filter(x=>wants.has(x)).length-cost*2}}).sort((a,c)=>c.score-a.score||(a.q.id<c.q.id?-1:1))[0];
        if(!q)break;here.splice(q.at,0,item(q.q));used.add(q.q.id);change.added.push(q.q.id)}
      const tail=[];if(sets){tail.push({type:'practice',title:'Core set',sets:{rounds:sets,hold},items:pair.map(item)});change.core={sets,hold,positions:pair.map(p=>p.id)}}
      if(tail.length&&cool.length)tail.push({type:'practice',title:'Cool-down',sets:{rounds:1,hold:mid(Math.floor(b.practice*60*.25/cool.reduce((s,x)=>s+sides(P(x)),0)),20,60)},items:cool});else last.items.push(...cool);
      const at=blocks.indexOf(last)+1;blocks.splice(at,0,...tail);
      if(!last.items.length)blocks.splice(blocks.indexOf(last),1);
    }
  }
  // 5. Much time and few positions: add fitting stretches, so that the same round does not come back too often.
  if(!fixed)for(let n=0;n<5;n++){const x=practice.filter(y=>y.items.length).at(-1), now=practice.flatMap(y=>y.items);if(!x)break;
    if(b.practice*60/now.reduce((s,y)=>s+y.seconds*sides(all[y.position]),0)<=(i<3?3.2:5))break; // strong sessions repeat rather than thin out the strength work
    const helps=new Set(now.flatMap(y=>all[y.position].helps)), at=Math.max(1,x.items.length-1), prev=all[x.items[at-1].position];
    const q=Object.values(lib).filter(q=>!strong(q)&&q.kind!=='rest'&&allowed(q)&&safe(q)&&!used.has(q.id)&&q.blocks.includes('practice')).map(q=>({q,score:q.helps.filter(h=>helps.has(h)).length-rough(prev,q)*2-(x.items[at]?rough(q,all[x.items[at].position])*2:0)})).sort((a,c)=>c.score-a.score||(a.q.id<c.q.id?-1:1))[0];
    if(!q)break;x.items.splice(at,0,item(q.q));used.add(q.q.id);change.added.push(q.q.id)}
  // 6. Few warm-up positions for a long warm-up: add some that prepare for the exercises, where they fit best.
  const warmup=blocks.find(x=>x.type==='warmup');
  if(!fixed&&warmup)for(const {position,seconds} of suggest(blocks.filter(x=>x.type==='practice').flatMap(x=>x.items))){const l=warmup.items, p=all[position];
    if(l.slice(1).reduce((s,y)=>s+y.seconds*sides(all[y.position]),0)*2>=b.warm*60)break;
    if(!p||p.kind==='rest'||used.has(p.id)||!allowed(p)||!safe(p))continue;
    let at=l.length,least=1e9;for(let k=1;k<=l.length;k++){const a=all[l[k-1].position],c=l[k]&&all[l[k].position],cost=rough(a,p)+(c?rough(p,c)-rough(a,c):0);if(cost<=least){least=cost;at=k}}
    l.splice(at,0,{position:p.id,seconds});used.add(p.id);change.warmed.push(p.id)}
  const positions={};for(const x of blocks)for(const y of x.items)positions[y.position]=session.positions[y.position]||all[y.position];
  return{...b,change,session:{...session,blocks,positions},
    tune:{warm:Math.round(b.warm*60),rest:Math.round(b.rest*60),strength:rules.strength[i]||.6,strongMax:rules.strongMax[i]||30,softMax:rules.softMax[i]}};
}
