import {h,ib,icon,ICON,pic,clock,stepper,open,dlg,about,nameOf,AREAS,BLOCK} from './ui.js';
import {LIB,slim} from './catalog.js';
import {suggestWarmup} from './warmup.js';
import {pair,place,review,between} from './check.js';
ICON.grip='M9 6v.01M15 6v.01M9 12v.01M15 12v.01M9 18v.01M15 18v.01';
/* The prep space: blocks as lanes, a tray with all positions, drag and drop by touch, mouse or keyboard. The hints come from check.js.
   d: the session being edited, changed in place. P(id): a position. search(block,add): opens the full catalogue. changed(): called after every change. */
const HOLD=280, SLOP=8; // milliseconds of pressing before a card lifts, pixels of movement that count as a swipe

export function prepSpace(d,P,{search,changed}){
  let lane=d.blocks.find(b=>!b.items.length)||d.blocks.find(b=>b.type==='practice')||d.blocks[0],show='fits',G=null,swallow=false;const past=[];
  const root=h('div',{class:'prep-space'}),lanes=h('div',{class:'lanes'}),note=h('p',{class:'soft small',role:'status'}),tray=h('aside',{class:'tray','aria-label':'Positions to add'}),filters=h('div',{class:'strip'}),tiles=h('div',{class:'tiles'}),say=h('p',{class:'sr',role:'status'});
  const undo=h('button',{class:'link',type:'button',onclick:()=>{const s=past.pop();if(!s)return;const at=d.blocks.indexOf(lane);d.blocks=JSON.parse(s.blocks);d.ok=JSON.parse(s.ok);lane=d.blocks[Math.min(at,d.blocks.length-1)]||d.blocks[0];draw()}},'Undo');
  const wide=()=>matchMedia('(min-width:700px)').matches;
  const label=b=>{const same=d.blocks.filter(x=>x.type===b.type);return BLOCK[b.type]+(same.length>1?' '+(same.indexOf(b)+1):'')};

  /* ---------- changes, all of them can be undone ---------- */
  let lastTag=null;
  function change(fn,tag=null){if(!tag||tag!==lastTag)past.push({blocks:JSON.stringify(d.blocks),ok:JSON.stringify(d.ok||[])});lastTag=tag;if(past.length>60)past.shift();fn();draw()}
  const fresh=p=>{d.positions[p.id]??=slim(p);return{position:p.id,seconds:p.seconds}};
  const end=b=>b.type==='close'&&b.items.at(-1)?.position==='savasana'?b.items.length-1:b.items.length; // new ones go before savasana
  const add=(p,b=lane,i=end(b))=>{change(()=>{b.items.splice(i,0,fresh(p));lane=b});say.textContent=`${nameOf(p)} added to ${label(b)}`};
  const drop=it=>change(()=>{for(const b of d.blocks){const i=b.items.indexOf(it);if(i>=0)b.items.splice(i,1)}});
  // Fits the exercises below it. Undo brings the earlier warm-up back.
  function suggest(b){const l=suggestWarmup(d.blocks.filter(x=>x.type==='practice').flatMap(x=>x.items),LIB);if(!l.length)return;change(()=>{b.items=l.map(x=>({...fresh(LIB[x.position]),seconds:x.seconds}));lane=b});say.textContent=`Warm-up with ${l.length} positions added`}
  function move(it,to,i){change(()=>{const from=d.blocks.find(b=>b.items.includes(it)),at=from.items.indexOf(it);from.items.splice(at,1);to.items.splice(from===to&&at<i?i-1:i,0,it);lane=to})}
  function nudge(it,by){const b=d.blocks.find(b=>b.items.includes(it)),bi=d.blocks.indexOf(b),i=b.items.indexOf(it)+by;
    if(i>=0&&i<b.items.length)move(it,b,by>0?i+1:i);else{const n=d.blocks[bi+by];if(!n)return;move(it,n,by>0?0:n.items.length)}
    const nb=d.blocks.find(b=>b.items.includes(it));say.textContent=`${nameOf(P(it.position))}, ${nb.items.indexOf(it)+1} of ${nb.items.length} in ${label(nb)}`;
    lanes.querySelector(`[data-b="${d.blocks.indexOf(nb)}"][data-i="${nb.items.indexOf(it)}"] .grip`)?.focus()}

  /* ---------- lanes ---------- */
  function warning(w){
    if(w.kept)return h('li',{class:'warn kept'},h('button',{type:'button',onclick:()=>change(()=>{d.ok=d.ok.filter(k=>k!==w.key)})},'Kept as you like it. Show the hint again'));
    const b=d.blocks[w.bi],mid=w.from&&between(w.from,w.to,b.type,LIB,new Set(d.blocks.flatMap(b=>b.items.map(i=>i.position))));
    return h('li',{class:'warn'},h('span',{},h('b',{},w.title),w.text),h('span',{class:'row wrap'},mid?h('button',{type:'button',onclick:()=>add(mid,b,w.i)},`Add ${nameOf(mid)} between`):null,h('button',{type:'button',onclick:()=>change(()=>{(d.ok??=[]).push(w.key)})},'Keep it')))}
  function row(it,b,bi,i){const p=P(it.position),fill=b.type==='close'&&i===b.items.length-1;
    return h('li',{class:'card','data-b':bi,'data-i':i},h('button',{class:'grip',type:'button','aria-label':`Move ${nameOf(p)}. Use the arrow keys, or drag`,onkeydown:e=>{const by={ArrowUp:-1,ArrowDown:1}[e.key];if(by){e.preventDefault();nudge(it,by)}}},icon('grip')),
      h('button',{class:'face',type:'button',onclick:()=>sheet(it)},pic(p),h('span',{class:'grow'},h('b',{},nameOf(p)),h('span',{class:'soft small'},fill?'fills the rest of the block':clock(it.seconds)+(p.sided?' each side':'')))),
      ib('x','Remove '+nameOf(p),()=>drop(it)))}
  function draw(){
    const ws=review(d,P),openW=ws.filter(w=>!w.kept).length,np=d.blocks.filter(b=>b.type==='practice').length;
    undo.disabled=!past.length;note.textContent=d.blocks.some(b=>!b.items.length)?'Drag positions from the tray into the blocks, or tap one to add it to the marked block.':openW?`${openW} hint${openW===1?'':'s'} to look at. You decide.`:ws.length?'Nothing else to look at.':'Everything flows well.';
    lanes.replaceChildren(...d.blocks.map((b,bi)=>h('section',{class:'lane'+(b===lane?' on':''),'data-lane':bi},
      h('div',{class:'row between'},h('button',{class:'pick',type:'button','aria-pressed':String(b===lane),onclick:()=>{lane=b;draw()}},label(b)),b.type==='practice'&&np>1?h('button',{class:'link small',type:'button',onclick:()=>change(()=>{d.blocks.splice(bi,1);lane=d.blocks[Math.max(0,bi-1)]})},'Remove block'):h('span',{class:'soft small'},b===lane?'tapping adds here':'')),
      h('ul',{},b.items.length?b.items.flatMap((it,i)=>[...ws.filter(w=>w.bi===bi&&w.i===i).map(warning),row(it,b,bi,i)]):h('li',{class:'empty'},'Drop positions here')),b.type==='warmup'&&d.blocks.some(x=>x.type==='practice'&&x.items.length)?h('button',{class:'link',type:'button',onclick:()=>suggest(b)},b.items.length?'Replace with a suggested warm-up':'Suggest a warm-up'):null)),
      h('button',{class:'link',type:'button',onclick:()=>change(()=>{const b={type:'practice',items:[]};d.blocks.splice(d.blocks.length-1,0,b);lane=b})},'+ Another exercise block'));
    drawTray();changed()}

  /* ---------- tray ---------- */
  function drawTray(){
    const opts={fits:'Fits next',warmup:'Warm-up',practice:'Exercise',close:'Rest',...AREAS},i=end(lane),before=lane.items[i-1]||d.blocks[d.blocks.indexOf(lane)-1]?.items.at(-1),after=lane.items[i],a=before&&P(before.position),z=after&&P(after.position);
    const all=Object.values(LIB),here=new Set(lane.items.map(x=>x.position));
    const list=show==='fits'?all.filter(p=>p.blocks.includes(lane.type)&&!here.has(p.id)&&!place(p,lane.type)&&!(a&&pair(a,p))&&!(z&&pair(p,z))):BLOCK[show]?all.filter(p=>p.blocks.includes(show)):all.filter(p=>p.helps.includes(show));
    const x=filters.scrollLeft,tx=tiles.scrollLeft,ty=tiles.scrollTop;
    filters.replaceChildren(h('button',{class:'chip',type:'button',onclick:()=>{const b=lane;search(b,p=>add(p,b))}},'Search'),...Object.entries(opts).map(([k,t])=>h('button',{class:'chip',type:'button','aria-pressed':String(k===show),onclick:()=>{show=k;tiles.scrollTo(0,0);drawTray()}},t)));
    tiles.replaceChildren(...(list.length?list.map(p=>h('button',{class:'tile',type:'button','data-p':p.id,'aria-label':`Add ${nameOf(p)} to ${label(lane)}`,onclick:()=>add(p)},pic(p),h('span',{},nameOf(p)))):[h('p',{class:'soft small'},'Nothing new flows on from here. Choose another filter.')]));
    filters.scrollLeft=x;tiles.scrollLeft=tx;tiles.scrollTop=ty}

  /* ---------- one position ---------- */
  function sheet(it){const p=P(it.position),mineB=d.blocks.find(b=>b.items.includes(it)),fill=mineB.type==='close'&&mineB.items.at(-1)===it,shut=f=>()=>{dlg.close();f()};
    open(nameOf(p),h('div',{class:'row'},pic(p),h('p',{class:'soft grow'},p.what)),
      fill?null:h('div',{class:'row between',style:{margin:'12px 0'}},h('h3',{},p.sided?'Hold, each side':'Hold'),stepper(it.seconds,{min:10,max:600,by:5,show:clock,label:'Hold'},v=>change(()=>{it.seconds=v},it))),
      d.blocks.length>1?h('div',{},h('h3',{style:{marginTop:'12px'}},'Move to'),h('div',{class:'chips'},d.blocks.filter(b=>b!==mineB).map(b=>h('button',{class:'chip',type:'button',onclick:shut(()=>move(it,b,end(b)))},label(b))))):null,
      h('div',{class:'row wrap',style:{marginTop:'18px'}},h('button',{class:'btn',type:'button',onclick:shut(()=>change(()=>{mineB.items.splice(mineB.items.indexOf(it)+1,0,{...it})}))},'Duplicate'),h('button',{class:'btn',type:'button',onclick:()=>{dlg.classList.remove('sheet');about(p)}},'About'),h('button',{class:'btn bad',type:'button',onclick:shut(()=>drop(it))},'Remove')));
    dlg.classList.add('sheet');dlg.addEventListener('close',()=>{lastTag=null;dlg.classList.remove('sheet')},{once:true})}

  /* ---------- dragging ----------
     Grip: lifts at once. Card: lifts after a short press, so that the page still scrolls. Tray: lifts when pulled towards the blocks. */
  root.addEventListener('pointerdown',e=>{if(G||e.button||!e.isPrimary)return;const t=e.target.closest('.tile'),c=e.target.closest('.card');if(!t&&(!c||e.target.closest('.icon')))return;swallow=false;
    const it=c&&d.blocks[c.dataset.b].items[c.dataset.i];
    G={id:e.pointerId,src:t||c,it,p:t?LIB[t.dataset.p]:P(it.position),x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,touch:e.pointerType!=='mouse',grip:!!e.target.closest('.grip'),tile:!!t,on:false};
    if(G.touch&&!G.grip)G.timer=setTimeout(()=>G&&lift(),HOLD);
    addEventListener('pointermove',moved);addEventListener('pointerup',up);addEventListener('pointercancel',cancel);addEventListener('keydown',esc,true)});
  // Without this, iOS would start to scroll under a lifted card.
  root.addEventListener('touchmove',e=>{if(G?.on&&e.cancelable)e.preventDefault()},{passive:false});
  root.addEventListener('contextmenu',e=>{if(G?.touch||G?.on)e.preventDefault()});
  root.addEventListener('dragstart',e=>e.preventDefault());
  root.addEventListener('click',e=>{if(swallow){swallow=false;e.stopPropagation();e.preventDefault()}},true);
  function moved(e){if(!G||e.pointerId!==G.id)return;G.x=e.clientX;G.y=e.clientY;if(G.on)return follow();
    const dx=Math.abs(G.x-G.x0),dy=Math.abs(G.y-G.y0);if(Math.max(dx,dy)<(G.grip?3:SLOP))return;
    if(!G.touch||G.grip||(G.tile&&(wide()?dx>dy:dy>dx)))lift();else stop()} // otherwise it is a scroll
  function lift(){clearTimeout(G.timer);G.on=true;swallow=true;const r=G.src.getBoundingClientRect(),w=Math.min(r.width,300);
    G.ghost=h('div',{class:'ghost',style:{width:(G.tile?230:w)+'px'}},pic(G.p),h('b',{},nameOf(G.p)));G.gap=h('li',{class:'gap',style:{height:G.tile?'64px':r.height-8+'px'}},h('span',{}));G.since=0;document.body.append(G.ghost);
    if(!G.tile)G.src.classList.add('lifted');root.classList.add('dragging');tray.classList.toggle('bin',!G.tile);document.documentElement.classList.add('grabbing');
    const loop=()=>{if(!G?.on)return;const bottom=wide()?innerHeight-70:tray.getBoundingClientRect().top,over=G.over,E=80;let v=0;if(!over){if(G.y<E)v=-(E-G.y)/6;else if(G.y>bottom-E)v=(G.y-bottom+E)/6}
      // Passing by an edge does not scroll: it takes a short stay there.
      if(!v)G.since=0;else G.since||=performance.now();
      if(v&&performance.now()-G.since>250){scrollBy(0,Math.max(-14,Math.min(14,v)));follow()}G.raf=requestAnimationFrame(loop)};G.raf=requestAnimationFrame(loop);follow()}
  function follow(){G.ghost.style.transform=`translate(${Math.max(4,Math.min(innerWidth-G.ghost.offsetWidth-4,G.x-(G.touch?60:30)))}px,${G.y-(G.touch?74:30)}px)`;
    const tr=tray.getBoundingClientRect();G.over=G.x>=tr.left&&G.x<=tr.right&&G.y>=tr.top&&G.y<=tr.bottom;tray.classList.toggle('hot',G.over);
    if(G.over){G.gap.remove();G.to=null;return}
    let best=null,near=1e9;for(const s of lanes.querySelectorAll('.lane')){const r=s.getBoundingClientRect(),q=G.y<r.top?r.top-G.y:G.y>r.bottom?G.y-r.bottom:0;if(q<near){near=q;best=s}}
    const b=d.blocks[best.dataset.lane],ul=best.querySelector('ul'),cards=[...ul.querySelectorAll('.card')],next=cards.find(c=>{if(c===G.src)return false;const r=c.getBoundingClientRect();return r.top+r.height/2>G.y}),i=next?+next.dataset.i:b.items.length;
    if(G.to?.b===b&&G.to.i===i&&G.gap.isConnected)return;G.to={b,i};next?ul.insertBefore(G.gap,next):ul.append(G.gap);
    const seq=d.blocks.flatMap(x=>x===b?[...x.items.slice(0,i).filter(y=>y!==G.it),null,...x.items.slice(i).filter(y=>y!==G.it)]:x.items.filter(y=>y!==G.it)),n=seq.indexOf(null),a=seq[n-1]&&P(seq[n-1].position),z=seq[n+1]&&P(seq[n+1].position);
    const w=(a&&pair(a,G.p))||(z&&pair(G.p,z))||place(G.p,b.type);G.gap.classList.toggle('odd',!!w);G.gap.firstChild.textContent=w?w.text:a||z?'Flows well':'Drop here'}
  function up(e){if(!G||e.pointerId!==G.id)return;const g=G;if(!g.on)return stop();G.x=e.clientX;G.y=e.clientY;follow();const{to,over}=G;stop();
    if(over){if(!g.tile)drop(g.it)}else if(to){if(g.tile)add(g.p,to.b,to.i);else move(g.it,to.b,to.i)}}
  const cancel=e=>{if(G&&e.pointerId===G.id)stop()},esc=e=>{if(e.key==='Escape'&&G?.on){e.preventDefault();e.stopPropagation();stop()}};
  function stop(){const g=G;G=null;clearTimeout(g.timer);cancelAnimationFrame(g.raf);g.ghost?.remove();g.gap?.remove();g.src.classList.remove('lifted');root.classList.remove('dragging');tray.classList.remove('bin','hot');document.documentElement.classList.remove('grabbing');
    removeEventListener('pointermove',moved);removeEventListener('pointerup',up);removeEventListener('pointercancel',cancel);removeEventListener('keydown',esc,true);if(g.on)setTimeout(()=>swallow=false,60)}

  tray.append(filters,tiles,h('p',{class:'binmsg'},'Drop here to take it out'));
  root.append(h('div',{class:'space'},h('div',{},h('div',{class:'row between status'},note,undo),lanes),tray),say);draw();
  const renamed=()=>root.isConnected?draw():document.removeEventListener('names',renamed);document.addEventListener('names',renamed);return root}
