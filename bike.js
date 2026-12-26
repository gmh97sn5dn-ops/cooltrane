/* The Bike tab: connects to an indoor bike over Bluetooth, shows what it sends and records rides.
   The connection lives here, not in the page, so it stays when you look at another tab. */
import * as db from './store.js';
import * as gh from './sync.js';
import {h,head,toast,clock,uid,open as dialog,dlg} from './ui.js';
import {ask} from './player.js';
import {card,guide,follow,planFor,keepGears,trained,heartZone} from './coach.js';
import {newRide,step as count,pause,resume,entry} from './ride.js';
import {VERSION} from './version.js';
import {indoorBike,cyclingPower,speedCadence,heartRate,crank,hex} from './bikedata.js';

const id=n=>`0000${n.toString(16).padStart(4,'0')}-0000-1000-8000-00805f9b34fb`;
const bluetooth=()=>{try{return navigator.bluetooth||null}catch{return null}};
/* What our own security rules blocked on this page. An injected Bluetooth script would show up here. */
const blocked=new Set();document.addEventListener('securitypolicyviolation',e=>blocked.add(`${e.effectiveDirective} ${e.blockedURI}`));
try{new ReportingObserver(l=>{for(const{body:b}of l)blocked.add(`${b.effectiveDirective} ${b.blockedURL}`)},{types:['csp-violation'],buffered:true}).observe()}catch{} // also what happened before this file loaded
const noAccess=()=>['Cooltrane '+VERSION+', no Bluetooth access',navigator.userAgent,'Secure page: '+isSecureContext,'Bluetooth in navigator: '+('bluetooth'in navigator),'App bridge: '+(Object.keys(window.webkit?.messageHandlers||{}).join(' ')||'webkit'in window),'Blocked: '+([...blocked].join(', ')||'nothing')].join('\n');
const why=e=>{const t=String(e?.message||e);return/^\d+$/.test(t)?'Bluetooth error '+t:t};
/* Chrome gives long ids (00002ad2-0000-…), Bluefy short ones (2AD2). */
const short=c=>{const u=String(c.uuid).toLowerCase().replace(/^0x/,'');return u.length>8?u.slice(4,8):u.slice(-4)},same=(c,uuid)=>short(c)===short({uuid});
const FITNESS=id(0x1826),POWER=id(0x1818),SPEED=id(0x1816),HEART=id(0x180d),INFO=id(0x180a),BATTERY=id(0x180f);
const SERVICES={[FITNESS]:'Fitness machine (FTMS)',[POWER]:'Cycling power',[SPEED]:'Speed and cadence',[HEART]:'Heart rate',[INFO]:'Device information',[BATTERY]:'Battery'};
/* In order of trust: a value from an earlier source is never replaced by a later one. */
const SOURCES=[{service:FITNESS,char:id(0x2ad2),read:()=>indoorBike},{service:POWER,char:id(0x2a63),read:()=>{const t=crank();return v=>cyclingPower(v,t,Date.now())}},
  {service:SPEED,char:id(0x2a5b),read:()=>{const t=crank();return v=>speedCadence(v,t,Date.now())}},{service:HEART,char:id(0x2a37),read:()=>heartRate}];
/* The tiles of the cockpit: name, unit, how to write it. The first four are large and always there, the others appear once the bike sends them. */
const km=x=>(x/1000).toFixed(2);
const TILES={power:['Power','W'],cadence:['Cadence','rpm'],speed:['Speed','km/h',x=>x.toFixed(1)],heart:['Heart rate','bpm'],distance:['Distance','km',km],resistance:['Resistance',''],energy:['Energy','kcal'],elapsed:['Time on the bike','',clock],avgPower:['Average power','W'],avgCadence:['Average cadence','rpm'],avgSpeed:['Average speed','km/h']};
const LARGE=['power','cadence','speed','heart'],TRAIL=120;
/* Devices that have connected before, newest first: {kind, id, name, last}. They stay on this device. */
export const KINDS={bike:{title:'Bike',noname:'Bike without a name'},heart:{title:'Heart rate sensor',noname:'Sensor without a name'}};
const known=kind=>db.pref.get('devices',[]).filter(x=>!kind||x.kind===kind),is=(x,d)=>x.id===d.id||!!x.name&&x.name===d.name;
const learned=(kind,d)=>db.pref.set('devices',[{kind,id:d.id,name:d.name||'',last:new Date().toISOString()},...known().filter(x=>!(x.kind===kind&&is(x,d)))]);
const STORE='https://apps.apple.com/app/id1492822055',QUIET=5000,PATIENCE=10000;

/* step: idle, connecting, on, lost. turn: goes up with every attempt, so an answer that arrives late is ignored. */
const B={step:'idle',device:null,want:null,turn:0,values:{},at:0,services:[],info:[],raw:{},log:[],since:0,note:'',cell:null,battery:null};
/* The heart rate sensor is a second connection of its own. Whatever happens to it, the bike goes on. */
const H={step:'idle',device:null,want:null,turn:0,bpm:null,at:0,count:0,note:'',cell:null,battery:null};
/* The last two minutes of every value, one point a second. null: nothing came in. */
let trail={};
let ui=null,timer=null,lock=null;
const awake=async on=>{try{if(on)lock??=await navigator.wakeLock?.request('screen');else{await lock?.release();lock=null}}catch{}};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&B.step==='on'){lock=null;awake(true)}});
const within=(p,ms)=>{let t;return Promise.race([p,new Promise((_,no)=>{t=setTimeout(()=>no(Error('No answer in time.')),ms)})]).finally(()=>clearTimeout(t))};
function set(step,note=''){B.step=step;B.note=note;if(step==='on')B.since=Date.now();clearInterval(timer);if(step==='on')timer=setInterval(()=>{remember();paint()},1000);awake(step==='on');redraw()}

/* Connects a known device without the list. Call from a tap. The browser has to hand it out again (getDevices); if it does not, the list opens after all. */
async function recall(D,x,{set,choose,connect}){
  if(D.device&&is(x,D.device))return connect(D.device);
  if(!navigator.bluetooth.getDevices)return choose(false);
  const turn=++D.turn;D.want=x;set('connecting');let all=[];
  try{all=[...await within(navigator.bluetooth.getDevices(),3000)].filter(d=>d?.gatt)}catch{}
  if(turn!==D.turn)return;const d=all.find(d=>d.id===x.id)||all.find(d=>is(x,d));return d?connect(d):choose(false)}
/* After a reload Chrome only connects to a known device once it has heard it. So if the first try fails, listen for it and try again. */
async function link(device,stale){try{return await within(device.gatt.connect(),20000)}catch(e){
  if(stale()||e.message==='No answer in time.'||!device.watchAdvertisements)throw e;const ears=new AbortController();
  try{await within(new Promise((ok,no)=>{device.addEventListener('advertisementreceived',ok,{once:true,signal:ears.signal});device.watchAdvertisements({signal:ears.signal}).catch(no)}),10000)}catch{throw e}finally{ears.abort()}
  if(stale())throw e;return within(device.gatt.connect(),20000)}}
const noList=(e,what)=>e?.name==='SecurityError'?`This ${what} could not be found directly. Please pick it from the list instead.`:'';
/* Call directly from a tap: browsers only open the list of devices after one. */
async function choose(all){
  const turn=++B.turn,optionalServices=Object.keys(SERVICES);let device;
  try{device=await navigator.bluetooth.requestDevice(all?{acceptAllDevices:true,optionalServices}:{filters:[{services:[FITNESS]},{services:[POWER]},{services:[SPEED]}],optionalServices})}
  catch(e){if(turn!==B.turn)return;return set('idle',noList(e,'bike')||(e?.name==='NotFoundError'||/cancel/i.test(e?.message||e)?'No bike was chosen. If yours was not in the list, keep pedalling and try "Show all devices".':'Bluetooth did not start: '+why(e)))}
  if(turn===B.turn)connect(device)}
async function connect(device){
  const turn=++B.turn,stale=()=>turn!==B.turn;
  const isNew=B.device!==device,old=B.device;Object.assign(B,{device,want:null,values:{},at:0,services:[],info:[],raw:{},log:[],cell:null,battery:null});if(isNew)drop(old);trail={};set('connecting');
  try{
    if(isNew)device.addEventListener('gattserverdisconnected',()=>{if(B.device===device&&B.step==='on'){B.turn++;set('lost','The connection to the bike was lost. Bikes often switch Bluetooth off when you stop pedalling.')}});
    const gatt=await link(device,stale);if(stale())return;
    let listening=0;if(ui?.state)ui.state.textContent='Connected. Asking the bike what it can send …';
    // one request after the other: phones refuse several at once
    for(const uuid of Object.keys(SERVICES)){
      let service;try{service=await within(gatt.getPrimaryService(uuid),10000)}catch(e){if(stale())return;B.log.push(`${uuid.slice(4,8)} not available: ${why(e)}`);continue}if(stale())return;
      let chars=[];try{chars=await within(service.getCharacteristics(),10000)}catch{}if(stale())return;
      B.services.push({uuid,chars:chars.map(short)});
      if(uuid===INFO)await details(chars);if(uuid===BATTERY)await charge(B,service);if(stale())return;
      const s=SOURCES.find(s=>s.service===uuid);if(!s)continue;
      try{const c=chars.find(c=>same(c,s.char))||await within(service.getCharacteristic(s.char),10000),read=s.read(),rank=SOURCES.indexOf(s);
        if(stale())return;c.addEventListener('characteristicvaluechanged',e=>{if(!stale())receive(rank,short(c),read,e.target.value)});
        await within(c.startNotifications(),10000);listening++}catch(e){B.log.push(`${short({uuid:s.char})} not started: ${why(e)}`)}
      if(stale())return}
    if(!device.gatt.connected)throw Error('The bike closed the connection.');
    if(listening)learned('bike',device);
    set('on',listening?'':'Connected, but this device offers none of the bike data that Cooltrane understands. The report below shows what it does offer.')
  }catch(e){if(stale())return;B.turn++;drop(device);set('lost','Could not connect: '+why(e).replace(/\.?$/,'.')+' Start pedalling to wake the bike, then try again.')}}
const drop=d=>{try{d?.gatt.disconnect()}catch{}};
/* Maker, model and versions, if the bike tells. The serial number is left out. */
async function details(chars){for(const[n,t]of[[0x2a29,'Maker'],[0x2a24,'Model'],[0x2a26,'Firmware'],[0x2a28,'Software']]){const c=chars.find(c=>same(c,id(n)));if(!c)continue;
  try{const text=new TextDecoder().decode(await within(c.readValue(),5000)).replace(/\0/g,'').trim();if(text)B.info.push([t,text.slice(0,60)])}catch{}}}
function receive(rank,char,read,v){if(!v)return;const now=Date.now(),raw=B.raw[char]??={count:0,last:[]};raw.count++;raw.last=[hex(v),...raw.last].slice(0,5);B.at=now;
  for(const[k,x]of Object.entries(read(v))){const old=B.values[k];if(!old||old.rank>=rank)B.values[k]={x,rank}}
  paint()}
function remember(){const v=live(),on=fresh();for(const k in TILES){const x=k==='heart'||on?v[k]:undefined;if(x===undefined&&!trail[k])continue;const t=trail[k]??=[];t.push(x??null);if(t.length>TRAIL)t.shift()}}

/* Battery level in percent. Read once, then every few minutes, one device after the other. */
async function charge(D,service){const device=D.device;try{if(service)D.cell=await within(service.getCharacteristic(id(0x2a19)),10000);if(!D.cell||D.device!==device)return;
  const x=(await within(D.cell.readValue(),10000)).getUint8(0);if(D.device===device&&x<=100&&x!==D.battery){D.battery=x;redraw()}}catch{}}
let reading=false;setInterval(async()=>{if(reading||B.step!=='on'||H.step==='connecting')return;reading=true;await charge(B);if(H.step==='on')await charge(H);reading=false},240000);
const level=(D,none)=>D.battery==null?none:`battery ${D.battery}%`+(D.battery<=20?', please charge soon':'');

/* ---------- heart rate sensor ---------- */
const beating=()=>H.step==='on'&&H.bpm&&Date.now()-H.at<=QUIET;
function setHeart(step,note=''){H.step=step;H.note=note;redraw()}
async function chooseHeart(all){
  const turn=++H.turn,optionalServices=[HEART,BATTERY];let device;
  try{device=await navigator.bluetooth.requestDevice(all?{acceptAllDevices:true,optionalServices}:{filters:[{services:[HEART]}],optionalServices})}
  catch(e){if(turn!==H.turn)return;return setHeart('idle',noList(e,'sensor')||(e?.name==='NotFoundError'||/cancel/i.test(e?.message||e)?'No sensor was chosen. Wear it, switch it on and close Polar Beat or Polar Flow, then try again.':'The list of sensors did not open: '+why(e)))}
  if(turn===H.turn)connectHeart(device)}
async function connectHeart(device){
  const turn=++H.turn,stale=()=>turn!==H.turn,isNew=H.device!==device,old=H.device;
  Object.assign(H,{device,want:null,bpm:null,at:0,count:0,cell:null,battery:null});if(isNew)drop(old);setHeart('connecting');
  try{
    if(isNew)device.addEventListener('gattserverdisconnected',()=>{if(H.device===device&&H.step==='on'){H.turn++;setHeart('lost','The connection to the sensor was lost.')}});
    const gatt=await link(device,stale);if(stale())return;
    const service=await within(gatt.getPrimaryService(HEART),10000);if(stale())return;
    const c=await within(service.getCharacteristic(id(0x2a37)),10000);if(stale())return;
    c.addEventListener('characteristicvaluechanged',e=>{if(stale()||!e.target.value)return;H.bpm=heartRate(e.target.value).heart??null;H.at=Date.now();H.count++;paint()});
    await within(c.startNotifications(),10000);if(stale())return;learned('heart',device);setHeart('on');
    try{const s=await within(gatt.getPrimaryService(BATTERY),10000);if(!stale())await charge(H,s)}catch{} // not every sensor tells
  }catch(e){if(stale())return;H.turn++;drop(device);setHeart('lost','Could not connect the sensor: '+why(e).replace(/\.?$/,'.')+' Is it switched on, and are Polar Beat and Polar Flow closed?')}}
function stopHeart(){H.turn++;const d=H.device;setHeart('idle');drop(d)}

/* For the Connections screen. step and battery are there for a device in use. */
const ACTS={bike:{D:B,set,choose,connect},heart:{D:H,set:setHeart,choose:chooseHeart,connect:connectHeart}};
export const ready=()=>!!bluetooth(),add=(kind,all=false)=>ACTS[kind].choose(all),leave=kind=>kind==='bike'?stop():stopHeart(),use=x=>recall(ACTS[x.kind].D,x,ACTS[x.kind]);
export function links(){const list=known(),notes=[];for(const[kind,{D}]of Object.entries(ACTS)){if(D.note)notes.push({kind,text:D.note,pick:D.step!=='on'});if(D.step!=='on'&&D.step!=='connecting')continue;
    const d=D.want||D.device,x=list.find(x=>x.kind===kind&&is(x,d))||list[list.push({kind,id:d.id,name:d.name,last:new Date().toISOString()})-1];x.step=D.step;x.battery=D.battery}
  return{known:list,notes}}
export function forget(x){db.pref.set('devices',known().filter(y=>!(y.kind===x.kind&&y.id===x.id)));const{D}=ACTS[x.kind],d=D.device;if(d&&is(x,d)){D.device=null;if(D.step==='lost')ACTS[x.kind].set('idle')}
  Promise.resolve(navigator.bluetooth?.getDevices?.()).then(l=>l?.find(d=>d.id===x.id)?.forget?.()).catch(()=>{});redraw()} // the browser forgets it too, where it can
function stop(){B.turn++;const d=B.device;set('idle');drop(d)}

function report(){return['Cooltrane '+VERSION+', bike report',navigator.userAgent,'Device: '+(B.device?.name||'no name'),...B.info.map(x=>x.join(': ')),
  ...B.services.map(s=>`Service ${s.uuid.slice(4,8)} ${SERVICES[s.uuid]}: ${s.chars.join(' ')||'no list'}`),
  ...B.log,...Object.entries(B.raw).map(([c,r])=>`Messages ${c}: ${r.count}\n  ${r.last.join('\n  ')}`),
  `Battery: bike ${B.battery??'not sent'}, sensor ${H.battery??'not sent'}`,
  `Heart rate sensor: ${H.device?.name||'none'}, ${H.step}, ${H.count} messages${H.note?', '+H.note:''}`,
  'Values: '+(Object.entries(B.values).map(([k,v])=>`${k}=${v.x}`).join(', ')||'none')].join('\n')}
const copy=async(text,done)=>{try{await navigator.clipboard.writeText(text);toast(done)}catch{toast('Copying is blocked here. Please select the text by hand.')}};

/* ---------- recording ---------- */
/* The running ride is also kept on the device, so it survives a reload or a closed app. It then comes back paused. */
let R=db.pref.get('ride',null),beat=null,kept=0;
if(R?.on)pause(R,Date.now());
export const riding=()=>!!R?.on;
const fresh=()=>B.step==='on'&&Date.now()-B.at<=QUIET,live=()=>{const o=Object.fromEntries(Object.entries(B.values).map(([k,v])=>[k,v.x]));if(H.step==='on')delete o.heart;if(beating())o.heart=H.bpm;return o}; // the sensor counts more than what the bike says
const keep=()=>{kept=Date.now();db.pref.set('ride',R);keepGears()};
/* One second of the ride: count it, and let the training follow */
const beatOnce=()=>{const t=R.seconds,v=live(),on=fresh();count(R,Date.now(),v,on);if(on)follow(R,v,R.seconds-t)};
const lately=k=>{const v=(trail[k]||[]).slice(-8).filter(x=>x!=null);return v.length?v.reduce((a,b)=>a+b,0)/v.length:null};
function run(){clearInterval(beat);beat=R?.on?setInterval(()=>{beatOnce();if(Date.now()-kept>15000)keep();paintRide()},1000):null}
function startRide(){R=newRide(uid(),Date.now());R.plan=planFor();count(R,Date.now(),live(),fresh());keep();run();redraw()}
function toggle(){const now=Date.now();if(R.on){beatOnce();pause(R,now)}else resume(R,now);keep();run();redraw()}
addEventListener('pagehide',()=>{if(R)keep()});document.addEventListener('visibilitychange',()=>{if(document.hidden&&R)keep()});
function finish(){const b=(t,f,c='')=>h('button',{class:'btn '+c,type:'button',onclick:()=>{dlg.close();f()}},t);
  dialog('Stop this ride?',h('p',{},`${clock(Math.floor(R.seconds))} min, ${(R.distance/1000).toFixed(2)} km`),h('div',{class:'row wrap',style:{marginTop:'18px'}},b('Stop and save',save,'main'),b('Keep riding',()=>{}),b('Delete ride',()=>{R=null;keep();run();redraw()},'bad')))}
async function save(){if(!R)return;const now=Date.now();if(R.on)beatOnce();const e={...entry(R,now,H.device?.name),...trained(R)};
  try{await db.put('history',e)}catch(x){return toast('Could not save this ride: '+x.message)}
  R=null;keep();run();redraw();dlg.addEventListener('close',()=>gh.sync(),{once:true});ask(e,true,()=>document.dispatchEvent(new CustomEvent('entry',{detail:e})))}
/* Time and the start, pause and stop buttons. They stay in view while the tiles scroll. */
function controls(btn){ui.time=h('p',{class:'ridetime'});ui.dist=h('p',{class:'soft small'});
  return h('div',{class:'panel controls'},h('div',{class:'grow'},ui.time,ui.dist),R?[btn(R.on?'Pause':'Continue',toggle,'main'),btn('Stop',finish)]:btn('Start',startRide,'main'))}
function paintRide(){if(!ui?.time?.isConnected)return;ui.guide?.paint();ui.time.textContent=clock(Math.floor(R?.seconds||0));
  ui.dist.textContent=!R?'Ready to ride':km(R.distance)+' km, '+(!R.on?'paused':fresh()?'recording':B.step==='on'?'waiting for the bike':'not connected')}

/* A small curve of the last two minutes. The newest value is at the right edge. */
function spark(){const NS='http://www.w3.org/2000/svg',s=document.createElementNS(NS,'svg'),p=document.createElementNS(NS,'path');for(const[k,v]of[['viewBox',`0 0 ${TRAIL-1} 30`],['preserveAspectRatio','none'],['class','spark'],['aria-hidden','true']])s.setAttribute(k,v);s.append(p);return s}
function curve(t=[]){const v=t.filter(x=>x!=null);if(v.length<2)return'';const lo=Math.min(...v),hi=Math.max(...v),span=Math.max(hi-lo,hi*.1,1),mid=(lo+hi)/2;let pen=false,d='';
  t.forEach((x,i)=>{if(x==null){pen=false;return}d+=`${pen?'L':'M'}${TRAIL-t.length+i} ${(15-(x-mid)/span*26).toFixed(1)}`;pen=true});return d}
function tile(k){const[name,unit]=TILES[k],value=h('span',{class:'num'},'–'),line=spark(),extra=h('div',{}),zone=h('span',{class:'small zone'}),o=ui.tiles[k]={value,line:line.firstChild,extra,zone};
  return o.el=h('div',{class:'tile2'+(LARGE.includes(k)?' large':'')},h('dt',{},name),h('dd',{},value,unit?h('small',{},' '+unit):null,k==='heart'?zone:null,extra,line))}

/* ---------- the page ---------- */
function paint(){paintRide();if(!ui?.box.isConnected||B.step!=='on')return;const quiet=Date.now()-B.at>QUIET;
  ui.state.textContent=B.note?'Connected, but no bike data':quiet?B.at?'The bike has gone quiet. Keep pedalling.':'Connected. Start pedalling to see your values.':'Receiving data';
  // connected and still nothing: say so clearly, instead of leaving empty boxes
  const help=B.note||(!B.at&&Date.now()-B.since>PATIENCE?'Your bike is connected but has not sent any values yet. Pedal for a few seconds. If nothing changes, disconnect, close other bike apps and connect again.':'');
  if(ui.help.dataset.text!==help){ui.help.dataset.text=help;ui.help.hidden=!help;ui.help.replaceChildren(help,h('div',{style:{marginTop:'10px'}},h('button',{class:'btn',type:'button',onclick:()=>copy(report(),'Report copied.')},'Copy report')))}
  const v=live();for(const k in TILES)if(v[k]!==undefined&&!ui.tiles[k])ui.small.append(tile(k));
  for(const[k,t]of Object.entries(ui.tiles)){const x=v[k],text=x===undefined||quiet&&!(k==='heart'&&beating())?'–':(TILES[k][2]||String)(x);if(t.value.textContent!==text)t.value.textContent=text;
    if(k==='heart'){const z=beating()||!quiet?heartZone(x):null;t.el.dataset.zone=z?.key||'';t.zone.textContent=z?`${z.name}, ${z.note}`:''}
    const d=curve(trail[k]);if(t.line.getAttribute('d')!==d)t.line.setAttribute('d',d)}
  const text=report();if(ui.report.textContent!==text&&!String(getSelection()))ui.report.textContent=text}
function redraw(){document.dispatchEvent(new Event('devices'));if(ui?.box.isConnected){const old=ui.box;old.replaceWith(body());paint()}}
function body(){const btn=(t,f,c='')=>h('button',{class:'btn '+c,type:'button',onclick:f},t),box=h('div',{class:'bike'});ui={box,tiles:{}};
  if(R&&B.step!=='on')box.append(controls(btn));if(R)ui.guide=guide(R,lately,keep);
  if(!bluetooth()){const code=location.origin+location.pathname+'#bike',inside=/bluefy/i.test(navigator.userAgent),again=btn('Check again',()=>bluetooth()?redraw():toast('Still no Bluetooth access.'),'main');
    const facts=h('details',{class:'rename'},h('summary',{},'Technical details'),h('pre',{},noAccess()),btn('Copy details',()=>copy(noAccess(),'Details copied.')));
    if(inside)box.append(h('div',{class:'note'},h('b',{},'Bluefy has not given this page Bluetooth access yet. '),'The button to connect your bike appears here as soon as it does.'),
      h('ol',{class:'steps'},h('li',{},'Check that Bluetooth is on, and that Bluefy may use it: iPhone Settings, Bluefy, Bluetooth.'),h('li',{},'Reload the page in Bluefy, or close Bluefy fully and open it again.')),again,facts);
    else box.append(h('div',{class:'note'},h('b',{},'Your bike cannot connect in this browser. '),'Safari and the Home Screen app have no access to Bluetooth. Open this tab in another browser, as described here. The rest of Cooltrane works as usual.'),
      h('h2',{},'On iPhone or iPad'),h('ol',{class:'steps'},h('li',{},'Install the free browser ',h('a',{href:STORE,target:'_blank',rel:'noopener noreferrer'},'Bluefy'),'.'),h('li',{},'Open this address in Bluefy:',h('code',{},code))),btn('Copy address',()=>copy(code,'Address copied.')),
      h('h2',{},'On Android or a computer'),h('p',{},'Open Cooltrane in Chrome.'),h('h2',{},'Already in one of these?'),again,facts);
    return box}
  const last=known('bike')[0],band=known('heart')[0];
  if(B.step==='idle'||B.step==='lost'){if(B.note)box.append(h('div',{class:'note',role:'status'},B.note));
    box.append(...[h('p',{style:{marginTop:'12px'}},'Connect your bike to see power, cadence and speed live while you ride.'),...R?[]:[card(redraw)],H.step==='on'?h('p',{class:'soft small',style:{marginTop:'12px'}},`${H.device.name||KINDS.heart.title} is connected.`):'',h('ol',{class:'steps'},h('li',{},'Close Zwift, Kinomap and similar apps. Many bikes talk to one app at a time.'),h('li',{},'Start pedalling, so the bike wakes up.'),h('li',{},last?'Tap the button to connect.':'Tap the button and choose your bike.')),
      ...B.step==='lost'?[btn('Connect again',()=>connect(B.device),'main big'),h('div',{class:'row wrap',style:{marginTop:'12px'}},btn('Choose another bike',()=>choose(false)),btn('Show all devices',()=>choose(true)))]
        :last?[btn('Connect '+(last.name||'your bike'),()=>use(last),'main big'),h('div',{class:'row wrap',style:{marginTop:'12px'}},btn('Choose another bike',()=>choose(false)),btn('Show all devices',()=>choose(true)))]
        :[btn('Connect bike',()=>choose(false),'main big'),h('div',{style:{marginTop:'12px'}},btn('Show all devices',()=>choose(true)))]]);return box}
  const name=(B.want||B.device)?.name||'Bike without a name';ui.state=h('p',{class:'soft',role:'status'},'Connecting …');
  if(B.step==='connecting'){box.append(h('div',{class:'row between',style:{marginTop:'14px'}},h('div',{class:'grow'},h('h3',{},name),ui.state),btn('Cancel',stop)));return box}
  ui.help=h('div',{class:'note',role:'status',hidden:true});ui.report=h('pre',{});ui.small=h('dl',{class:'cockpit small-tiles'});
  const large=h('dl',{class:'cockpit'},LARGE.map(tile)),off=H.step==='idle'||H.step==='lost';
  // without a sensor, its tile is the place to connect one
  if(off)ui.tiles.heart.extra.append(btn(H.step==='lost'?'Connect again':band?'Connect '+(band.name||'your sensor'):'Connect sensor',()=>H.step==='lost'?connectHeart(H.device):band?use(band):chooseHeart(false)));else if(H.step==='connecting')ui.tiles.heart.extra.append(h('p',{class:'soft small'},'Connecting …'));
  // large screens: keep one half free, so a film can float there as picture in picture. This page never plays sound, so the film keeps the headphones.
  const roomy=()=>db.pref.get('movie',false),room=btn('',()=>{db.pref.set('movie',!roomy());fit()},'movie'),fit=()=>{box.classList.toggle('beside',roomy());room.textContent=roomy()?'Use the whole screen':'Make room for a film'};fit();
  if(H.step==='on'&&H.battery!=null)ui.tiles.heart.extra.append(h('p',{class:'soft small'},'Sensor '+level(H)));
  box.append(h('div',{class:'row between'},ui.state,room),ui.help,H.note?h('div',{class:'note',role:'status'},H.note,h('div',{style:{marginTop:'10px'}},btn('Show all devices',()=>chooseHeart(true)))):'',R?ui.guide?.el||'':card(redraw),large,ui.small,h('p',{class:'soft small'},'The curves show the last two minutes.'),controls(btn),
    h('div',{class:'row between device'},h('div',{class:'grow'},h('b',{},name),h('p',{class:'soft small'},'Bike, '+level(B,'does not send a battery level'))),btn('Disconnect',stop)),
    off?'':h('div',{class:'row between device'},h('div',{class:'grow'},h('b',{},(H.want||H.device)?.name||'Sensor without a name'),h('p',{class:'soft small'},'Heart rate sensor'+(H.battery==null?'':', '+level(H)))),btn(H.step==='on'?'Disconnect sensor':'Cancel',stopHeart)),
    h('details',{class:'rename'},h('summary',{},'What the bike sends'),ui.report,btn('Copy report',()=>copy(report(),'Report copied.'))));
  return box}
/* Bluefy adds its Bluetooth access itself, sometimes only after the page has loaded. So keep looking while it is missing. */
if(!bluetooth()){const t=setInterval(()=>{if(bluetooth()){clearInterval(t);redraw()}},500)}
export async function bikeTab(){const el=[h('p',{class:'brand'},'Cooltrane'),head('Bike'),body()];setTimeout(paint);return el}
