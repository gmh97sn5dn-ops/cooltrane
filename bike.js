/* The Bike tab: connects to an indoor bike over Bluetooth, shows what it sends and records rides.
   The connection lives here, not in the page, so it stays when you look at another tab. */
import * as db from './store.js';
import * as gh from './sync.js';
import {h,head,toast,clock,uid,open as dialog,dlg} from './ui.js';
import {ask} from './player.js';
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
const FITNESS=id(0x1826),POWER=id(0x1818),SPEED=id(0x1816),HEART=id(0x180d),INFO=id(0x180a);
const SERVICES={[FITNESS]:'Fitness machine (FTMS)',[POWER]:'Cycling power',[SPEED]:'Speed and cadence',[HEART]:'Heart rate',[INFO]:'Device information'};
/* In order of trust: a value from an earlier source is never replaced by a later one. */
const SOURCES=[{service:FITNESS,char:id(0x2ad2),read:()=>indoorBike},{service:POWER,char:id(0x2a63),read:()=>{const t=crank();return v=>cyclingPower(v,t,Date.now())}},
  {service:SPEED,char:id(0x2a5b),read:()=>{const t=crank();return v=>speedCadence(v,t,Date.now())}},{service:HEART,char:id(0x2a37),read:()=>heartRate}];
const MAIN={power:['Power','W'],cadence:['Cadence','rpm'],speed:['Speed','km/h']};
const MORE={distance:['Distance','km',x=>(x/1000).toFixed(2)],resistance:['Resistance',''],energy:['Energy','kcal'],heart:['Heart rate','bpm'],elapsed:['Time on the bike','',clock],avgPower:['Average power','W'],avgCadence:['Average cadence','rpm'],avgSpeed:['Average speed','km/h']};
const STORE='https://apps.apple.com/app/id1492822055',QUIET=5000,PATIENCE=10000;

/* step: idle, connecting, on, lost. turn: goes up with every attempt, so an answer that arrives late is ignored. */
const B={step:'idle',device:null,turn:0,values:{},at:0,services:[],info:[],raw:{},log:[],since:0,note:''};
let ui=null,timer=null,lock=null;
const awake=async on=>{try{if(on)lock??=await navigator.wakeLock?.request('screen');else{await lock?.release();lock=null}}catch{}};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&B.step==='on'){lock=null;awake(true)}});
const within=(p,ms)=>{let t;return Promise.race([p,new Promise((_,no)=>{t=setTimeout(()=>no(Error('The bike did not answer in time.')),ms)})]).finally(()=>clearTimeout(t))};
function set(step,note=''){B.step=step;B.note=note;if(step==='on')B.since=Date.now();clearInterval(timer);if(step==='on')timer=setInterval(paint,500);awake(step==='on');redraw()}

/* Call directly from a tap: browsers only open the list of devices after one. */
async function choose(all){
  const turn=++B.turn,optionalServices=Object.keys(SERVICES);let device;
  try{device=await navigator.bluetooth.requestDevice(all?{acceptAllDevices:true,optionalServices}:{filters:[{services:[FITNESS]},{services:[POWER]},{services:[SPEED]}],optionalServices})}
  catch(e){if(turn!==B.turn)return;return set('idle',e?.name==='NotFoundError'||/cancel/i.test(e?.message||e)?'No bike was chosen. If yours was not in the list, keep pedalling and try "Show all devices".':'Bluetooth did not start: '+why(e))}
  if(turn===B.turn)connect(device)}
async function connect(device){
  const turn=++B.turn,stale=()=>turn!==B.turn;
  const isNew=B.device!==device;Object.assign(B,{device,values:{},at:0,services:[],info:[],raw:{},log:[]});set('connecting');
  try{
    if(isNew)device.addEventListener('gattserverdisconnected',()=>{if(B.device===device&&B.step==='on'){B.turn++;set('lost','The connection to the bike was lost. Bikes often switch Bluetooth off when you stop pedalling.')}});
    const gatt=await within(device.gatt.connect(),20000);if(stale())return;
    let listening=0;if(ui.state)ui.state.textContent='Connected. Asking the bike what it can send …';
    // one request after the other: phones refuse several at once
    for(const uuid of Object.keys(SERVICES)){
      let service;try{service=await within(gatt.getPrimaryService(uuid),10000)}catch(e){if(stale())return;B.log.push(`${uuid.slice(4,8)} not available: ${why(e)}`);continue}if(stale())return;
      let chars=[];try{chars=await within(service.getCharacteristics(),10000)}catch{}if(stale())return;
      B.services.push({uuid,chars:chars.map(short)});
      if(uuid===INFO)await details(chars);
      const s=SOURCES.find(s=>s.service===uuid);if(!s)continue;
      try{const c=chars.find(c=>same(c,s.char))||await within(service.getCharacteristic(s.char),10000),read=s.read(),rank=SOURCES.indexOf(s);
        if(stale())return;c.addEventListener('characteristicvaluechanged',e=>{if(!stale())receive(rank,short(c),read,e.target.value)});
        await within(c.startNotifications(),10000);listening++}catch(e){B.log.push(`${short({uuid:s.char})} not started: ${why(e)}`)}
      if(stale())return}
    if(!device.gatt.connected)throw Error('The bike closed the connection.');
    set('on',listening?'':'Connected, but this device offers none of the bike data that Cooltrane understands. The report below shows what it does offer.')
  }catch(e){if(stale())return;B.turn++;drop(device);set('lost','Could not connect: '+why(e))}}
const drop=d=>{try{d?.gatt.disconnect()}catch{}};
/* Maker, model and versions, if the bike tells. The serial number is left out. */
async function details(chars){for(const[n,t]of[[0x2a29,'Maker'],[0x2a24,'Model'],[0x2a26,'Firmware'],[0x2a28,'Software']]){const c=chars.find(c=>same(c,id(n)));if(!c)continue;
  try{const text=new TextDecoder().decode(await within(c.readValue(),5000)).replace(/\0/g,'').trim();if(text)B.info.push([t,text.slice(0,60)])}catch{}}}
function receive(rank,char,read,v){if(!v)return;const now=Date.now(),raw=B.raw[char]??={count:0,last:[]};raw.count++;raw.last=[hex(v),...raw.last].slice(0,5);B.at=now;
  for(const[k,x]of Object.entries(read(v))){const old=B.values[k];if(!old||old.rank>=rank)B.values[k]={x,rank}}
  paint()}
function stop(){B.turn++;const d=B.device;set('idle');drop(d)}

const shown=(k,[,,f])=>B.values[k]?(f||String)(B.values[k].x):'–';
function report(){return['Cooltrane '+VERSION+', bike report',navigator.userAgent,'Device: '+(B.device?.name||'no name'),...B.info.map(x=>x.join(': ')),
  ...B.services.map(s=>`Service ${s.uuid.slice(4,8)} ${SERVICES[s.uuid]}: ${s.chars.join(' ')||'no list'}`),
  ...B.log,...Object.entries(B.raw).map(([c,r])=>`Messages ${c}: ${r.count}\n  ${r.last.join('\n  ')}`),
  'Values: '+(Object.entries(B.values).map(([k,v])=>`${k}=${v.x}`).join(', ')||'none')].join('\n')}
const copy=async(text,done)=>{try{await navigator.clipboard.writeText(text);toast(done)}catch{toast('Copying is blocked here. Please select the text by hand.')}};

/* ---------- recording ---------- */
/* The running ride is also kept on the device, so it survives a reload or a closed app. It then comes back paused. */
let R=db.pref.get('ride',null),beat=null,kept=0;
if(R?.on)pause(R,Date.now());
export const riding=()=>!!R?.on;
const fresh=()=>B.step==='on'&&Date.now()-B.at<=QUIET,live=()=>Object.fromEntries(Object.entries(B.values).map(([k,v])=>[k,v.x]));
const keep=()=>{kept=Date.now();db.pref.set('ride',R)};
function run(){clearInterval(beat);beat=R?.on?setInterval(()=>{count(R,Date.now(),live(),fresh());if(Date.now()-kept>15000)keep();paintRide()},1000):null}
function startRide(){R=newRide(uid(),Date.now());count(R,Date.now(),live(),fresh());keep();run();redraw()}
function toggle(){const now=Date.now();if(R.on){count(R,now,live(),fresh());pause(R,now)}else resume(R,now);keep();run();redraw()}
addEventListener('pagehide',()=>{if(R)keep()});document.addEventListener('visibilitychange',()=>{if(document.hidden&&R)keep()});
function finish(){const b=(t,f,c='')=>h('button',{class:'btn '+c,type:'button',onclick:()=>{dlg.close();f()}},t);
  dialog('Finish this ride?',h('p',{},`${clock(Math.floor(R.seconds))} min, ${(R.distance/1000).toFixed(2)} km`),h('div',{class:'row wrap',style:{marginTop:'18px'}},b('Finish and save',save,'main'),b('Keep riding',()=>{}),b('Delete ride',()=>{R=null;keep();run();redraw()},'bad')))}
async function save(){if(!R)return;const now=Date.now();if(R.on)count(R,now,live(),fresh());const e=entry(R,now);
  try{await db.put('history',e)}catch(x){return toast('Could not save this ride: '+x.message)}
  R=null;keep();run();redraw();dlg.addEventListener('close',()=>gh.sync(),{once:true});ask(e)}
function ridePanel(btn){if(!R)return null;ui.time=h('p',{class:'ridetime'});ui.dist=h('p',{class:'soft'});
  return h('div',{class:'panel ride'},ui.time,ui.dist,h('div',{class:'row wrap',style:{marginTop:'12px'}},btn(R.on?'Pause':'Continue',toggle,'main'),btn('Finish',finish)))}
function paintRide(){if(!R||!ui?.time?.isConnected)return;ui.time.textContent=clock(Math.floor(R.seconds));
  ui.dist.textContent=`${(R.distance/1000).toFixed(2)} km, `+(!R.on?'paused':fresh()?'recording':B.step==='on'?'waiting for the bike':'waiting for the connection')}

/* ---------- the page ---------- */
function paint(){paintRide();if(!ui?.box.isConnected||B.step!=='on')return;const quiet=Date.now()-B.at>QUIET;
  ui.state.textContent=B.note?'Connected, but no bike data':quiet?B.at?'The bike has gone quiet. Keep pedalling.':'Connected. Start pedalling to see your values.':'Receiving data';
  // connected and still nothing: say so clearly, instead of leaving empty boxes
  const help=B.note||(!B.at&&Date.now()-B.since>PATIENCE?'Your bike is connected but has not sent any values yet. Pedal for a few seconds. If nothing changes, disconnect, close other bike apps and connect again.':'');
  if(ui.help.dataset.text!==help){ui.help.dataset.text=help;ui.help.hidden=!help;ui.help.replaceChildren(help,h('div',{style:{marginTop:'10px'}},h('button',{class:'btn',type:'button',onclick:()=>copy(report(),'Report copied.')},'Copy report')))}
  for(const[k,m]of Object.entries(MAIN))ui.main[k].textContent=quiet?'–':shown(k,m);
  const extra=Object.entries(MORE).filter(([k])=>B.values[k]);
  ui.more.replaceChildren(...extra.map(([k,m])=>h('div',{},h('dt',{},m[0]),h('dd',{},shown(k,m),m[1]?h('small',{},' '+m[1]):null))));
  const text=report();if(ui.report.textContent!==text&&!String(getSelection()))ui.report.textContent=text}
function redraw(){if(ui?.box.isConnected){const old=ui.box;old.replaceWith(body());paint()}}
function body(){const btn=(t,f,c='')=>h('button',{class:'btn '+c,type:'button',onclick:f},t),box=h('div',{});ui={box,main:{}};
  const panel=ridePanel(btn);if(panel&&B.step!=='on')box.append(panel);
  if(!bluetooth()){const code=location.origin+location.pathname+'#bike',inside=/bluefy/i.test(navigator.userAgent),again=btn('Check again',()=>bluetooth()?redraw():toast('Still no Bluetooth access.'),'main');
    const facts=h('details',{class:'rename'},h('summary',{},'Technical details'),h('pre',{},noAccess()),btn('Copy details',()=>copy(noAccess(),'Details copied.')));
    if(inside)box.append(h('div',{class:'note'},h('b',{},'Bluefy has not given this page Bluetooth access yet. '),'The button to connect your bike appears here as soon as it does.'),
      h('ol',{class:'steps'},h('li',{},'Check that Bluetooth is on, and that Bluefy may use it: iPhone Settings, Bluefy, Bluetooth.'),h('li',{},'Reload the page in Bluefy, or close Bluefy fully and open it again.')),again,facts);
    else box.append(h('div',{class:'note'},h('b',{},'Your bike cannot connect in this browser. '),'Safari and the Home Screen app have no access to Bluetooth. Open this tab in another browser, as described here. The rest of Cooltrane works as usual.'),
      h('h2',{},'On iPhone or iPad'),h('ol',{class:'steps'},h('li',{},'Install the free browser ',h('a',{href:STORE,target:'_blank',rel:'noopener noreferrer'},'Bluefy'),'.'),h('li',{},'Open this address in Bluefy:',h('code',{},code))),btn('Copy address',()=>copy(code,'Address copied.')),
      h('h2',{},'On Android or a computer'),h('p',{},'Open Cooltrane in Chrome.'),h('h2',{},'Already in one of these?'),again,facts);
    return box}
  if(B.step==='idle'||B.step==='lost'){if(B.note)box.append(h('div',{class:'note',role:'status'},B.note));
    box.append(...[h('p',{style:{marginTop:'12px'}},'Connect your bike to see power, cadence and speed live while you ride.'),h('ol',{class:'steps'},h('li',{},'Close Zwift, Kinomap and similar apps. Many bikes talk to one app at a time.'),h('li',{},'Start pedalling, so the bike wakes up.'),h('li',{},'Tap the button and choose your bike.')),
      ...B.step==='lost'?[btn('Connect again',()=>connect(B.device),'main big'),h('div',{class:'row wrap',style:{marginTop:'12px'}},btn('Choose another bike',()=>choose(false)),btn('Show all devices',()=>choose(true)))]
        :[btn('Connect bike',()=>choose(false),'main big'),h('div',{style:{marginTop:'12px'}},btn('Show all devices',()=>choose(true)))]]);return box}
  const name=B.device?.name||'Bike without a name';ui.state=h('p',{class:'soft',role:'status'},'Connecting …');
  box.append(h('div',{class:'row between',style:{marginTop:'14px'}},h('div',{class:'grow'},h('h3',{},name),ui.state),btn(B.step==='on'?'Disconnect':'Cancel',stop)));
  if(B.step==='connecting')return box;
  const tiles=Object.entries(MAIN).map(([k,[t,u]])=>h('div',{},h('dt',{},t),h('dd',{},ui.main[k]=h('span',{}),h('small',{},u))));
  ui.help=h('div',{class:'note',role:'status',hidden:true});ui.more=h('dl',{class:'facts'});ui.report=h('pre',{});
  box.append(ui.help,h('dl',{class:'live'},tiles),panel||btn('Start ride',startRide,'main big'),h('div',{style:{height:'18px'}}),ui.more,
    h('details',{class:'rename'},h('summary',{},'What the bike sends'),ui.report,btn('Copy report',()=>copy(report(),'Report copied.'))));
  return box}
/* Bluefy adds its Bluetooth access itself, sometimes only after the page has loaded. So keep looking while it is missing. */
if(!bluetooth()){const t=setInterval(()=>{if(bluetooth()){clearInterval(t);redraw()}},500)}
export async function bikeTab(){const el=[h('p',{class:'brand'},'Cooltrane'),head('Bike'),body()];setTimeout(paint);return el}
