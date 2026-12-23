/* Builds the public repository from the sources in this folder. Run: node tools/build.mjs [positions]
   With "positions" it only writes the position folders, so that voice.py can record the names first. */
import fs from 'fs';import path from 'path';import {createHash} from 'crypto';import {fileURLToPath} from 'url';
import {POSITIONS,SOURCES} from './positions-src.mjs';import {SHAPES} from './poses.mjs';import {figure} from './figure.mjs';import {SESSIONS} from './sessions-src.mjs';
const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),J=(f,o,s)=>{fs.mkdirSync(path.dirname(path.join(root,f)),{recursive:true});fs.writeFileSync(path.join(root,f),JSON.stringify(o,null,s)+'\n')};
const lib={};
for(const p of POSITIONS){
  const images=SHAPES[p.id].map(figure);fs.mkdirSync(path.join(root,'positions',p.id),{recursive:true});
  images.forEach((s,i)=>fs.writeFileSync(path.join(root,'positions',p.id,`${i+1}.svg`),s));
  const {src,own,...rest}=p;
  // Front views face you, so the picture shows the left side; side views show the right side.
  if(p.sided)rest.shows=SHAPES[p.id][0].shows??(SHAPES[p.id][0].view==='front'&&p.id!=='seated-side-bend'?'left':'right');
  const meta={...rest,sources:src.map(k=>({title:SOURCES[k][0],url:SOURCES[k][1]})),ownJudgement:own};
  J(`positions/${p.id}/position.json`,{format:'yoga-position',version:1,discipline:'yoga',...meta,images:images.map((_,i)=>`${i+1}.svg`),audio:{name:'name.mp3',guide:null}},1);
  lib[p.id]={...meta,images};
}
if(process.argv[2]==='positions')process.exit();
const b64=f=>'data:audio/mpeg;base64,'+fs.readFileSync(path.join(root,f)).toString('base64');
J('positions/index.json',{format:'yoga-positions',version:1,general:['nccih','adverse','met'].map(k=>({title:SOURCES[k][0],url:SOURCES[k][1]})),positions:lib});
J('positions/audio.json',Object.fromEntries(POSITIONS.map(p=>[p.id,b64(`positions/${p.id}/name.mp3`)])));
J('cues/index.json',Object.fromEntries(fs.readdirSync(path.join(root,'cues')).filter(f=>f.endsWith('.mp3')).sort().map(f=>[f.slice(0,-4),b64('cues/'+f)])));
const list=[];
for(const s of SESSIONS){
  const blocks=s.blocks.map(b=>({type:b.type,items:b.items.map(([position,seconds])=>({position,seconds}))}));
  const positions={};for(const b of blocks)for(const i of b.items){const {sources,ownJudgement,...p}=lib[i.position];positions[i.position]={...p,audio:{name:b64(`positions/${i.position}/name.mp3`),guide:null}}}
  const {blocks:_,...rest}=s,head={...rest,rev:createHash('sha256').update(JSON.stringify([rest,blocks])).digest('hex').slice(0,10)}; // rev changes when the session does
  J(`sessions/${s.id}.json`,{format:'yoga-session',version:1,discipline:'yoga',...head,updated:'2026-12-23T00:00:00.000Z',blocks,positions});
  list.push({...head,file:s.id+'.json',bytes:fs.statSync(path.join(root,'sessions',s.id+'.json')).size,helps:[...new Set(blocks[1].items.flatMap(i=>lib[i.position].helps))],positions:blocks.flatMap(b=>b.items.map(i=>i.position))});
}
J('sessions/index.json',{format:'yoga-session-list',version:1,sessions:list},1);
console.log(POSITIONS.length+' positions, '+list.length+' sessions');
