/* Draws a yoga figure from a short description, so that all pictures share one style.
   Units: x 0..240, y up from the mat. Angles in degrees: 0 = right, 90 = up. */
const L={thigh:38,shin:38,torso:46,up:24,fore:22,hand:7,foot:12,neck:17,head:9.5};
const rad=d=>d*Math.PI/180, at=(p,a,l)=>[p[0]+Math.cos(rad(a))*l,p[1]+Math.sin(rad(a))*l];
const n=v=>+v.toFixed(1), H=184;
const ang=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI;
function ik(p,t,l1,l2,bend=1){let d=Math.hypot(t[0]-p[0],t[1]-p[1]);const m=l1+l2-.2;const a=ang(p,t);if(d>m)d=m;if(d<Math.abs(l1-l2)+.5)d=Math.abs(l1-l2)+.5;
  const c=Math.acos((l1*l1+d*d-l2*l2)/(2*l1*d))*180/Math.PI,j=at(p,a+bend*c,l1);return[j,at(p,a,d)]}
/* A limb is {a:[deg,deg],e:deg}, {to:[x,y],bend:±1,e:deg} or {pts:[[x,y],[x,y]],e:deg}; e is the angle of the hand or foot. */
function limb(p,s,l1,l2,l3){let j,k;if(s.pts)[j,k]=s.pts;else if(s.to)[j,k]=ik(p,s.to,l1,l2,s.bend);else{j=at(p,s.a[0],l1);k=at(j,s.a[1],l2)}
  const e=s.e??ang(j,k);return[p,j,k,s.end===0?k:at(k,e,l3*(s.end??1))]}
/* tapered piece between two circles */
function cap(a,b,r1,r2){const d=Math.hypot(b[0]-a[0],b[1]-a[1]);if(d<.5)return circ(a,Math.max(r1,r2));const t=Math.atan2(b[1]-a[1],b[0]-a[0]),c=Math.acos(Math.max(-1,Math.min(1,(r1-r2)/d)));
  const P=(o,r,x)=>[o[0]+Math.cos(x)*r,o[1]+Math.sin(x)*r],q=[P(a,r1,t+c),P(b,r2,t+c),P(b,r2,t-c),P(a,r1,t-c)].map(v=>n(v[0])+' '+n(H-v[1]));
  return`M${q[0]}L${q[1]}A${r2} ${r2} 0 0 1 ${q[2]}L${q[3]}A${r1} ${r1} 0 1 1 ${q[0]}Z`}
const circ=(c,r)=>`M${n(c[0]-r)} ${n(H-c[1])}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0Z`;
const path=(cls,...d)=>`<path class="${cls}" d="${d.join('')}"/>`;
const leg=(q,f)=>path('l'+f,cap(q[0],q[1],8.2,5.8),cap(q[1],q[2],5.8,3.9))+path('s'+f,cap(q[2],q[3],3.4,2.4));
const arm=(q,f)=>path('s'+f,cap(q[0],q[1],4.4,3.5),cap(q[1],q[2],3.5,2.6),cap(q[2],q[3],2.7,2));
const STYLE=`.t{fill:#e39a2d}.l1{fill:#4a4196}.l0{fill:#362f70}.s1{fill:#d29a78}.s0{fill:#ad7857}.h{fill:#2e2447}.m{fill:#b9b2d6}.w{fill:none;stroke:#b9b2d6;stroke-width:4;stroke-linecap:round}@media(prefers-color-scheme:dark){.l1{fill:#978ce6}.l0{fill:#6b61b3}.h{fill:#6a4a3c}.m{fill:#4b4568}.w{stroke:#4b4568}}`;
export function figure(f){
  const front=f.view==='front', hw=front?6:0, sw=front?12:0;
  const p=f.p, t=f.t??90, S=at(p,t,L.torso*(f.torso??1)), side=t-90;
  const hips=[[p[0]-hw,p[1]],[p[0]+hw,p[1]]], sh=[at(at(S,t,-3+(f.shrug??0)),side+180,sw),at(at(S,t,-3+(f.shrug??0)),side,sw)];
  const b=f.b??0, C=at(at(p,t,L.torso/2),t+90,b);
  const curve=[];for(let i=0;i<=10;i++){const u=i/10,v=1-u;curve.push([v*v*p[0]+2*v*u*C[0]+u*u*S[0],v*v*p[1]+2*v*u*C[1]+u*u*S[1]])}
  let torso='';
  if(front){const P=(o,a,l)=>at(o,a,l),q=[at(p,side+180,13),at(at(p,t,20),side+180,10.5),at(S,side+180,15),at(S,side,15),at(at(p,t,20),side,10.5),at(p,side,13)].map(v=>n(v[0])+' '+n(H-v[1]));
    torso=path('l1',cap(hips[0],hips[1],8.5,8.5))+`<path class="t" d="M${q[0]}Q${q[1]} ${q[2]}Q${n(S[0]+Math.cos(rad(t))*5)} ${n(H-S[1]-Math.sin(rad(t))*5)} ${q[3]}Q${q[4]} ${q[5]}Z"/>`+path('l1',cap(hips[0],hips[1],8,8))+(Math.abs(side)>15?path('l1',circ(p,12.5)):'')}
  else{const R=u=>u<.45?8.6-u*2.6:7.4+(u-.45)*2.4;const seg=[];for(let i=1;i<10;i++)seg.push(cap(curve[i],curve[i+1],n(R(i/10)),n(R((i+1)/10))));torso=path('l1',cap(p,curve[2],8.8,8.2))+path('t',...seg)}
  const ha=f.h??t, hd=at(S,ha,L.neck), neck=path('s1',cap(S,at(S,ha,10),4,3.6));
  const face=f.face??1; // 1: looks to the clockwise side of the head axis
  const bun=front?at(hd,ha,9.5):at(hd,ha+face*(f.bun??118),9.5);
  const head=path('h',circ(bun,4.2))+path('s1',circ(hd,L.head))+(f.back&&front?path('h',circ(hd,L.head+.3)):f.back||front?`<path class="h" d="${hair(hd,ha,front?0:face*62,front?200:190)}"/>`:`<path class="h" d="${hair(hd,ha,face*62,190)}"/>`);
  const legs=f.legs.map((s,i)=>limb(hips[i],s,L.thigh,L.shin,L.foot)), arms=f.arms.map((s,i)=>limb(sh[i],s,L.up,L.fore,L.hand));
  const near=front?1:0; const [A0,A1]=arms.map((q,i)=>arm(q,front||i===near?1:0)), [G0,G1]=legs.map((q,i)=>leg(q,front||i===near?1:0));
  let o=front?[G0,G1,f.armsBehind?A0+A1:'',torso,neck,head,f.armsBehind?'':A0+A1]:[A1,f.nearBehind?G1+G0:G1,torso,f.nearBehind?'':G0,neck,head,A0];
  if(f.legsFront)o=[torso,neck,head,A0+A1,G0+G1]; if(f.headLast)o=[A1,G1,torso,G0,A0,neck,head];
  const mat=f.top?`<rect class="m" x="30" y="16" width="${180}" height="${168}" rx="12" opacity=".45"/>`:`<rect class="m" x="14" y="${H}" width="212" height="5" rx="2.5"/>`;
  const g=o.join('');
  return`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 196"><style>${STYLE}</style>${mat}${f.extra??''}${g}</svg>`;
}
/* hair: a filled part of the head circle, centred on an angle from the head axis */
function hair(c,ha,off,span){const r=L.head+.3,a=ha+off-span/2,b=ha+off+span/2,p=at(c,a,r),q=at(c,b,r),k=at(c,ha+off,span>195?1.5:1);
  return`M${n(p[0])} ${n(H-p[1])}A${r} ${r} 0 ${span>180?1:0} 0 ${n(q[0])} ${n(H-q[1])}Q${n(k[0])} ${n(H-k[1])} ${n(p[0])} ${n(H-p[1])}Z`}
