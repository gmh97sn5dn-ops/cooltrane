/* Spoken names and a soft bell. Clips are data addresses from the session file, so they work offline.
   Names you chose yourself have no recording: the voice of the device reads them, given as {text}. */
let ctx=null,queue=Promise.resolve(),turn=0;const cache=new Map(),live=new Set();
export function unlock(mix){ // call from a tap: phones only allow sound after one
  const C=window.AudioContext||window.webkitAudioContext;if(!C)return;
  try{if(navigator.audioSession)navigator.audioSession.type=mix?'ambient':'playback'}catch{}
  if(!ctx&&window.speechSynthesis){const u=new SpeechSynthesisUtterance(' ');u.volume=0;speechSynthesis.speak(u)} // the device voice also needs a first tap
  ctx??=new C();if(ctx.state!=='running')ctx.resume().catch(()=>{});
}
async function clip(uri){if(!cache.has(uri)){const s=atob(uri.slice(uri.indexOf(',')+1)),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);cache.set(uri,await ctx.decodeAudioData(u.buffer))}return cache.get(uri)}
export function hush(){turn++;window.speechSynthesis?.cancel();for(const s of live)try{s.stop()}catch{}live.clear();queue=Promise.resolve()}
export const speak=text=>new Promise(ok=>{const S=window.speechSynthesis;if(!S||!text)return ok();const u=new SpeechSynthesisUtterance(text),v=S.getVoices().filter(v=>v.lang.startsWith('en'));
  u.lang='en-US';u.rate=.9;const best=v.find(v=>v.localService&&v.default)||v.find(v=>v.localService&&v.lang==='en-US');if(best)u.voice=best;u.onend=u.onerror=ok;S.speak(u);setTimeout(ok,1500+text.length*120)});
export function say(...uris){if(!ctx)return;const mine=turn;
  for(const uri of uris.filter(Boolean))queue=queue.then(async()=>{if(mine!==turn)return;if(uri.text)return speak(uri.text);const b=await clip(uri);if(mine!==turn||ctx.state!=='running')return;
    await new Promise(ok=>{const s=ctx.createBufferSource();s.buffer=b;s.connect(ctx.destination);live.add(s);s.onended=()=>{live.delete(s);ok()};s.start();setTimeout(ok,b.duration*1000+400)})}).catch(()=>{})}
export function bell(times=1){if(!ctx||ctx.state!=='running')return;
  for(let n=0;n<times;n++)for(const[f,g,d]of[[396,.16,3.2],[795,.07,2.2],[1194,.03,1.3]]){const t=ctx.currentTime+n*2.6,o=ctx.createOscillator(),a=ctx.createGain();
    o.frequency.value=f;a.gain.setValueAtTime(0,t);a.gain.linearRampToValueAtTime(g,t+.012);a.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(a).connect(ctx.destination);o.start(t);o.stop(t+d+.1);live.add(o);o.onended=()=>live.delete(o)}}
