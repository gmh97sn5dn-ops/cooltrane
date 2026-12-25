/* Reads a training file that was exported from Polar Flow (or another sports app): TCX, GPX or CSV.
   Result: {start, seconds, sport, calories, avg, max, samples:[[second, bpm], ...]} */
const num=x=>{const v=parseFloat(String(x??'').replace(',','.'));return Number.isFinite(v)?v:null};
const hms=t=>{const m=/^(\d+):(\d\d)(?::(\d\d)(?:[.,]\d+)?)?$/.exec(String(t).trim());return m?+m[1]*3600+ +m[2]*60+ +(m[3]||0):null};
export function readTraining(text){
  const t=text.replace(/^\uFEFF/,'').trim();
  const r=t.startsWith('<')?xml(t):/heart|hr \(bpm\)|sport/i.test(t.slice(0,600))?csv(t):null;
  if(!r||!Number.isFinite(+r.start)||!(r.seconds>0))throw Error('This file could not be read. Please export the training from Polar Flow as TCX or CSV.');
  return tidy(r)}
function xml(t){
  const d=new DOMParser().parseFromString(t,'application/xml');if(d.getElementsByTagName('parsererror').length)return null;
  const all=(n,e=d)=>[...e.getElementsByTagNameNS('*',n)],one=(n,e)=>all(n,e)[0]?.textContent.trim();
  const tcx=d.documentElement.localName==='TrainingCenterDatabase',pts=all(tcx?'Trackpoint':'trkpt').map(p=>({at:Date.parse(one(tcx?'Time':'time',p)),bpm:tcx?num(one('Value',all('HeartRateBpm',p)[0]||p)):num(one('hr',p))})).filter(p=>p.at);
  const laps=all('Lap'),begin=Date.parse(laps[0]?.getAttribute('StartTime')||one('Id'))||pts[0]?.at;if(!begin)return null;
  const lapSec=laps.reduce((s,l)=>s+(num([...l.children].find(c=>c.localName==='TotalTimeSeconds')?.textContent)||0),0),cal=laps.reduce((s,l)=>s+(num(one('Calories',l))||0),0);
  return{start:new Date(begin),seconds:Math.max(lapSec,pts.length?(pts.at(-1).at-begin)/1000:0),sport:tcx?all('Activity')[0]?.getAttribute('Sport'):one('type'),calories:cal||null,samples:pts.filter(p=>p.bpm>0).map(p=>[(p.at-begin)/1000,p.bpm])}}
function csv(t){
  const lines=t.split(/\r?\n/),sep=(lines[0].match(/;/g)||[]).length>(lines[0].match(/,/g)||[]).length?';':',';
  const row=l=>{const o=[];let c='',q=false;for(const x of l){if(x==='"')q=!q;else if(x===sep&&!q){o.push(c);c=''}else c+=x}o.push(c);return o.map(v=>v.trim())};
  const H=row(lines[0]).map(x=>x.toLowerCase()),V=row(lines[1]||''),val=n=>V[H.findIndex(x=>x.startsWith(n))];
  let d=/^(\d{4})-(\d\d)-(\d\d)$/.exec(val('date')||'');if(d)d=[+d[1],+d[2],+d[3]];else{const m=/^(\d{1,2})[-./](\d{1,2})[-./](\d{4})$/.exec(val('date')||'');if(!m)return null;d=[+m[3],+m[2],+m[1]]} // Polar writes day-month-year
  const s=hms(val('start time')),len=hms(val('duration'));if(s==null||len==null)return null;
  const h2=lines.findIndex((l,i)=>i>1&&/hr \(bpm\)/i.test(l)),samples=[];
  if(h2>0){const K=row(lines[h2]).map(x=>x.toLowerCase()),ti=K.indexOf('time'),hi=K.indexOf('hr (bpm)');for(const l of lines.slice(h2+1)){const r=row(l),a=hms(r[ti]),b=num(r[hi]);if(a!=null&&b>0)samples.push([a,b])}}
  return{start:new Date(d[0],d[1]-1,d[2],0,0,s),seconds:len,sport:val('sport'),calories:num(val('calories')),avg:num(val('average heart rate')),samples}}
/* Keeps at most 300 points, each the mean of its slice. */
function tidy(r){const s=r.samples.filter(x=>x[0]>=0&&x[1]<250),n=s.length,size=Math.max(1,Math.ceil(n/300)),out=[];
  for(let i=0;i<n;i+=size){const c=s.slice(i,i+size);out.push([Math.round(c.reduce((a,x)=>a+x[0],0)/c.length),Math.round(c.reduce((a,x)=>a+x[1],0)/c.length)])}
  return{start:r.start.toISOString(),seconds:Math.round(r.seconds),sport:sport(r.sport),calories:r.calories?Math.round(r.calories):null,avg:n?Math.round(s.reduce((a,x)=>a+x[1],0)/n):r.avg?Math.round(r.avg):null,max:n?Math.round(s.reduce((m,x)=>Math.max(m,x[1]),0)):null,samples:out}}
const sport=x=>{x=String(x||'').trim();return !x||/^other/i.test(x)?'Training':x.charAt(0).toUpperCase()+x.slice(1).toLowerCase().replace(/_/g,' ')};
/* The session that was running at the same time: at least half of the shorter one has to overlap. */
export function match(tr,entries){const a=+new Date(tr.start),b=a+tr.seconds*1000;let best=null,top=0;
  for(const e of entries){if(!e.session&&!e.ride)continue;const c=+new Date(e.start),d=c+(e.wall||e.seconds)*1000,o=Math.min(b,d)-Math.max(a,c);if(o>top&&o>=.5*Math.min(b-a,d-c)){top=o;best=e}}return best}
