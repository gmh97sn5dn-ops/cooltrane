/* Spoken names and a soft bell. Clips are data addresses from the session file, so they work offline.
   Names you chose yourself have no recording: the voice of the device reads them, given as {text}.
   There are two ways out, because iPhones and iPads sometimes keep one of them silent (WebKit bugs 276687, 291892):
   "web" = Web Audio, "tag" = plain audio elements. The sound test in the settings stores the one that was heard. */
import {pref} from './store.js';
let ctx=null,queue=Promise.resolve(),turn=0,way='web',tags=null,bellURL=null,quiet=null;const cache=new Map(),urls=new Map(),live=new Set();
const wait=ms=>new Promise(ok=>setTimeout(ok,ms));
const bytes=uri=>{const s=atob(uri.slice(uri.indexOf(',')+1)),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u};

/* Call directly from a tap: phones only allow sound after one. Every call starts afresh, since an older context can be dead without saying so.
   voice: the device's own voice will be needed too. */
export function unlock({mix=pref.get('mix',false),use=pref.get('sound','web'),voice=false}={}){
  hush();way=use;const old=ctx;ctx=null;old?.close?.().catch(()=>{});
  try{if(navigator.audioSession)navigator.audioSession.type=mix?'ambient':'playback'}catch{}
  tags??={voice:new Audio(),bell:new Audio()};for(const t of Object.values(tags)){t.src=silence();t.play()?.catch(()=>{})} // both elements stay allowed to play later
  const C=window.AudioContext||window.webkitAudioContext;
  if(C&&way==='web')try{ctx=new C();const s=ctx.createBufferSource();s.buffer=ctx.createBuffer(1,1,ctx.sampleRate);s.connect(ctx.destination);s.start();ctx.resume().catch(()=>{})}catch{ctx=null}
  if(voice&&window.speechSynthesis){const u=new SpeechSynthesisUtterance(' ');u.volume=0;speechSynthesis.speak(u)}
}
/* True when Web Audio really runs. If its clock does not move within a second, the audio elements take over. */
let checked=null;
function webRuns(){const c=ctx;if(way!=='web'||!c)return Promise.resolve(false);if(checked?.c===c)return checked.p;
  const p=(async()=>{const t=c.currentTime;for(let i=0;i<10;i++){if(c.state==='running'&&c.currentTime>t)return true;await wait(100)}if(ctx===c)way='tag';return false})();checked={c,p};return p}

async function clip(uri){if(!cache.has(uri))cache.set(uri,await ctx.decodeAudioData(bytes(uri).buffer));return cache.get(uri)}
const url=uri=>{if(!urls.has(uri))urls.set(uri,URL.createObjectURL(new Blob([bytes(uri)],{type:'audio/mpeg'})));return urls.get(uri)};
export function hush(){turn++;if(window.speechSynthesis?.speaking||window.speechSynthesis?.pending)speechSynthesis.cancel();for(const s of live)try{s.stop()}catch{}live.clear();if(tags)for(const t of Object.values(tags))if(t.src!==quiet)t.pause();queue=Promise.resolve()}
export const speak=text=>new Promise(ok=>{const S=window.speechSynthesis;if(!S||!text)return ok();const u=new SpeechSynthesisUtterance(text),v=S.getVoices().filter(v=>v.lang.startsWith('en'));
  u.lang='en-US';u.rate=.9;const best=v.find(v=>v.localService&&v.default)||v.find(v=>v.localService&&v.lang==='en-US');if(best)u.voice=best;u.onend=u.onerror=ok;S.speak(u);setTimeout(ok,1500+text.length*120)});
const viaTag=(t,src,most)=>new Promise(ok=>{t.onended=t.onerror=ok;t.src=src;t.play().catch(ok);setTimeout(ok,most)});
export function say(...uris){if(!tags)return;const mine=turn;
  for(const uri of uris.filter(Boolean))queue=queue.then(async()=>{if(mine!==turn)return;if(uri.text)return speak(uri.text);
    const web=await webRuns();if(mine!==turn)return;if(!web)return viaTag(tags.voice,url(uri),8000);
    const b=await clip(uri);if(mine!==turn)return;
    await new Promise(ok=>{const s=ctx.createBufferSource();s.buffer=b;s.connect(ctx.destination);live.add(s);s.onended=()=>{live.delete(s);ok()};s.start();setTimeout(ok,b.duration*1000+400)})}).catch(()=>{})}

/* ---------- the bell ---------- */
const TONES=[[396,.16,3.2],[795,.07,2.2],[1194,.03,1.3]], GAP=2.6;
export async function bell(times=1){if(!tags)return;const mine=turn;
  if(!await webRuns()){for(let n=0;n<times;n++){if(mine!==turn)return;viaTag(tags.bell,bellURL??=wav(3.3,24000,ring),4000);if(n<times-1)await wait(GAP*1000)}return}
  if(mine!==turn)return;
  for(let n=0;n<times;n++)for(const[f,g,d]of TONES){const t=ctx.currentTime+n*GAP,o=ctx.createOscillator(),a=ctx.createGain();
    o.frequency.value=f;a.gain.setValueAtTime(0,t);a.gain.linearRampToValueAtTime(g,t+.012);a.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(a).connect(ctx.destination);o.start(t);o.stop(t+d+.1);live.add(o);o.onended=()=>live.delete(o)}}
/* The same bell as a sound file, for the audio element. */
const ring=t=>TONES.reduce((s,[f,g,d])=>s+(t<d?Math.sin(2*Math.PI*f*t)*g*Math.min(1,t/.012)*Math.pow(.0001/g,Math.max(0,t-.012)/(d-.012)):0),0);
function wav(sec,rate,f){const n=Math.round(sec*rate),v=new DataView(new ArrayBuffer(44+n*2)),str=(o,s)=>[...s].forEach((c,i)=>v.setUint8(o+i,c.charCodeAt(0)));
  str(0,'RIFF');v.setUint32(4,36+n*2,true);str(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,n*2,true);
  for(let i=0;i<n;i++)v.setInt16(44+i*2,Math.max(-1,Math.min(1,f(i/rate)))*32767,true);return URL.createObjectURL(new Blob([v],{type:'audio/wav'}))}
const silence=()=>quiet??=wav(.1,8000,()=>0);

/* For the sound test: one way, one bell, one spoken cue. Resolves with what the browser reports. */
export async function test(use,cue){unlock({use});const ok=use==='web'?await webRuns():true;way=use;if(use==='web'&&!ok)return'blocked';bell();say(cue);return ctx?.state||'started'}
