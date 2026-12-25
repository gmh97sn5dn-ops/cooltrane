// The Bike tab with a simulated bike. Needs the local server, see FORMAT.md. Run: node tests/bike.mjs
import {createRequire} from 'module';import fs from 'fs';const {chromium}=createRequire('/opt/node22/lib/node_modules/')('playwright');
const U='http://localhost:8123/',S='/tmp/shots/';fs.mkdirSync(S,{recursive:true});let bad=0;
const ok=(c,m)=>{if(!c)bad++;console.log(c?'ok  ':'FAIL',m)},b=await chromium.launch();
const page=async(mode,o={})=>{const c=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:1.5,hasTouch:true,isMobile:true,serviceWorkers:'block',...o}),p=await c.newPage();p.setDefaultTimeout(6000);p.on('pageerror',e=>{bad++;console.log('PAGEERROR',e.stack)});p.on('console',m=>m.type()==='error'&&console.log('console',m.text()));
  await p.addInitScript(mode=>{if(mode==='none')return Object.defineProperty(navigator,'bluetooth',{value:undefined});
    const id=n=>`0000${n.toString(16)}-0000-1000-8000-00805f9b34fb`;let busy=false;
    const op=async f=>{if(busy)throw Error('GATT operation already in progress');busy=true;await new Promise(r=>setTimeout(r,5));busy=false;return f()};
    const char=(n,value)=>Object.assign(new EventTarget,{uuid:mode==='bluefy'?n.toString(16).toUpperCase():id(n),value:null,startNotifications(){return op(()=>{this.on=true;return this})},readValue:()=>op(()=>new DataView(new TextEncoder().encode(value).buffer))});
    const data=char(0x2ad2),cps=char(0x2a63),info=char(0x2a24,'ICR50 (simulated)');
    const all=mode!=='other'?{[id(0x1826)]:[data],[id(0x1818)]:[cps],[id(0x180a)]:[info]}:{[id(0x180a)]:[info]};
    const send=(c,bytes)=>{if(!c.on)return;c.value=new DataView(Uint8Array.from(bytes).buffer);c.dispatchEvent(new Event('characteristicvaluechanged'))};
    const device=Object.assign(new EventTarget,{name:'Test bike',gatt:{connected:false,connect(){return op(()=>{this.connected=true;return this})},disconnect(){if(!this.connected)return;this.connected=false;data.on=cps.on=false;device.dispatchEvent(new Event('gattserverdisconnected'))},
      getPrimaryService:u=>op(()=>{if(!all[u])throw Error('No such service');return{uuid:u,getCharacteristics:()=>op(()=>all[u]),getCharacteristic:c=>op(()=>{const x=all[u].find(x=>x.uuid===c);if(!x)throw Error('No such characteristic');return x})}})}});
    window.sim={device,asked:[],refuse:false,data:b=>send(data,b),power:b=>send(cps,b)};
    Object.defineProperty(navigator,'bluetooth',{value:{requestDevice:async o=>{sim.asked.push(o);if(sim.refuse)throw new DOMException('User cancelled','NotFoundError');return device}}})},mode);
  await p.goto(U+'#bike');await p.getByRole('heading',{name:'Bike'}).waitFor();return p};
const fits=p=>p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),live=p=>p.locator('.live span').allTextContents(),RIDE=[0x74,0,0xf6,0x09,0xab,0,0xb8,0x0b,0,12,0,182,0];

let p=await page('none',{viewport:{width:320,height:640}});ok(await p.getByText('cannot connect in this browser').count()===1&&await p.getByRole('link',{name:'Bluefy'}).count()===1,'without Bluetooth it explains Bluefy');ok(await fits(p),'fits 320 px');await p.screenshot({path:S+'bike-none.png',fullPage:true});
await p.locator('#tabs button').nth(1).click();await p.getByText('Choose a session').waitFor();ok(true,'the other tabs still work');

p=await page('ftms');await p.screenshot({path:S+'bike-idle.png'});await p.evaluate(()=>sim.refuse=true);await p.getByRole('button',{name:'Connect bike'}).click();await p.getByText('No bike was chosen').waitFor();ok(true,'closing the list is no error');
await p.evaluate(()=>sim.refuse=false);await p.getByRole('button',{name:'Connect bike'}).click();await p.getByText('Start pedalling to see').waitFor();ok((await live(p)).join()==='–,–,–','connected, no values yet');
await p.evaluate(b=>{sim.data(b);sim.power([0,0,99,0])},RIDE);ok((await live(p)).join()==='182,85.5,25.5','live values: '+await live(p));ok(/3\.00 km/.test(await p.locator('.facts').textContent()),'distance');ok(await fits(p),'fits');
await p.getByText('What the bike sends').click();const rep=await p.locator('pre').textContent();ok(/ICR50/.test(rep)&&/74 00 f6 09/.test(rep),'report');await p.screenshot({path:S+'bike-live.png',fullPage:true});
await p.locator('#tabs button').nth(1).click();await p.getByText('Choose a session').waitFor();await p.evaluate(b=>{b[11]=210;sim.data(b)},RIDE);await p.locator('#tabs button').nth(3).click();await p.locator('.live').waitFor();await p.waitForTimeout(50);ok((await live(p))[0]==='210','stays connected on another tab');
await p.getByText('gone quiet').waitFor({timeout:8000});ok((await live(p))[0]==='–','old values disappear');
await p.evaluate(()=>sim.device.gatt.disconnect());await p.getByRole('button',{name:'Connect again'}).click();await p.getByText('Start pedalling to see').waitFor();await p.evaluate(b=>sim.data(b),RIDE);ok((await live(p))[0]==='182','reconnects');
await p.getByRole('button',{name:'Disconnect',exact:true}).click();await p.getByRole('button',{name:'Connect bike'}).waitFor();ok(!await p.evaluate(()=>sim.device.gatt.connected),'disconnects');
p=await page('other',{colorScheme:'dark'});await p.getByRole('button',{name:'Show all devices'}).click();await p.getByText('none of the bike data').waitFor();ok(await p.evaluate(()=>sim.asked[0].acceptAllDevices),'unknown device is explained');await p.screenshot({path:S+'bike-other.png'});
await p.getByRole('button',{name:'Copy report'}).first().waitFor();ok(true,'report can be copied right there');
p=await page('ftms');await p.getByRole('button',{name:'Connect bike'}).click();await p.getByText('has not sent any values yet').waitFor({timeout:15000});ok(await fits(p),'silent bike is explained');await p.screenshot({path:S+'bike-silent.png'});await p.evaluate(b=>sim.data(b),RIDE);ok(await p.locator('main .note').isHidden(),'and the hint goes away with data');
{const c=await b.newContext({serviceWorkers:'block'}),q=await c.newPage();await q.addInitScript(()=>Object.defineProperty(navigator,'bluetooth',{get:()=>window.late}));await q.goto(U);await q.getByText('Choose a session').waitFor();await q.evaluate(()=>{location.hash='#bike'});await q.getByText('cannot connect in this browser').waitFor();await q.evaluate(()=>{window.late={}});await q.getByRole('button',{name:'Connect bike'}).waitFor();ok(true,'Bluetooth that arrives late is noticed, link opens the tab')}
p=await page('none',{userAgent:'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Mobile Bluefy/3.9'});await p.getByText('Bluefy has not given').waitFor();ok(await p.getByText('Install the free browser').count()===0&&await fits(p),'inside Bluefy it does not ask to install Bluefy');await p.getByText('Technical details').click();ok(/no Bluetooth access[^]*Blocked: nothing/.test(await p.locator('pre').textContent()),'details');await p.screenshot({path:S+'bike-bluefy.png'});
// ids and messages exactly as an ICR50 sent them through Bluefy
p=await page('bluefy');await p.getByRole('button',{name:'Connect bike'}).click();await p.getByText('Start pedalling to see').waitFor();await p.evaluate(()=>{for(const m of ['fd 08 68 00 62 00 43 00 00 01 00 08 00 08 00 11 00','00 01 55 05 00 00 19 00 00 00'])sim.data(m.split(' ').map(x=>parseInt(x,16)))});
ok((await live(p)).join()==='8,52,13.65','ICR50 values: '+await live(p));ok(/Model: ICR50[^]*1826[^]*2ad2[^]*Messages 2ad2: 2/.test(await p.locator('pre').textContent()),'short ids are understood');
// record a ride, with a pause, a reload and a lost connection
await p.clock.install();let sec=0,dist=67;
const ride=async(p,n)=>{for(let i=0;i<n;i++){sec++;dist+=5;await p.evaluate(([s,d])=>{const w=x=>[x&255,x>>8],pw=60+Math.round(40*Math.sin(s/20));sim.data([0xfd,8,...w(120+s%20),...w(100),...w(d),0,1,0,...w(pw),8,0,...w(s)]);sim.data([0,1,...w(1900),0,0,25,0,0])},[sec,dist]);await p.clock.runFor(1000)}};
const connect=async(p,name='Connect bike')=>{await p.getByRole('button',{name}).click();for(let i=0;i<20;i++){await p.clock.runFor(50);await p.waitForTimeout(5)}await p.locator('.live').waitFor()};
await ride(p,2);await p.getByRole('button',{name:'Start ride'}).click();await ride(p,60);const time=()=>p.locator('.ridetime').textContent();ok(/^(0:59|1:00|1:01)$/.test(await time()),'records '+await time());ok(await fits(p),'ride fits');await p.screenshot({path:S+'ride-live.png'});
await p.getByRole('button',{name:'Pause',exact:true}).click();const held=await time();await ride(p,10);ok(await time()===held,'pause holds');await p.getByRole('button',{name:'Continue'}).click();await ride(p,30);
await p.evaluate(()=>sim.device.gatt.disconnect());ok(await p.locator('.ride').getByText('waiting for the connection').count()===1,'ride goes on after a lost connection');await connect(p,'Connect again');await ride(p,20);
await p.reload();await p.locator('.ride').getByText('paused').waitFor();ok(/^1:[45]\d$/.test(await time()),'back after a reload, paused at '+await time());await connect(p);await p.getByRole('button',{name:'Continue'}).click();await ride(p,20);
await p.getByRole('button',{name:'Finish',exact:true}).click();await p.getByRole('button',{name:'Finish and save'}).click();await p.getByText('How do you feel?').waitFor();await p.getByRole('button',{name:'Good',exact:true}).click();await p.locator('dialog').getByRole('button',{name:'Save'}).click();
await p.getByText('Past sessions').waitFor();const list=await p.locator('.list').textContent();ok(/Bike ride.*2 min.*Good.*0\.\d km.*W/.test(list),'history: '+list);await p.screenshot({path:S+'ride-past.png'});
await p.locator('.sess').click();ok(await p.locator('dialog svg.chart').count()===2,'two curves');ok(await fits(p),'entry fits');await p.screenshot({path:S+'ride-entry.png'});ok(await p.evaluate(()=>localStorage.getItem('yoga.ride'))===null,'nothing left over');
await b.close();if(bad)process.exitCode=1;
