// Decoding of the messages from a bike. Run: node tests/bikedata.mjs
import assert from 'assert/strict';
import {indoorBike,cyclingPower,speedCadence,heartRate,crank} from '../bikedata.js';
const v=(...b)=>new DataView(Uint8Array.from(b).buffer);
// speed 25.50, cadence 85.5, distance 70000 m, resistance 12, power 182, energy 45, heart 131, elapsed 600
assert.deepEqual(indoorBike(v(0x74,0x0b,0xf6,0x09,0xab,0,0x70,0x11,0x01,12,0,182,0,45,0,0xff,0xff,0xff,131,0x58,0x02)),{speed:25.5,cadence:85.5,distance:70000,resistance:12,power:182,energy:45,heart:131,elapsed:600});
assert.deepEqual(indoorBike(v(0x41,0,200,0)),{power:200},'second half of a split message has no speed');
assert.deepEqual(indoorBike(v(0x8a,0,0,0,0x10,0x0e,0x50,0,0x64,0)),{speed:0,avgSpeed:36,avgCadence:40,avgPower:100});
assert.deepEqual(indoorBike(v(0x44,0,0xf6,0x09,0xab)),{speed:25.5},'cut off message');
assert.deepEqual(indoorBike(v(0x00,0x03,0,0,0xff,0xff,0,0,0,0)),{speed:0},'unknown energy and no strap');
assert.deepEqual(indoorBike(v()),{});
const t=crank();assert.equal(t(65535,65000,0),undefined);assert.equal(t(1,(65000+1536)&65535,1500),80,'counters start again');assert.equal(t(1,1000,2500),80);assert.equal(t(1,1000,5000),0,'stopped');
const p=crank();assert.deepEqual(cyclingPower(v(0x30,0,150,0,1,0,0,0,0,0,10,0,0,0),p,0),{power:150});assert.deepEqual(cyclingPower(v(0x30,0,160,0,1,0,0,0,0,0,11,0,0,4),p,1000),{power:160,cadence:60});
const c=crank();speedCadence(v(3,1,0,0,0,0,0,5,0,0,0),c,0);assert.deepEqual(speedCadence(v(3,1,0,0,0,0,0,6,0,0,2),c,500),{cadence:120});
assert.deepEqual(heartRate(v(0,72)),{heart:72});assert.deepEqual(heartRate(v(1,72,0)),{heart:72});
console.log('ok   bike messages');
