/* The training part of the Bike tab: choosing a session, and the panel that tells you what to do.
   Everything is said on screen, without sound, so that a film can go on. Your own values stay on this device. */
import * as db from './store.js';
import {h,open,dlg,clock,toast,link,state} from './ui.js';
import {past} from './catalog.js';
import {SESSIONS,session,length,at,watts,turn,learn,level,say,advice,WARN,TEST_SHARE,zones,zone,inZones} from './training.js';

const LIMITS={max:[120,230],kg:[30,250],ftp:[50,600],goal:[1,7]};
export const me=()=>({goal:3,...db.pref.get('body',{})});
const change=o=>db.pref.set('body',{...db.pref.get('body',{}),...o});
export const chosen=()=>session(db.pref.get('training',null));
const SOURCES=[{title:'BikeRadar: the 20-minute test, power zones and interval sessions',url:'https://www.bikeradar.com/road/gear/article/ftp-for-cycling-what-functional-threshold-power-means-how-to-test-it-and-how-to-improve-it-48624/'},{title:'Polar: heart rate zones',url:'https://www.polar.com/en/guide/heart-rate-zones'},{title:'Harvard Health: high-intensity exercise and your heart',url:'https://www.health.harvard.edu/heart-health/high-intensity-exercise-and-your-heart'}];

/* The session as bars: wider is longer, taller is harder. */
const NS='http://www.w3.org/2000/svg',sv=(t,a)=>{const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,a[k]);return e};
export function profile(x,mark=false){const all=length(x),g=sv('svg',{viewBox:'0 0 600 60',preserveAspectRatio:'none',class:'profile','aria-hidden':'true'});let t=0;
  for(const s of x.steps){const a=t/all*600,w=s.seconds/all*600,p=(s.lo+s.hi)/2,y=p/115*56;g.append(sv('rect',{x:a+.8,y:60-y,width:Math.max(1,w-1.6),height:y,class:p>=85?'hard':'soft'}));t+=s.seconds}
  if(mark)g.append(g.mark=sv('line',{y1:0,y2:60,x1:0,x2:0,class:'at'}));return g}
const wkg=(w,kg)=>(w/kg).toFixed(1)+' W/kg';
function standing(){const b=me();if(!b.kg)return'Enter your weight to see how far you are from your goal.';const aim=Math.round(b.goal*b.kg);
  return b.ftp?`Your threshold power is ${b.ftp} W, that is ${wkg(b.ftp,b.kg)}. Your goal of ${b.goal} W/kg means ${aim} W${b.ftp>=aim?'. Reached!':`, ${aim-b.ftp} W more.`}`:`Your goal of ${b.goal} W/kg means ${aim} W. Ride the power test first to find out where you are.`}

/* Your own values. They are changed in Personal settings and only shown elsewhere. */
const legend=()=>{const z=zones(me().max);return h('p',{class:'zones small'},z.length?z.map((x,i)=>h('span',{class:'z-'+x.key},`${x.name}: ${i?x.to===Infinity?`from ${x.from}`:`${x.from} to ${x.to}`:`below ${z[1].from}`}`)):['Enter your highest heart rate to see the heart rate in colours.'])};
export function aboutYou(){const b=me();let colours=legend();const text=h('p',{},standing()),field=(k,name,unit,step=1)=>h('label',{},`${name} (${unit})`,h('input',{type:'number',inputmode:'decimal',step,min:LIMITS[k][0],max:LIMITS[k][1],value:b[k]??'',onchange:e=>{const v=parseFloat(e.target.value.replace(',','.'));
    if(e.target.value&&!(v>=LIMITS[k][0]&&v<=LIMITS[k][1])){toast(`Please enter a value from ${LIMITS[k][0]} to ${LIMITS[k][1]}.`);e.target.value=me()[k]??'';return}change({[k]:e.target.value?v:undefined});text.textContent=standing();const n=legend();colours.replaceWith(n);colours=n}}));
  return[text,h('div',{class:'pair'},field('kg','Weight','kg',.1),field('max','Highest heart rate','bpm'),field('ftp','Threshold power','W'),field('goal','Goal','W/kg',.1)),colours,
    h('p',{class:'soft small',style:{marginTop:'8px'}},'Used for the bike trainings and the heart rate colours. These values stay on this device. The power test fills in the threshold power for you.')]}

export async function trainings(pick){const last=new Map();for(const e of await past())if(e.training&&!last.has(e.training.id))last.set(e.training.id,e.start);
  const choose=id=>{db.pref.set('training',id);dlg.close();pick()};
  open('Training',h('p',{},standing()),legend(),h('button',{class:'btn',type:'button',style:{marginTop:'12px'},onclick:()=>{state.tab='me';dlg.close()}},'Change your values'), // closing redraws the screen
    h('h2',{},'Sessions'),h('ul',{class:'list'},SESSIONS.map(x=>h('li',{},h('button',{class:'sess train',type:'button',onclick:()=>choose(x.id)},h('span',{class:'grow'},h('b',{},`${x.name}, ${Math.round(length(x)/60)} min`),h('span',{class:'soft small'},x.note),profile(x),last.has(x.id)?h('span',{class:'soft small'},'Last time: '+new Date(last.get(x.id)).toLocaleDateString()):null))))),
    h('button',{class:'btn',type:'button',style:{marginTop:'14px'},onclick:()=>choose(null)},'Ride freely, without a session'),
    h('h2',{},'A week that fits your goal'),h('p',{},'Three rides with a rest day after each hard one: short intervals, then threshold or sweet spot, then an endurance ride. If you are new to hard sessions, start with sweet spot and endurance for the first two weeks.'),
    h('p',{class:'note'},'The power test and the intervals are very hard efforts. If you have a heart condition, a risk of one, or have not trained hard for a long time, ask your doctor first. Stop at once if you feel chest pain, dizziness or unusual shortness of breath.'),
    h('h2',{},'Sources'),h('ul',{class:'src'},SOURCES.map(link)),h('p',{class:'soft small'},'The order and length of the blocks are our own mix of these. General information, not medical advice.'))}

/* Before the ride: the chosen session, or the offer to choose one */
export function card(redraw){const x=chosen(),b=h('button',{class:'btn',type:'button',onclick:()=>trainings(redraw)},x?'Change':'Choose a training');
  return h('div',{class:'panel plan'},h('div',{class:'row between'},h('div',{class:'grow'},h('b',{},x?`${x.name}, ${Math.round(length(x)/60)} min`:'Free ride'),h('p',{class:'soft small'},x?me().ftp||x.id==='test'?'Press Start when you are ready.':'Without a power test, the targets are given as a feeling.':'Or let Cooltrane guide you.')),b),x?profile(x):null)}

/* ---------- during the ride ---------- */
let gears=db.pref.get('gears',{}),mem={};
export const planFor=()=>{const x=chosen();return x?{id:x.id,skip:0,ftp:me().ftp||null,test:{t:0,x:0}}:null};
export const keepGears=()=>db.pref.set('gears',gears);
/* Once a second while recording. dt: seconds that counted. */
export function follow(R,live,dt){learn(gears,live,mem);const x=R.plan&&session(R.plan.id);if(!x||!(dt>0))return;const p=at(x,R.seconds+R.plan.skip);
  if(p.step?.test&&live.power!==undefined){R.plan.test.t+=dt;R.plan.test.x+=live.power*dt}
  // the test counts only when it was ridden (almost) to the end
  const last=x.steps.findIndex(s=>s.test);if(last>=0&&p.i>last&&!R.plan.done){R.plan.done=true;const T=R.plan.test;if(T.t>=x.steps[last].seconds*.95){R.plan.result=Math.round(T.x/T.t*TEST_SHARE);change({ftp:R.plan.result,tested:new Date().toISOString()})}}}
export const trained=R=>{const x=R.plan&&session(R.plan.id);return x?{name:x.name,training:{id:x.id,ftp:R.plan.result||R.plan.ftp,...(R.plan.result&&{tested:true})}}:{}};

const target=(s,ftp)=>{const w=watts(s,ftp);return w?`${w.lo} to ${w.hi} W`:s.feel},knob=(s,ftp)=>{const w=watts(s,ftp);return w?say(level(gears,(w.lo+w.hi)/2,s.rpm)):''};
/* mean: function(key) giving the mean of the last seconds. Returns {el, paint}. */
export function guide(R,mean,keep){const x=session(R.plan?.id);if(!x)return null;const f=n=>h(n==='main'?'p':'p',{class:'g-'+n}),E={step:f('step'),main:f('main'),sub:f('sub'),hint:f('hint'),next:f('next')},bar=profile(x,true),all=length(x);
  const skip=h('button',{class:'btn',type:'button',onclick:()=>{const p=at(x,R.seconds+R.plan.skip);if(p.step){R.plan.skip+=p.left+.01;keep();paint()}}},'Skip step');
  const el=h('div',{class:'panel guide',role:'group','aria-label':'Training'},E.step,E.main,E.sub,E.hint,bar,h('div',{class:'row between'},h('div',{class:'grow'},E.next),skip)),live=h('p',{class:'sr','aria-live':'polite'}),frame=h('div',{class:'frame',hidden:true});el.append(live,frame);
  const put=(e,t)=>{if(e.textContent!==t)e.textContent=t},arrow=d=>d>0?'▲ ':d<0?'▼ ':'';
  function paint(){const t=R.seconds+R.plan.skip,p=at(x,t),ftp=R.plan.ftp,pos=Math.min(600,t/all*600);bar.mark.setAttribute('x1',pos);bar.mark.setAttribute('x2',pos);let mode='';
    if(!p.step){put(E.step,x.name+' finished');put(E.main,'Well done');put(E.sub,R.plan.result?`Your threshold power is ${R.plan.result} W. The other sessions now use it.`:'Pedal easily for as long as you like, then press Stop.');put(E.hint,'');put(E.next,'');skip.hidden=true}
    else{const s=p.step,n=p.next,d=n?turn(s,n):0,k=knob(s,ftp),before=x.steps[p.i-1],soon=n&&p.left<=WARN&&R.on;
      put(E.step,`${s.name}, ${clock(p.left)} left`);
      if(soon){mode='soon';const kn=knob(n,ftp);put(E.main,`${arrow(d)}Resistance ${d>0?'UP':d<0?'DOWN':'stays'} in\u00a0${Math.ceil(p.left)}\u00a0s`);put(E.sub,`${n.name}: ${target(n,ftp)}, ${n.rpm} rpm${d&&kn?', '+kn:''}`)}
      else if(p.into<8&&before&&turn(before,s)&&R.on){const e=turn(before,s);mode='now';put(E.main,`${arrow(e)}Resistance ${e>0?'UP':'DOWN'} now`);put(E.sub,`${target(s,ftp)}, ${s.rpm} rpm${k?', '+k:''}`)}
      else{put(E.main,target(s,ftp));put(E.sub,`${s.rpm} rpm${k?', '+k:''}${watts(s,ftp)?'. '+s.feel:''}`)}
      const a=!mode&&R.on?advice(s,ftp,mean('power'),mean('cadence'),p.into):null;put(E.hint,a?arrow(a[0]==='up'?1:a[0]==='down'?-1:0)+a[1]:'');E.hint.dataset.kind=a?a[0]:'';
      put(E.next,n?`Then ${Math.round(n.seconds/60)} min: ${n.name}, ${target(n,ftp)}`:'This is the last step.');if(mode&&el.dataset.mode!==mode)live.textContent=E.main.textContent+'. '+E.sub.textContent}
    el.dataset.mode=mode;frame.hidden=mode!=='now'}
  paint();return{el,paint}}

/* ---------- heart rate in colours ---------- */
export const heartZone=bpm=>bpm?zone(bpm,me().max):null;
/* Coloured bands for a heart rate curve, and the time spent in each */
export const heartBands=()=>zones(me().max).map(z=>({from:z.from,to:z.to+1,cls:'b-'+z.key}));
export function zoneTimes(S){const z=S.length>4?inZones(S,me().max):[];return z.length?h('p',{class:'zones small'},z.map(x=>h('span',{class:'z-'+x.key},`${x.name}, ${x.note}: ${clock(Math.round(x.seconds))} min`))):null}
