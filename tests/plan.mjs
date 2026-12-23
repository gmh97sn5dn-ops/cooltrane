/* Checks the timing rules on every session, energy and length. Run: node tests/plan.mjs [-v] */
import {plan} from '../plan.js';import {transition} from '../body.js';import {suggestWarmup} from '../warmup.js';import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),v=process.argv[2]==='-v',lib=JSON.parse(fs.readFileSync(root+'/positions/index.json')).positions;let n=0,bad=0;
const no=(...a)=>{bad++;if(bad<15)console.log('BAD',...a)},add=(l,f)=>l.reduce((s,x)=>s+f(x),0);
for(const f of fs.readdirSync(root+'/sessions').filter(f=>f!=='index.json')){const s0=JSON.parse(fs.readFileSync(root+'/sessions/'+f)),sets={...s0,positions:lib,blocks:[...s0.blocks.slice(0,-1),{type:'practice',items:[{position:'plank',seconds:60},{position:'bridge',seconds:60}],sets:{rounds:2,hold:45}},s0.blocks.at(-1)]};
 for(const s of[s0,sets])for(const e of['low','medium','high'])for(let m=35;m<=90;m+=5)for(const tune of[{},{warm:420,rest:1500,strength:1.8,strongMax:90}]){const p=plan(s,m,e,tune),q=p.blocks,at=[s.id,s===sets,e,m,JSON.stringify(tune)];n++;
  const pr=add(q.filter(b=>b.type==='practice'),b=>b.seconds),steps=q.flatMap(b=>b.steps);
  if(p.total!==Math.max(m*60,tune.rest?2400:0))no('total',...at,p.total);if(q[0].seconds<300||q[0].seconds>600)no('warm',...at,q[0].seconds);if(pr<600)no('practice',...at,pr);if(q.at(-1).seconds!==(tune.rest||1200))no('rest',...at);
  if(steps.some(x=>![0,5].includes(x.transition)))no('transition',...at);if(steps.some(x=>!(x.hold>=8)||x.hold!==Math.round(x.hold)))no('hold',...at,Math.min(...steps.map(x=>x.hold)));
  if(s===sets&&q.filter(b=>b.title==='Strength sets')[0].steps.some(x=>x.hold!==45))no('sets',...at);
  if(v&&s===s0&&!tune.warm&&m===s.minutes&&e===s.energy)console.log('\n'+s.name,m,e,q.map(b=>`\n  ${b.title} ${b.seconds}s ${b.rounds}r: `+b.steps.map(x=>`${x.transition?'~':''}${x.position}${x.side?x.side[0].toUpperCase():''} ${x.hold}`).join(', ')).join(''))}
 const w=suggestWarmup(s0.blocks.filter(b=>b.type==='practice').flatMap(b=>b.items),lib);if(v)console.log('  suggested: '+w.map(x=>x.position).join(', '));
 for(const b of s0.blocks)b.items.forEach((x,i)=>{if(i&&transition(lib[b.items[i-1].position],lib[x.position]).awkward)no('awkward preset',s0.id,b.items[i-1].position,x.position)})}
console.log(n+' plans, '+bad+' problems');process.exit(bad?1:0);
