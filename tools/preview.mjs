/* Puts the whole app into one HTML file, for trying it out before it is online. Usage: node tools/preview.mjs out.html */
import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),R=f=>fs.readFileSync(path.join(root,f),'utf8'),data={};
for(const f of['positions/index.json','positions/audio.json','cues/index.json','sessions/index.json'])data[f]=JSON.parse(R(f));
for(const s of data['sessions/index.json'].sessions)data['sessions/'+s.file]=JSON.parse(R('sessions/'+s.file));
const mod=(f,pre='')=>R(f).replace(/^import .*$/gm,'').replace(/^export /gm,'').replace(/export const /g,'const ');
const ns=(name,f,out)=>`const ${name}=(()=>{${mod(f).replaceAll('db.','db.')}\nreturn{${out}}})();`;
const js=[ns('planner','plan.js','plan,MINUTES_MIN'),'const{plan,MINUTES_MIN}=planner;',ns('db','store.js','all,get,put,del,pref'),ns('snd','sound.js','unlock,hush,say,bell'),
 `const gh=(()=>{${mod('sync.js')}\nreturn{cloud,state,connect,disconnect,remember,sync}})();`,ns('imp','import.js','readTraining,match'),'const{readTraining,match}=imp;',mod('app.js')].join('\n');
const safe=s=>s.replace(/<\/script/gi,'<\\/script').replace(/<!--/g,'<\\!--');
let html=R('index.html').replace(/<meta http-equiv[^>]*>\n/,'').replace(/<link rel="(manifest|icon|apple-touch-icon)"[^>]*>/g,'').replace(/<link rel="stylesheet"[^>]*>/,()=>'<style>'+R('style.css')+'</style>')
 .replace('<title>Cooltrane</title>','<title>Cooltrane preview</title>\n<meta name="claude:search" content="Cooltrane, a yoga session app: choose or build a session with warm-up, exercise and savasana, set the time and energy level, and follow timed positions with pictures and spoken names. Keeps a history with how you felt and what hurt. Violet and marigold illustrations, three tabs.">')
 .replace(/<script type="module"[^>]*><\/script>/,()=>`<script type="module">\nwindow.__PREVIEW=${safe(JSON.stringify(data))};\n${safe(js)}\n</script>`);
fs.writeFileSync(process.argv[2],html);console.log(Math.round(html.length/1024)+' KB');
