// Guided sessions, advice, learned resistance and heart rate zones. Run: node tests/training.mjs
import assert from 'assert/strict';import {SESSIONS,session,length,at,watts,turn,learn,level,say,advice,zone,zones,inZones} from '../training.js';
assert.deepEqual(SESSIONS.map(x=>[x.id,length(x)/60]),[['test',45],['short',45],['threshold',60],['sweet',90],['base',120],['long',150]]);
for(const x of SESSIONS){assert(x.steps[0].hi<=55&&x.steps.at(-1).hi<=50,x.id+' starts and ends easy');assert(length(x)>=2700&&length(x)<=9000)}
const t=session('threshold');let p=at(t,0);assert.equal(p.i,0);p=at(t,12*60);assert.equal(p.step.name,'Threshold 1 of 3');assert.equal(p.left,600);assert.equal(at(t,3600).step,null);assert.equal(at(t,3599).next,null);
assert.deepEqual(watts(p.step,200),{lo:190,hi:200});assert.equal(watts(p.step,null),null);assert.equal(turn(t.steps[2],t.steps[3]),1);assert.equal(turn(t.steps[3],t.steps[4]),-1);assert.equal(turn(t.steps[3],t.steps[3]),0);
assert.equal(advice(p.step,200,195,90,5),null);assert.equal(advice(p.step,200,195,90,60)[0],'ok');assert.match(advice(p.step,200,150,90,60)[1],/resistance up/);assert.match(advice(p.step,200,150,70,60)[1],/faster/);assert.match(advice(p.step,200,240,90,60)[1],/resistance down/);
const g={},m={};assert.equal(say(level(g,200,90)),'');for(const r of[5,10,15])for(let i=0;i<30;i++)learn(g,{resistance:r,cadence:90,power:i<4?500:r*15},m);
assert.deepEqual(level(g,150,90),{level:10});assert.deepEqual(level(g,190,90),{level:13});assert.equal(say(level(g,400,90)),'above level 15');assert.equal(say(level(g,40,90)),'below level 5');
assert.deepEqual([132,133,151,152,170,171,200].map(b=>zone(b,190).key),['white','green','green','orange','orange','red','red']);assert.equal(zone(150,undefined),null);assert.equal(zones(null).length,0);
assert.deepEqual(inZones([[5,120],[10,140],[15,160],[20,180]],190).map(z=>z.seconds),[5,5,5,5]);console.log('ok   training');
