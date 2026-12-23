/* Optional: keeps your own sessions and history in a private GitHub repository.
   sessions/<id>.json   one complete file per session
   history.json         past sessions, plus the ids of sessions you deleted
   names.json           your own names for positions */
import * as db from './store.js';
let conf=db.pref.get('cloud',null),busy=null,again=false;export const cloud=()=>conf;
export const state={text:'',bad:false,on:null};
const tell=(text,bad=false)=>{Object.assign(state,{text,bad});state.on?.()};
const enc=t=>{const u=new TextEncoder().encode(t),p=[];for(let i=0;i<u.length;i+=32768)p.push(String.fromCharCode.apply(null,u.subarray(i,i+32768)));return btoa(p.join(''))};
async function gh(c,path,{method='GET',body,raw}={}){
  const r=await fetch('https://api.github.com/repos/'+c.repo+path,{method,cache:'no-store',signal:AbortSignal.timeout(60000),headers:{Authorization:'Bearer '+c.token,Accept:raw?'application/vnd.github.raw+json':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'},body:body&&JSON.stringify(body)});
  if(!r.ok)throw Object.assign(Error('GitHub '+r.status),{status:r.status});return raw?r.text():r.json()}
const why=e=>({401:'GitHub does not accept this access key. It may have expired.',403:'The access key is not allowed to do this. It needs "Contents: Read and write".',404:'Repository not found, or the access key does not cover it.'})[e.status]||(e.status?e.message:'No connection to GitHub right now.');
export async function connect(repo,token){
  const c={repo:repo.trim().replace(/^https?:\/\/github\.com\//,'').replace(/(\.git)?\/*$/,''),token:token.trim()};
  if(!/^[\w.-]+\/[\w.-]+$/.test(c.repo)||!c.token)throw Error('Enter the repository as owner/name, and the access key.');
  let r;try{r=await gh(c,'')}catch(e){throw Error(why(e))}
  if(!r.private)throw Error('This repository is public. Your history would be visible to everyone. Please make it private first.');
  conf=c;db.pref.set('cloud',c);await sync()}
export function disconnect(){conf=null;db.pref.set('cloud',null);tell('')}
export function remember(id){const d=db.pref.get('deleted',{});d[id]=new Date().toISOString();db.pref.set('deleted',d)}
export function sync(){if(!conf)return Promise.resolve();if(busy){again=true;return busy}
  busy=run().catch(e=>tell(why(e),true)).finally(()=>{busy=null;if(again){again=false;sync()}});return busy}
async function run(){
  tell('Saving to GitHub …');const c=conf;let tree=[];
  try{tree=(await gh(c,'/git/trees/HEAD?recursive=1')).tree.filter(x=>x.type==='blob')}catch(e){if(e.status!==409)throw e} // 409: still empty
  const sha=new Map(tree.map(x=>[x.path,x.sha])),read=async p=>JSON.parse(await gh(c,'/git/blobs/'+sha.get(p),{raw:true}));
  const write=async(path,o,msg)=>{const r=await gh(c,'/contents/'+path,{method:'PUT',body:{message:msg,content:enc(JSON.stringify(o)),sha:sha.get(path)}});sha.set(path,r.content.sha);return r.content.sha};
  // history: everything from both sides; for the same entry the newer edit counts
  const remote=sha.has('history.json')?await read('history.json'):{entries:[],deleted:{}},mine=await db.all('history'),map=new Map();
  for(const e of[...remote.entries,...mine]){const o=map.get(e.id);if(!o||(e.updated||'')>(o.updated||''))map.set(e.id,e)}
  const gone={...remote.deleted};for(const[k,v]of Object.entries(db.pref.get('deleted',{})))if(!(gone[k]>v))gone[k]=v;
  const entries=[...map.values()].filter(e=>!gone[e.id]).sort((a,b)=>a.start<b.start?-1:1);
  for(const e of entries)await db.put('history',e);for(const e of mine)if(gone[e.id])await db.del('history',e.id);
  const next={format:'yoga-history',version:1,entries,deleted:gone};
  if(JSON.stringify(next.entries)!==JSON.stringify(remote.entries)||JSON.stringify(gone)!==JSON.stringify(remote.deleted))await write('history.json',next,'Update history');
  db.pref.set('deleted',gone);
  // your own names: per position, the newer change counts
  const theirs=sha.has('names.json')?(await read('names.json')).names||{}:{},names={...theirs};for(const[k,v]of Object.entries(db.pref.get('names',{})))if(!(names[k]?.updated>=v.updated))names[k]=v;
  if(Object.keys(names).some(k=>names[k]!==theirs[k]))await write('names.json',{format:'yoga-names',version:1,names},'Update position names');
  db.pref.set('names',names);
  // sessions: one file each
  const local=new Map((await db.all('sessions')).filter(s=>s.own).map(s=>[s.id,s]));
  for(const[path]of sha){const id=/^sessions\/([\w-]+)\.json$/.exec(path)?.[1];if(!id)continue;const l=local.get(id);
    if(gone[id]&&!(l&&l.updated>gone[id])){await gh(c,'/contents/'+path,{method:'DELETE',body:{message:'Delete session',sha:sha.get(path)}});if(l){await db.del('sessions',id);local.delete(id)}continue}
    if(l&&l.sha===sha.get(path))continue;
    const r=await read(path);if(r.format!=='yoga-session')continue;
    if(!l||r.updated>=l.updated){const s={...r,own:true,sha:sha.get(path),synced:r.updated};await db.put('sessions',s);local.set(id,s)}}
  for(const s of local.values()){if(gone[s.id]&&s.updated<=gone[s.id]){await db.del('sessions',s.id);continue}
    if(s.synced===s.updated&&sha.has(`sessions/${s.id}.json`))continue;
    const{own,sha:_,synced,...file}=s,h=await write(`sessions/${s.id}.json`,file,'Save session: '+s.name);
    const now=await db.get('sessions',s.id);if(now)await db.put('sessions',{...now,sha:h,synced:s.updated})}
  tell('Saved to GitHub at '+new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}))}
