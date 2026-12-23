/* Runs every session through all 25 answers and checks the promises. Run: node tests/rules.mjs [-v] */
import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';import assert from 'assert/strict';
import {RULES,LIMITS,clean,budget,decide,energyOf,loadOf} from '../rules.js';import {plan} from '../plan.js';import {transition} from '../body.js';import {suggestWarmup} from '../warmup.js';
const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),J=f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));
const lib=J('positions/index.json').positions, sessions=J('sessions/index.json').sessions.map(s=>J('sessions/'+s.file)), verbose=process.argv.includes('-v');
const run=(s,t,l,o={})=>{const d=decide(s,t,l,{lib,rough:(a,b)=>transition(a,b).steps,suggest:i=>suggestWarmup(i,lib),...o});return{d,p:plan(d.session,d.total,energyOf(d.level),d.tune)}};
let n=0;
function promises(s,t,l,o,name){const {d,p}=run(s,t,l,o),sum=k=>p.blocks.filter(b=>b.type===k).reduce((a,b)=>a+b.seconds,0),at=`${name} ${s.id} time ${t} intensity ${l}`;n++;
  assert.equal(p.blocks.reduce((a,b)=>a+b.seconds,0),d.total*60,at+': adds up');
  assert(d.total>=35&&d.total<=90,at+': 35 to 90 min');assert(sum('warmup')>=300&&sum('warmup')<=600,at+': warm-up');assert(sum('practice')>=600,at+': exercise');assert(sum('close')>=1200,at+': savasana');
  const steps=p.blocks.flatMap(b=>b.steps);assert(steps.every(x=>x.hold>=10&&Number.isInteger(x.hold)&&d.session.positions[x.position]),at+': holds');
  const had=new Set(s.blocks.flatMap(b=>b.items.map(i=>i.position))),sore=o.sore||[];
  for(const b of d.session.blocks){assert(b.items.length,at+': no empty block');for(const i of b.items)if(!had.has(i.position))assert(!lib[i.position].avoid.some(a=>sore.includes(a)),at+': adds nothing sore')}
  if(o.fixed)assert.deepEqual(d.session.blocks,s.blocks,at+': positions kept');
  if(o.keepTime)assert.equal(d.total,d.chosen,at+': time kept');
  return{d,p}}
for(const s of sessions)for(let t=1;t<=5;t++)for(let l=1;l<=5;l++){
  const {d,p}=promises(s,t,l,{},'default');
  if(l===1)assert(p.blocks.every(b=>b.steps.every(x=>d.session.positions[x.position].kind!=='strength')),s.id+': no strength at 1');
  for(const b of p.blocks)if(b.type==='practice'&&!b.tight)for(const x of b.steps)assert(x.hold<=(d.session.positions[x.position].kind==='strength'?d.tune.strongMax:d.tune.softMax)*1.35+1,`${s.id} ${t}/${l}: ${x.position} ${x.hold}s is over its limit`);
  for(const sore of [['wrist'],['low-back','knee'],['wrist','shoulder','knee','low-back','neck']])promises(s,t,l,{sore},'sore');
  promises(s,t,l,{fixed:true},'fixed');promises(s,t,l,{keepTime:true},'keep time');
}
// The examples from the wish list
assert.deepEqual([budget(1,1).total,budget(5,1).total],[35,90]);
assert(budget(5,1).rest>30,'much time, little intensity: longer savasana');assert.equal(budget(5,5).rest,20);
assert(budget(3,5).total>60&&budget(3,5).total<=70,'time 3 of 5, full intensity: a little longer');assert.equal(budget(1,5).total,35);
const top=run(sessions[0],5,5);assert.deepEqual([top.d.change.core.sets,top.d.change.core.hold],[3,60]);
// Broken tables
for(const bad of [null,{},{minutes:'x'},{minutes:[1,2,3,4,1e9],warm:[-5,99,NaN,null,'7'],restMax:[0,0,0,0,0],coreSets:[9,9,9,9,9],strength:[0,0,0,0,0]}]){const rules=clean(bad);for(const s of sessions)for(let t=1;t<=5;t++)for(let l=1;l<=5;l++)promises(s,t,l,{rules},'broken table')}
assert.deepEqual(clean(null),RULES);
if(verbose)for(const s of sessions)for(const[t,l]of[[1,1],[1,5],[3,1],[3,3],[3,5],[5,1],[5,5]]){const {d,p}=run(s,t,l);console.log(`\n${s.id} ${t}/${l}: ${d.total} min`,JSON.stringify(d.change));for(const b of p.blocks)console.log(`  ${b.title} ${(b.seconds/60).toFixed(1)} x${b.rounds}${b.tight?' TIGHT':''}: `+b.steps.filter(x=>x.round===1&&x.side!=='left').map(x=>x.position+' '+x.hold).join(', '))}
console.log(n+' combinations checked, all fine');
