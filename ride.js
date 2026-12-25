/* One recorded ride: adds up what the bike sends. No page and no Bluetooth here, so tests can run it in Node. */
const EVERY=5,LATE=6000,KEYS=['power','cadence','speed','heart','resistance'];
const sum=()=>Object.fromEntries(KEYS.map(k=>[k,{t:0,x:0}])),mean=(s,digits=0)=>s?.t?+(s.x/s.t).toFixed(digits):null;
export const newRide=(id,now)=>({id,start:new Date(now).toISOString(),on:true,at:now,seconds:0,distance:0,energy:0,last:null,all:sum(),part:sum(),since:0,max:{},samples:[]});
/* Bikes count distance and energy themselves. The counter may start again at 0 in between. */
const more=(now,then)=>now===undefined||then===undefined?0:now>=then?now-then:now;
/* Call about once a second. fresh: is the bike sending right now? While it is not, nothing is counted.
   After a gap (phone locked, connection lost) the bike's own clock and counters tell what was ridden meanwhile. */
export function step(r,now,live,fresh){
  if(!r.on||!fresh)return r;
  const ms=now-r.at,gap=ms>LATE,was=r.last||{},dt=!gap?Math.max(0,ms)/1000:live.elapsed>was.elapsed?Math.min(ms/1000,live.elapsed-was.elapsed):0;
  r.at=now;r.seconds+=dt;r.last={distance:live.distance,energy:live.energy,elapsed:live.elapsed};
  r.distance+=live.distance!==undefined?more(live.distance,was.distance):gap?0:(live.speed||0)/3.6*dt;r.energy+=more(live.energy,was.energy);
  if(gap){flush(r);r.since=r.seconds;return r}
  for(const k of KEYS){const x=live[k];if(x===undefined)continue;r.part[k]??={t:0,x:0};r.all[k]??={t:0,x:0};r.part[k].t+=dt;r.part[k].x+=x*dt;
    if(k!=='cadence'||x>0){r.all[k].t+=dt;r.all[k].x+=x*dt} // average cadence: only while pedalling
    if(!(r.max[k]>=x))r.max[k]=x}
  if(r.seconds-r.since>=EVERY)flush(r);return r}
/* A point of the curve: [second, power, cadence, speed, heart rate, resistance], each the mean of the last 5 seconds */
function flush(r){if(KEYS.some(k=>r.part[k]?.t>=1))r.samples.push([Math.round(r.seconds),mean(r.part.power),mean(r.part.cadence),mean(r.part.speed,1),mean(r.part.heart),mean(r.part.resistance)]);r.part=sum();r.since=r.seconds}
export function pause(r,now){r.on=false;r.at=now;flush(r);return r}
export function resume(r,now){r.on=true;r.at=now;r.last=null;return r}
/* The entry for the history. Heart rate has the same form as one imported from Polar, so it is shown the same way. */
export function entry(r,now,sensor='Heart rate sensor'){flush(r);const beats=r.samples.filter(x=>x[4]!=null).map(x=>[x[0],x[4]]),s=Math.round(r.seconds),iso=new Date(now).toISOString();
  return{id:r.id,name:'Bike ride',discipline:'bike',start:r.start,updated:iso,seconds:s,wall:Math.max(s,Math.round((now-Date.parse(r.start))/1000)),complete:true,positions:[],feel:null,hurts:null,note:'',
    ...(beats.length&&{heart:{from:sensor,start:r.start,seconds:s,sport:'Bike ride',calories:null,avg:mean(r.all.heart),max:r.max.heart,samples:beats}}),
    ride:{distance:Math.round(r.distance),energy:Math.round(r.energy)||null,avg:{power:mean(r.all.power),cadence:mean(r.all.cadence),resistance:mean(r.all.resistance,1),speed:s&&r.distance?+(r.distance/s*3.6).toFixed(1):mean(r.all.speed,1)},max:{power:r.max.power,cadence:r.max.cadence,speed:r.max.speed},samples:r.samples.map(x=>[...x.slice(0,4),x[5]??null])}}}
