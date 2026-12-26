/* Keeps the app available offline and delivers new versions. To release: change VERSION here, in version.js and in index.html (boot.js?v=) to the same value.
   Sessions are not cached here: the app stores the ones you choose. */
const VERSION='0.8.0',PREFIX='cooltrane-',CACHE=PREFIX+VERSION;
const FILES=['index.html','style.css','boot.js','app.js','ui.js','catalog.js','body.js','warmup.js','build.js','builder.js','check.js','session.js','settings.js','connections.js','version.js','player.js','plan.js','rules.js','adapt.js','console.js','store.js','sound.js','sync.js','import.js','bike.js','bikedata.js','ride.js','chart.js','rides.js','training.js','coach.js','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png','positions/index.json','positions/audio.json','cues/index.json'];
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const get=async f=>{const r=await fetch(f+'?v='+VERSION,{cache:'reload'});if(!r.ok)throw Error(f);return r};
  const got=await Promise.all(FILES.map(async f=>[f,await get(f)]));
  if(!(await got.find(x=>x[0]==='version.js')[1].clone().text()).includes("VERSION='"+VERSION+"'"))throw Error('version.js is not updated yet'); // the browser tries again later
  const c=await caches.open(CACHE);for(const[f,r]of got)await c.put(f,r);
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith(PREFIX)&&k!==CACHE)await caches.delete(k);await clients.claim()})()));
self.addEventListener('message',e=>{if(e.data==='update')self.skipWaiting()});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
  e.respondWith((async()=>{const c=await caches.open(CACHE);
    if(u.pathname.endsWith('/sessions/index.json')){try{const r=await fetch(e.request,{cache:'no-cache'});if(r.ok)await c.put(e.request,r.clone());return r}catch(x){const h=await c.match(e.request);if(h)return h;throw x}}
    return await c.match(e.request.mode==='navigate'?'index.html':e.request,{ignoreSearch:true})||fetch(e.request)})())});
