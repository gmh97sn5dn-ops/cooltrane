/* A curve over time that shows its values on touch. samples: [[second, value], ...]
   blocks: [{from, to, label}] marks parts of the session. zero: the scale starts at 0. */
import {h,clock} from './ui.js';
const NS='http://www.w3.org/2000/svg',sv=(t,a,x)=>{const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,a[k]);if(x!=null)e.textContent=x;return e};
export function chart(S,{unit,about,blocks=[],zero=false}){
  const W=600,HT=230,L=40,R=8,T=32,B=26,x1=S.at(-1)[0],V=S.map(x=>x[1]),lo=zero?0:Math.floor((Math.min(...V)-4)/20)*20,top=Math.max(...V)+4,by=top-lo>400?100:top-lo>200?50:top-lo>80?40:20,hi=zero?Math.max(1,Math.ceil(top/by))*by:Math.ceil(top/20)*20,X=t=>L+(W-L-R)*Math.max(0,Math.min(1,t/x1)),Y=v=>T+(HT-T-B)*(1-(v-lo)/(hi-lo));
    const g=sv('svg',{viewBox:`0 0 ${W} ${HT}`,class:'chart',role:'img','aria-label':about});
    blocks.forEach((b,i)=>{const a=X(b.from),z=X(b.to);if(i&&a>L)g.append(sv('line',{x1:a,x2:a,y1:T-14,y2:HT-B,class:'cut'}));if(z-a>b.label.length*11+8)g.append(sv('text',{x:a+5,y:18},b.label))});
    for(let v=lo;v<=hi;v+=by)g.append(sv('line',{x1:L,x2:W-R,y1:Y(v),y2:Y(v),class:'grid'}),sv('text',{x:L-6,y:Y(v)+5,'text-anchor':'end'},v));
    const st=x1>5400?1800:x1>2400?900:x1>900?300:60;for(let t=0;t<=x1;t+=st)g.append(sv('text',{x:X(t),y:HT-6,'text-anchor':t?X(t)>W-40?'end':'middle':'start'},t/60+(t?'':' min')));
    const gap=Math.max(30,x1/S.length*4);g.append(sv('path',{class:'hr',d:S.map((q,i)=>(i&&q[0]-S[i-1][0]<gap?'L':'M')+X(q[0]).toFixed(1)+' '+Y(q[1]).toFixed(1)).join('')}));
    const cur=sv('line',{y1:T,y2:HT-B,class:'cur',visibility:'hidden'}),dot=sv('circle',{r:5,class:'dot',visibility:'hidden'}),tip=h('p',{class:'soft small tip'},'Touch the line to read a value.');g.append(cur,dot);
    const move=ev=>{const b=g.getBoundingClientRect(),t=((ev.clientX-b.left)/b.width*W-L)/(W-L-R)*x1,q=S.reduce((a,c)=>Math.abs(c[0]-t)<Math.abs(a[0]-t)?c:a);for(const[k,v]of[['x1',X(q[0])],['x2',X(q[0])],['visibility','visible']])cur.setAttribute(k,v);dot.setAttribute('cx',X(q[0]));dot.setAttribute('cy',Y(q[1]));dot.setAttribute('visibility','visible');tip.textContent=`${clock(q[0])}: ${q[1]} ${unit}`};
    g.addEventListener('pointermove',move);g.addEventListener('pointerdown',move);return[g,tip]}
