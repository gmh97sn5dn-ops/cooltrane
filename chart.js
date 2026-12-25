/* A curve over time that shows its values on touch. samples: [[second, value], ...]
   bands: [{from, to, cls}] colours parts of the scale.
   blocks: [{from, to, label}] marks parts of the session. zero: the scale starts at 0. */
import {h,clock} from './ui.js';
const NS='http://www.w3.org/2000/svg',sv=(t,a,x)=>{const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,a[k]);if(x!=null)e.textContent=x;return e};
export function chart(S,{unit,about,blocks=[],zero=false,bands=[]}){
  const W=600,HT=230,L=40,R=8,T=32,B=26,x1=S.at(-1)[0],V=S.map(x=>x[1]),lo=zero?0:Math.floor((Math.min(...V)-4)/20)*20,top=Math.max(...V)+4,by=top-lo>400?100:top-lo>200?50:top-lo>80?40:20,hi=zero?Math.max(1,Math.ceil(top/by))*by:Math.ceil(top/20)*20,X=t=>L+(W-L-R)*Math.max(0,Math.min(1,t/x1)),Y=v=>T+(HT-T-B)*(1-(v-lo)/(hi-lo));
    const g=sv('svg',{viewBox:`0 0 ${W} ${HT}`,class:'chart',role:'img','aria-label':about});
    for(const b of bands){const a=Math.min(hi,b.to),z=Math.max(lo,b.from);if(a>z)g.append(sv('rect',{x:L,width:W-L-R,y:Y(a),height:Y(z)-Y(a),class:b.cls}))}
    blocks.forEach((b,i)=>{const a=X(b.from),z=X(b.to);if(i&&a>L)g.append(sv('line',{x1:a,x2:a,y1:T-14,y2:HT-B,class:'cut'}));if(z-a>b.label.length*11+8)g.append(sv('text',{x:a+5,y:18},b.label))});
    for(let v=lo;v<=hi;v+=by)g.append(sv('line',{x1:L,x2:W-R,y1:Y(v),y2:Y(v),class:'grid'}),sv('text',{x:L-6,y:Y(v)+5,'text-anchor':'end'},v));
    const st=x1>5400?1800:x1>2400?900:x1>900?300:60;for(let t=0;t<=x1;t+=st)g.append(sv('text',{x:X(t),y:HT-6,'text-anchor':t?X(t)>W-40?'end':'middle':'start'},t/60+(t?'':' min')));
    const gap=Math.max(30,x1/S.length*4);g.append(sv('path',{class:'hr',d:S.map((q,i)=>(i&&q[0]-S[i-1][0]<gap?'L':'M')+X(q[0]).toFixed(1)+' '+Y(q[1]).toFixed(1)).join('')}));
    const cur=sv('line',{y1:T,y2:HT-B,class:'cur',visibility:'hidden'}),dot=sv('circle',{r:5,class:'dot',visibility:'hidden'}),tip=h('p',{class:'soft small tip'},'Touch the line to read a value.');g.append(cur,dot);
    const move=ev=>{const b=g.getBoundingClientRect(),t=((ev.clientX-b.left)/b.width*W-L)/(W-L-R)*x1,q=S.reduce((a,c)=>Math.abs(c[0]-t)<Math.abs(a[0]-t)?c:a);for(const[k,v]of[['x1',X(q[0])],['x2',X(q[0])],['visibility','visible']])cur.setAttribute(k,v);dot.setAttribute('cx',X(q[0]));dot.setAttribute('cy',Y(q[1]));dot.setAttribute('visibility','visible');tip.textContent=`${clock(q[0])}: ${q[1]} ${unit}`};
    g.addEventListener('pointermove',move);g.addEventListener('pointerdown',move);return[g,tip]}
/* Several curves on one scale, or one curve with a dot per point. series: [{label, slot: 1-3, samples: [[x, value], ...]}]
   ticks: [[x, text]] replaces the time axis. show writes a number on the scale, tell(x, values) the line below. */
export function lines(series,{about,tell,show=String,zero=false,dots=false,ticks,hint='Touch the curves to read the values.'}){
  const W=600,HT=230,L=62,R=12,T=16,B=26,all=series.flatMap(s=>s.samples),x1=Math.max(...all.map(x=>x[0]))||1,V=all.map(x=>x[1]);
  let lo=zero?0:Math.min(...V),hi=Math.max(...V);const raw=Math.max(hi-lo,Math.abs(hi)*.05,.01)/4,p=10**Math.floor(Math.log10(raw)),by=[1,2,5,10].map(x=>x*p).find(x=>x>=raw);
  lo=Math.floor(lo/by)*by;hi=Math.max(lo+by,Math.ceil(hi/by)*by);
  const X=x=>L+(W-L-R)*x/x1,Y=v=>T+(HT-T-B)*(1-(v-lo)/(hi-lo)),g=sv('svg',{viewBox:`0 0 ${W} ${HT}`,class:'chart',role:'img','aria-label':about});
  for(let i=0;lo+i*by<=hi+by/2;i++){const v=lo+i*by;g.append(sv('line',{x1:L,x2:W-R,y1:Y(v),y2:Y(v),class:'grid'}),sv('text',{x:L-6,y:Y(v)+5,'text-anchor':'end'},show(+v.toFixed(6))))}
  const st=x1>5400?1800:x1>2400?900:x1>900?300:x1>300?120:60;if(!ticks){ticks=[];for(let t=0;t<=x1;t+=st)ticks.push([t,t/60+(t?'':' min')])}
  for(const[x,text]of ticks)g.append(sv('text',{x:X(x),y:HT-6,'text-anchor':!x?'start':X(x)>W-60?'end':'middle'},text));
  const marks=series.map(s=>{const slot=' s'+(s.slot||1),far=dots?Infinity:Math.max(30,x1/s.samples.length*4);
    g.append(sv('path',{class:'line'+slot,d:s.samples.map((q,i)=>(i&&q[0]-s.samples[i-1][0]<far?'L':'M')+X(q[0]).toFixed(1)+' '+Y(q[1]).toFixed(1)).join('')}));
    if(dots&&s.samples.length<=40)for(const q of s.samples)g.append(sv('circle',{cx:X(q[0]),cy:Y(q[1]),r:4.5,class:'point'+slot}));
    return sv('circle',{r:6,class:'point'+slot,visibility:'hidden'})}),cur=sv('line',{y1:T,y2:HT-B,class:'cur',visibility:'hidden'}),tip=h('p',{class:'soft small tip'},hint);g.append(cur,...marks);
  const move=ev=>{const b=g.getBoundingClientRect(),x=((ev.clientX-b.left)/b.width*W-L)/(W-L-R)*x1,near=S=>S.reduce((a,c)=>Math.abs(c[0]-x)<Math.abs(a[0]-x)?c:a),q=series.map(s=>near(s.samples)),at=q.reduce((a,c)=>Math.abs(c[0]-x)<Math.abs(a[0]-x)?c:a)[0];
    for(const[k,v]of[['x1',X(at)],['x2',X(at)],['visibility','visible']])cur.setAttribute(k,v);
    const vals=q.map((c,i)=>{const on=dots||Math.abs(c[0]-at)<=15;marks[i].setAttribute('visibility',on?'visible':'hidden');marks[i].setAttribute('cx',X(c[0]));marks[i].setAttribute('cy',Y(c[1]));return on?c[1]:null});tip.textContent=tell(at,vals)};
  g.addEventListener('pointermove',move);g.addEventListener('pointerdown',move);return[g,tip]}
