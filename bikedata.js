/* Decodes what a bike sends over Bluetooth. No page and no Bluetooth here, so tests can run it in Node.
   Layouts: Bluetooth SIG, Fitness Machine Service 1.0.1, Cycling Power Service, Cycling Speed and Cadence Service. */
/* Reads numbers one after the other. A message that ends too early gives undefined instead of an error. */
function reader(v,at=0){const take=(n,f)=>{if(at+n>v.byteLength){at=v.byteLength+1;return undefined}const x=f(at);at+=n;return x};
  return{u8:()=>take(1,i=>v.getUint8(i)),u16:()=>take(2,i=>v.getUint16(i,true)),s16:()=>take(2,i=>v.getInt16(i,true)),u24:()=>take(3,i=>v.getUint16(i,true)+v.getUint8(i+2)*65536),u32:()=>take(4,i=>v.getUint32(i,true))}}
const times=(x,f)=>x===undefined?undefined:Math.round(x*f*100)/100;
const known=o=>Object.fromEntries(Object.entries(o).filter(([,x])=>x!==undefined));

/* Indoor Bike Data, 0x2AD2. A bike may spread its values over several messages, so each one returns only what it holds. */
export function indoorBike(v){const r=reader(v),f=r.u16(),o={};if(f===undefined)return o;const has=n=>f>>n&1;
  if(!has(0))o.speed=times(r.u16(),.01); // this bit is the other way round: 0 means the speed is included
  if(has(1))o.avgSpeed=times(r.u16(),.01);
  if(has(2))o.cadence=times(r.u16(),.5);
  if(has(3))o.avgCadence=times(r.u16(),.5);
  if(has(4))o.distance=r.u24();
  if(has(5))o.resistance=r.s16();
  if(has(6))o.power=r.s16();
  if(has(7))o.avgPower=r.s16();
  if(has(8)){const e=r.u16();r.u16();r.u8();if(e!==0xffff)o.energy=e} // 0xffff: the bike does not know
  if(has(9))o.heart=r.u8()||undefined; // 0: no strap
  if(has(10))r.u8();
  if(has(11))o.elapsed=r.u16();
  return known(o)}

/* Turns a crank counter into turns per minute. Time runs in units of 1/1024 s and both counters start again at 0. */
export function crank(){let last=null,rpm,moved=0;
  return(revs,time,now)=>{if(revs===undefined||time===undefined)return undefined;
    if(last){const n=revs-last.revs&0xffff,t=time-last.time&0xffff;
      if(n&&t){const x=n*60*1024/t;if(x<250)rpm=Math.round(x);moved=now}else if(now-moved>3000)rpm=0}else moved=now;
    last={revs,time};return rpm}}

/* Cycling Power Measurement, 0x2A63 */
export function cyclingPower(v,turns,now){const r=reader(v),f=r.u16();if(f===undefined)return{};const o={power:r.s16()};
  if(f&1)r.u8();if(f&4)r.u16();if(f&16){r.u32();r.u16()}
  if(f&32)o.cadence=turns(r.u16(),r.u16(),now);return known(o)}
/* CSC Measurement, 0x2A5B */
export function speedCadence(v,turns,now){const r=reader(v),f=r.u8();if(f===undefined)return{};if(f&1){r.u32();r.u16()}
  return known(f&2?{cadence:turns(r.u16(),r.u16(),now)}:{})}
/* Heart Rate Measurement, 0x2A37 */
export function heartRate(v){const r=reader(v),f=r.u8();if(f===undefined)return{};return known({heart:(f&1?r.u16():r.u8())||undefined})}
export const hex=v=>Array.from(new Uint8Array(v.buffer,v.byteOffset,v.byteLength),b=>b.toString(16).padStart(2,'0')).join(' ');
