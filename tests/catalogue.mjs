/* Checks that every position is complete and refers only to things that exist. Usage: node tests/catalogue.mjs */
import fs from 'fs';import {POSITIONS,SOURCES} from '../tools/positions-src.mjs';import {SHAPES} from '../tools/poses.mjs';
const ui=fs.readFileSync(new URL('../ui.js',import.meta.url),'utf8'),keys=n=>[...ui.match(new RegExp(n+'=\\{(.*?)\\}'))[1].matchAll(/(?:^|,)'?([\w-]+)'?:/g)].map(m=>m[1]);
const AREAS=keys('AREAS'),CAUTIONS=keys('CAUTIONS'),by=Object.fromEntries(POSITIONS.map(p=>[p.id,p])),bad=[];
const POSTURES=['stand','fold','lunge','hands','fours','prone','sit','supine'],SPINES=['neutral','back','forward','side','twist'];
if(Object.keys(by).length!==POSITIONS.length)bad.push('an id is used twice');
for(const p of POSITIONS){const no=(ok,m)=>ok||bad.push(p.id+': '+m);
  no(SHAPES[p.id]?.length,'no picture');no(POSTURES.includes(p.posture)&&(!p.ends||POSTURES.includes(p.ends)),'posture');no(SPINES.includes(p.spine),'spine');no(p.effort>=1&&p.effort<=5,'effort');
  p.helps.forEach(k=>no(AREAS.includes(k),'helps '+k));p.avoid.forEach(k=>no(CAUTIONS.includes(k),'avoid '+k));p.src.forEach(k=>no(SOURCES[k],'source '+k));
  p.own.forEach(k=>no([...p.helps,...p.avoid].includes(k),'own '+k+' is not a tag'));if(!p.src.length)[...p.helps,...p.avoid].forEach(k=>no(p.own.includes(k),k+' has no source'));
  for(const[k,ok]of[['easier',q=>q.effort<=p.effort],['harder',q=>q.effort>=p.effort]])if(p[k])no(by[p[k]]&&ok(by[p[k]]),k+' '+p[k])}
if(bad.length){console.error(bad.join('\n'));process.exit(1)}console.log(POSITIONS.length+' positions checked');
