/* The settings dialog. */
import * as db from './store.js';
import * as gh from './sync.js';
import {h,open,link} from './ui.js';
import {GENERAL} from './catalog.js';
import {rulesConsole} from './console.js';
import {VERSION} from './version.js';

const owner=()=>/^(.+)\.github\.io$/.exec(location.hostname)?.[1];
export function settings(){const c=gh.cloud(),tick=(k,d,t,sub)=>h('label',{class:'row',style:{fontWeight:'400'}},h('input',{type:'checkbox',...(db.pref.get(k,d)?{checked:true}:{}),onchange:e=>db.pref.set(k,e.target.checked)}),h('span',{},h('b',{},t),h('span',{class:'soft small',style:{display:'block'}},sub)));
  const st=h('p',{class:'soft small',style:{marginTop:'10px'}});gh.state.on=()=>{st.textContent=gh.state.text};gh.state.on();
  const repo=h('input',{value:c?.repo||(owner()?owner()+'/cooltrane-data':''),autocapitalize:'none',spellcheck:'false',placeholder:'your-name/cooltrane-data'}),key=h('input',{type:'password',autocomplete:'off'}),go=h('button',{class:'btn main',type:'button',style:{marginTop:'14px'},onclick:async()=>{go.disabled=true;try{await gh.connect(repo.value,key.value);settings()}catch(e){st.textContent=e.message;go.disabled=false}}},'Connect');
  open('Settings',h('h2',{style:{marginTop:0}},'Sound'),tick('voice',true,'Bell and spoken names','You can also switch this during a session.'),tick('mix',false,'Play over my own music','On a phone, the voice then follows the silent switch.'),
    h('h2',{},'Your data'),h('p',{},'Your sessions and history are stored on this device. To use them on several devices, connect a private GitHub repository.'),
    c?[h('p',{style:{marginTop:'10px'}},'Connected to '+c.repo),h('div',{class:'row wrap',style:{marginTop:'12px'}},h('button',{class:'btn',type:'button',onclick:()=>gh.sync()},'Save now'),h('button',{class:'btn bad',type:'button',onclick:()=>{gh.disconnect();settings()}},'Disconnect')),st]
      :[h('label',{},'Private repository',repo),h('label',{},'Access key',key),h('p',{class:'soft small',style:{marginTop:'8px'}},'Make a fine-grained key on GitHub for this one repository, with "Contents: Read and write". It is stored on this device only.'),go,st],
    h('h2',{},'Sources'),h('p',{},'Every position lists the pages behind its tags. These cover safety and intensity in general:'),h('ul',{class:'src'},GENERAL.map(link)),h('button',{class:'quiet',type:'button',onclick:rulesConsole},'Cooltrane '+VERSION))}

