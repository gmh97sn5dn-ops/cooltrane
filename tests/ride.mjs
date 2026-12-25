// Adding up a ride. Run: node tests/ride.mjs
import assert from 'assert/strict';import {newRide,step,pause,resume,entry} from '../ride.js';
let t=1.8e12,m=1000,e=100;const live=(o={})=>({power:100,cadence:80,speed:36,distance:m,elapsed:e,energy:0,...o});
const r=newRide('a',t);step(r,t,live(),true);
const go=(n,o,ok=true)=>{for(let i=0;i<n;i++){t+=1000;m+=10;e++;step(r,t,live(o),ok)}};
go(60);assert.equal(Math.round(r.seconds),60);assert.equal(r.distance,600);assert.equal(r.samples.length,12);assert.deepEqual(r.samples[0],[5,100,80,36,null,null]);
go(20,{power:200});go(10,{power:0,cadence:0});assert.equal(r.max.power,200);
pause(r,t);go(30);assert.equal(Math.round(r.seconds),90,'pause stops the clock');resume(r,t);step(r,t,live(),true);go(10);assert.equal(Math.round(r.seconds),100);assert.equal(r.distance,1000,'distance while paused does not count');
t+=120e3;m+=1200;e+=120;step(r,t,live(),true);assert.equal(Math.round(r.seconds),220,'locked phone: the bike counted on');assert.equal(r.distance,2200);
go(300,{},false);t+=1000;e-=300;m-=3000;const s=r.seconds;step(r,t,live(),true);assert.equal(r.seconds,s,'a bike that stood still adds no time');
m=0;e=0;go(5);assert(r.distance<2300,'counter that starts again');
const x=entry(r,t);assert.equal(x.ride.avg.cadence,80,'cadence only while pedalling');assert(x.ride.avg.power>100&&x.ride.avg.power<125);assert.equal(x.ride.energy,null);assert.equal(x.wall>=x.seconds,true);
const q=newRide('b',0);for(let i=0;i<=100;i++)step(q,i*1000,{speed:18},true);const y=entry(q,1e5);assert.equal(y.ride.distance,500,'distance from speed');assert.equal(y.ride.avg.power,null);
const z=newRide('h',0);for(let i=0;i<=60;i++)step(z,i*1000,live({heart:i<30?120:undefined}),true);const w=entry(z,6e4,'OH1');assert.equal(w.heart.avg,120);assert.equal(w.heart.from,'OH1');assert.equal(w.heart.samples.length,6);assert.equal(y.heart,undefined);
const long=newRide('c',0);for(let i=0;i<=3600;i++)step(long,i*1000,live({distance:i*8}),true);const kb=JSON.stringify(entry(long,36e5)).length/1024;assert(kb<25);console.log(`ok   rides, one hour is ${kb.toFixed(0)} KB`);
