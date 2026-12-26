/* The Connections screen: the bikes and sensors this device knows, and the private repository for sessions and history. */
import * as gh from './sync.js';
import {h,ib,head,day,toast,nav,state} from './ui.js';
import {KINDS,links,ready,add,use,leave,forget} from './bike.js';

const btn=(t,f,c='',x={})=>h('button',{class:'btn '+c,type:'button',onclick:f,...x},t);
/* Known devices, newest first. Nothing connects by itself: each has a button. */
function devices(){const box=h('div',{});let busy=new Set(); // one bike and one sensor at a time
  const row=x=>h('li',{class:'link-row'},h('div',{class:'grow'},h('b',{},x.name||KINDS[x.kind].noname),h('p',{class:'soft small'},KINDS[x.kind].title+', '+(x.step==='on'?'connected'+(x.battery==null?'':`, battery ${x.battery}%`):x.step==='connecting'?'connecting …':'last used '+day(x.last).replace(/^(To|Yes)/,s=>s.toLowerCase())))),
    x.step==='on'?btn('Disconnect',()=>leave(x.kind)):x.step==='connecting'?btn('Cancel',()=>leave(x.kind)):ready()&&!busy.has(x.kind)?btn('Connect',()=>use(x),'main'):null,
    x.step?null:ib('x','Forget '+(x.name||KINDS[x.kind].noname),()=>{forget(x);toast('Forgotten. You can add it again at any time.')}));
  const draw=()=>{const{known,notes}=links();busy=new Set(known.filter(x=>x.step).map(x=>x.kind));box.replaceChildren(...[
    known.length?h('ul',{class:'list'},known.map(row)):h('p',{class:'soft'},'No devices yet. A bike or sensor is remembered here once it has connected.'),
    ...notes.map(n=>h('div',{class:'note',role:'status'},n.text,ready()&&n.pick?h('div',{style:{marginTop:'10px'}},btn('Show all devices',()=>add(n.kind,true))):'')),
    ready()?h('div',{class:'row wrap',style:{marginTop:'14px'}},busy.has('bike')?null:btn('Add a bike',()=>add('bike')),busy.has('heart')?null:btn('Add a heart rate sensor',()=>add('heart')))
      :h('p',{class:'soft small',style:{marginTop:'12px'}},'This browser has no access to Bluetooth. On iPhone and iPad, open Cooltrane in Bluefy to connect. Each browser remembers its own devices.')].flat())};
  const on=()=>box.isConnected?draw():document.removeEventListener('devices',on);draw();setTimeout(()=>document.addEventListener('devices',on));return box}

const owner=()=>/^(.+)\.github\.io$/.exec(location.hostname)?.[1];
function github(){const c=gh.cloud(),again=()=>{if(state.tab==='links')nav.show()},st=h('p',{class:'soft small',role:'status',style:{marginTop:'10px'}});gh.state.on=()=>{st.textContent=gh.state.text};gh.state.on();
  const intro=h('p',{},'Your sessions and history are stored on this device. To use them on several devices, connect a private GitHub repository.');
  if(c)return[intro,h('p',{style:{marginTop:'10px'}},'Connected to '+c.repo),h('div',{class:'row wrap',style:{marginTop:'12px'}},btn('Save now',()=>gh.sync()),btn('Disconnect',()=>{gh.disconnect();again()},'bad',{'aria-label':'Disconnect GitHub'})),st];
  const repo=h('input',{value:owner()?owner()+'/cooltrane-data':'',autocapitalize:'none',spellcheck:'false',placeholder:'your-name/cooltrane-data'}),key=h('input',{type:'password',autocomplete:'off'}),
    go=btn('Connect',async()=>{go.disabled=true;try{await gh.connect(repo.value,key.value);again()}catch(e){st.textContent=e.message;go.disabled=false}},'main',{'aria-label':'Connect GitHub',style:{marginTop:'14px'}});
  return[intro,h('label',{},'Private repository',repo),h('label',{},'Access key',key),h('p',{class:'soft small',style:{marginTop:'8px'}},'Make a fine-grained key on GitHub for this one repository, with "Contents: Read and write". It is stored on this device only.'),go,st]}
export const linksTab=()=>[head('Connections'),h('h2',{},'Bike and sensors'),devices(),h('h2',{},'Your data on GitHub'),github()].flat();
