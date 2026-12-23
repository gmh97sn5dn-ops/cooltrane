/* The settings dialog. */
import * as db from './store.js';
import * as gh from './sync.js';
import {test} from './sound.js';
import {h,open,link} from './ui.js';
import {GENERAL,CUES} from './catalog.js';
import {rulesConsole} from './console.js';
import {VERSION} from './version.js';

/* Plays a bell and a word, and asks. iPads and iPhones do not tell the app when a sound stays silent. */
function soundTest(){const box=h('div',{style:{marginTop:'12px'}}),b=(t,f,main)=>h('button',{class:'btn'+(main?' main':''),type:'button',onclick:f},t);
  const ways=[['web','first'],['tag','second']];
  const ask=async i=>{const[use,nth]=ways[i],asked=text=>box.replaceChildren(h('p',{},text),h('div',{class:'row wrap',style:{marginTop:'8px'}},b('Yes',()=>{db.pref.set('sound',use);box.replaceChildren(h('p',{},'Good. Sessions on this device now use this way.'),b('Test again',()=>ask(0)))},true),b('No',()=>i+1<ways.length?ask(i+1):fail()),b('Play again',()=>ask(i))));
    asked('Playing …');const state=await test(use,CUES.next);if(state==='blocked')return asked(`The ${nth} way is blocked right now. Tap No to try the ${i?'first':'second'} one.`);asked(`Did you hear a bell and the word "Next"? This is the ${nth} way of playing sound.`)};
  const fail=()=>box.replaceChildren(h('p',{},'Then the sound stops outside the app. Please check:'),h('ul',{},['Turn the volume up while the test plays.','See in Control Centre if the sound goes to headphones or a speaker.','Switch silent mode off, above all if "Play over my own music" is on.','Close Cooltrane fully and open it again. If that does not help, restart the device.'].map(t=>h('li',{},t))),b('Test again',()=>ask(0)));
  box.append(b('Test the sound',()=>ask(0)));return box}
const owner=()=>/^(.+)\.github\.io$/.exec(location.hostname)?.[1];
export function settings(){const c=gh.cloud(),tick=(k,d,t,sub)=>h('label',{class:'row',style:{fontWeight:'400'}},h('input',{type:'checkbox',...(db.pref.get(k,d)?{checked:true}:{}),onchange:e=>db.pref.set(k,e.target.checked)}),h('span',{},h('b',{},t),h('span',{class:'soft small',style:{display:'block'}},sub)));
  const st=h('p',{class:'soft small',style:{marginTop:'10px'}});gh.state.on=()=>{st.textContent=gh.state.text};gh.state.on();
  const repo=h('input',{value:c?.repo||(owner()?owner()+'/cooltrane-data':''),autocapitalize:'none',spellcheck:'false',placeholder:'your-name/cooltrane-data'}),key=h('input',{type:'password',autocomplete:'off'}),go=h('button',{class:'btn main',type:'button',style:{marginTop:'14px'},onclick:async()=>{go.disabled=true;try{await gh.connect(repo.value,key.value);settings()}catch(e){st.textContent=e.message;go.disabled=false}}},'Connect');
  open('Settings',h('h2',{style:{marginTop:0}},'Sound'),tick('voice',true,'Bell and spoken names','You can also switch this during a session.'),tick('mix',false,'Play over my own music','On a phone, the voice then follows the silent switch.'),
    soundTest(),
    h('h2',{},'Your data'),h('p',{},'Your sessions and history are stored on this device. To use them on several devices, connect a private GitHub repository.'),
    c?[h('p',{style:{marginTop:'10px'}},'Connected to '+c.repo),h('div',{class:'row wrap',style:{marginTop:'12px'}},h('button',{class:'btn',type:'button',onclick:()=>gh.sync()},'Save now'),h('button',{class:'btn bad',type:'button',onclick:()=>{gh.disconnect();settings()}},'Disconnect')),st]
      :[h('label',{},'Private repository',repo),h('label',{},'Access key',key),h('p',{class:'soft small',style:{marginTop:'8px'}},'Make a fine-grained key on GitHub for this one repository, with "Contents: Read and write". It is stored on this device only.'),go,st],
    h('h2',{},'Sources'),h('p',{},'Every position lists the pages behind its tags. These cover safety and intensity in general:'),h('ul',{class:'src'},GENERAL.map(link)),h('button',{class:'quiet',type:'button',onclick:rulesConsole},'Cooltrane '+VERSION))}

