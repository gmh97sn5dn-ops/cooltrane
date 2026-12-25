/* Guided bike sessions: what to ride, how hard, and when to change the resistance. No page here, so tests can run it in Node.
   Effort is a share of your own threshold power (FTP), so the same session grows with you. */
export const TEST_SHARE=.95,WARN=20;
/* A step: minutes, from %, to %, cadence, name, how it feels. test: its average sets the threshold power. */
const s=(min,lo,hi,rpm,name,feel,test=false)=>({seconds:min*60,lo,hi,rpm,name,feel,test});
const easy=min=>s(min,45,55,85,'Easy','Very light, you can chat'),cool=min=>s(min,40,50,80,'Cool down','Let your heart rate come down');
const warm=(a,b,c)=>[s(a,45,55,85,'Warm up','Very light, you can chat'),s(b,60,65,88,'Warm up','Light, breathing a little deeper'),s(c,75,80,90,'Warm up','Brisk, but comfortable')];
const repeat=(n,work,rest)=>Array.from({length:n},(_,i)=>[{...work,name:`${work.name} ${i+1} of ${n}`},...i<n-1?[rest]:[]]).flat();
const base=n=>Array.from({length:n},()=>[s(n===4?20:21,60,70,85,'Steady','You can speak in full sentences'),s(5,70,75,95,'Quicker legs','A little brisker, light on the pedals')]).flat();
export const SESSIONS=[
  {id:'test',name:'Power test',note:'Finds your threshold power, which sets the targets of all other sessions. Ride the 20 minutes as evenly and as hard as you can. Repeat it every four to six weeks.',
    steps:[s(5,45,55,85,'Warm up','Very light, you can chat'),s(3,60,70,90,'Warm up','Light, breathing a little deeper'),s(4,95,100,92,'Hard opener','Hard, but not everything'),easy(5),s(20,100,110,90,'Test','As hard as you can hold for 20 minutes',true),cool(8)]},
  {id:'short',name:'Short intervals',note:'Five hard blocks of 3 minutes. Short and intense, raises your ceiling.',steps:[...warm(5,3,2),...repeat(5,s(3,110,115,95,'Hard','Very hard, only single words'),easy(3)),cool(8)]},
  {id:'threshold',name:'Threshold',note:'Three blocks of 10 minutes close to your limit for an hour. The most direct work on your goal.',steps:[...warm(5,4,3),...repeat(3,s(10,95,100,90,'Threshold','Hard and steady, short answers only'),easy(4)),cool(10)]},
  {id:'sweet',name:'Sweet spot',note:'Three blocks of 15 minutes just below threshold. A lot of training for moderate tiredness.',steps:[...warm(6,5,4),...repeat(3,s(15,88,93,90,'Sweet spot','Demanding, but under control'),easy(5)),s(10,60,65,85,'Steady','You can speak in full sentences'),cool(10)]},
  {id:'base',name:'Endurance',note:'Two easy hours. Good with a film.',steps:[s(10,45,55,85,'Warm up','Very light, you can chat'),...base(4),cool(10)]},
  {id:'long',name:'Long endurance',note:'Two and a half easy hours, for the weekend.',steps:[s(10,45,55,85,'Warm up','Very light, you can chat'),...base(5),cool(10)]}];
export const session=id=>SESSIONS.find(x=>x.id===id)||null,length=x=>x.steps.reduce((a,s)=>a+s.seconds,0);
/* Where the session is after so many seconds. next is null in the last step, and step is null after the end. */
export function at(x,seconds){let t=0;for(let i=0;i<x.steps.length;i++){const step=x.steps[i];if(seconds<t+step.seconds)return{i,step,next:x.steps[i+1]||null,into:seconds-t,left:t+step.seconds-seconds};t+=step.seconds}return{i:x.steps.length,step:null,next:null,into:seconds-t,left:0}}
const five=x=>Math.round(x/5)*5;
export const watts=(step,ftp)=>ftp&&!step.test?{lo:five(step.lo*ftp/100),hi:Math.max(five(step.hi*ftp/100),five(step.lo*ftp/100)+5)}:null;
/* 1: harder, -1: easier, 0: about the same */
export const turn=(a,b)=>{const d=(b.lo+b.hi-a.lo-a.hi)/2;return d>3?1:d<-3?-1:0};

/* ---------- which resistance gives which power, learned from your own riding ---------- */
/* g[level] = {n, k}: k is power per turn of the pedals. Power follows a change with a delay, so the first seconds do not count. */
export function learn(g,live,mem){const r=live.resistance;if(r===undefined)return;if(mem.r!==r){mem.r=r;mem.n=0;return}if(++mem.n<8||!(live.cadence>50)||!(live.power>15))return;
  const o=g[r]??={n:0,k:0};o.n++;o.k+=(live.power/live.cadence-o.k)*Math.max(1/o.n,.02)}
/* {level} for a target, {above}/{below} when it lies outside what you have ridden so far, null when nothing is known */
export function level(g,power,rpm){const l=Object.entries(g).filter(([,o])=>o.n>=10).map(([r,o])=>[+r,o.k*rpm]).sort((a,b)=>a[0]-b[0]);if(!l.length)return null;
  const close=l.reduce((a,b)=>Math.abs(b[1]-power)<Math.abs(a[1]-power)?b:a);if(Math.abs(close[1]-power)<=power*.06)return{level:close[0]};
  for(let i=1;i<l.length;i++){const[a,p]=l[i-1],[b,q]=l[i];if(p<power&&power<q)return{level:Math.round(a+(b-a)*(power-p)/(q-p))}}
  return power>l.at(-1)[1]?{above:l.at(-1)[0]}:power<l[0][1]?{below:l[0][0]}:{level:close[0]}}
export const say=x=>!x?'':x.level!==undefined?`about level ${x.level}`:x.above!==undefined?`above level ${x.above}`:`below level ${x.below}`;

/* What to do right now. power and cadence: means of the last seconds. Quiet at the start of a step, while you still adjust. */
export function advice(step,ftp,power,cadence,into){const w=watts(step,ftp);if(!w||power==null||into<15)return null;
  if(power<w.lo*.96)return cadence!=null&&cadence<step.rpm-8?['up','Pedal a little faster']:['up','Turn the resistance up a little'];
  if(power>w.hi*1.04)return cadence!=null&&cadence>step.rpm+8?['down','Pedal a little slower']:['down','Turn the resistance down a little'];
  return['ok','On target']}

/* ---------- heart rate ---------- */
export const ZONES=[['white','White','easy',0],['green','Green','steady',.7],['orange','Orange','hard',.8],['red','Red','very hard',.9]];
/* The zones in beats: [{key, name, note, from, to}]; to is the last beat that still belongs to it */
export const zones=max=>max?ZONES.map(([key,name,note,f],i)=>({key,name,note,from:Math.round(f*max),to:ZONES[i+1]?Math.round(ZONES[i+1][3]*max)-1:Infinity})):[];
export const zone=(bpm,max)=>zones(max).findLast?.(z=>bpm>=z.from)||[...zones(max)].reverse().find(z=>bpm>=z.from)||null;
/* Seconds per zone from the points of a curve */
export function inZones(S,max){const z=zones(max).map(x=>({...x,seconds:0}));S.forEach(([t,b],i)=>{const d=Math.min(60,i?t-S[i-1][0]:S[1]?S[1][0]-t:0),o=[...z].reverse().find(x=>b>=x.from);if(o)o.seconds+=Math.max(0,d)});return z}
