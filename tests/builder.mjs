/* The prep space, driven by real touch events at phone and tablet size. Usage: like app.mjs. */
import {createRequire} from 'module';import fs from 'fs';const {chromium}=createRequire('/opt/node22/lib/node_modules/')('playwright');
const U='http://localhost:8123/',S='/tmp/shots/';fs.mkdirSync(S,{recursive:true});let bad=0;
const b=await chromium.launch({executablePath:process.env.CHROMIUM});
await Promise.all([['phone',390,844],['small',320,568],['tablet',820,1180],['wide',1180,820]].map(async([name,width,height])=>{
 const ok=(c,m,x='')=>{console.log(c?'ok  ':'FAIL',name,m,c?'':x);if(!c)bad++};
 const c=await b.newContext({viewport:{width,height},hasTouch:true,isMobile:true,serviceWorkers:'block',colorScheme:name==='small'?'dark':'light'}),p=await c.newPage();p.on('pageerror',e=>ok(false,'page error',e.stack));p.on('console',m=>m.type()==='error'&&ok(false,'console',m.text()));
 try{
 p.setDefaultTimeout(5000);await p.goto(U);await p.getByText('Choose a session').waitFor();const state=()=>p.evaluate(async()=>(await import('/ui.js')).state.draft.blocks.map(b=>b.items.map(i=>i.position)));
 // A session with one awkward step, opened like an existing one
 await p.evaluate(async()=>{const {edit}=await import('/build.js'),{lib,bundle}=await import('/catalog.js');await lib;const I=a=>a.map(position=>({position,seconds:40}));
  await edit(await bundle({id:'t',name:'Test',note:'',minutes:45,energy:'medium',own:true,positions:{},blocks:[{type:'warmup',items:I(['easy-seat','cat-cow'])},{type:'practice',items:I(['warrior-1','triangle','bridge'])},{type:'close',items:I(['savasana'])}]}))});
 await p.locator('.tile').first().waitFor();
 const cdp=await c.newCDPSession(p),T=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x==null?[]:[{x,y}]});
 const drag=async(a,z,{hold=0,shot}={})=>{await T('touchStart',...a);if(hold)await p.waitForTimeout(hold);for(let i=1;i<=10;i++){await T('touchMove',a[0]+(z[0]-a[0])*i/10,a[1]+(z[1]-a[1])*i/10);await p.waitForTimeout(16)}await p.waitForTimeout(60);if(shot)await p.screenshot({path:S+shot});await T('touchEnd');await p.waitForTimeout(100)};
 const at=async(s,fy=.5)=>{const r=await p.locator(s).first().boundingBox();return[r.x+r.width/2,r.y+r.height*fy]},card=(b,i)=>`[data-b="${b}"][data-i="${i}"]`;
 const top=s=>p.locator(s).first().evaluate(e=>scrollTo(0,e.getBoundingClientRect().top+scrollY-100)),open=()=>p.locator('.warn:not(.kept)').count();
 const small=name==='small';await p.screenshot({path:S+name+'-1.png'});
 ok(await open()===1&&/standing to lying/.test(await p.locator('.warn').textContent()),'warns about standing to lying',await p.locator('.warn').allTextContents());
 await top(card(1,0));await drag(await at(card(1,0)+' .grip'),await at(card(1,1),.95));let s=await state();ok(s[1].join()==='triangle,warrior-1,bridge','grip reorders',JSON.stringify(s));
 await top(card(0,0));await drag(await at(card(0,1)+' .face'),await at(card(0,0),.1),{hold:350});s=await state();ok(s[0].join()==='cat-cow,easy-seat','press and drag a card',JSON.stringify(s));
 await top(card(0,0));const tile=await p.locator('.tile').nth(1).getAttribute('data-p');await drag(await at('.tile >> nth=1'),await at(card(0,1),.1),{shot:name+'-2.png'});s=await state();ok(s[0][1]===tile&&s[0].length===3,'drag from the tray',tile+JSON.stringify(s));
 await p.locator('.strip .chip',{hasText:'Exercise'}).tap();const n=JSON.stringify(await state()),t=await at('.tile >> nth=2'),side=width>=700;
 await drag(t,side?[t[0],t[1]-200]:[t[0]-150,t[1]]);ok(JSON.stringify(await state())===n&&await p.evaluate(()=>{const t=document.querySelector('.tiles');return t.scrollLeft+t.scrollTop>0}),'swiping the tray scrolls it');
 await top(card(0,0));const f=await at(card(0,2)+' .face'),y0=await p.evaluate(()=>scrollY);await drag(f,[f[0],f[1]-120]);ok(JSON.stringify(await state())===n&&await p.evaluate(()=>scrollY)>y0,'swiping a card scrolls the page');
 await top(card(0,0));await drag(await at(card(0,0)+' .grip'),await at('.tray'),{shot:name+'-3.png'});ok((await state())[0].length===2,'drop on the tray removes');
 await p.getByRole('button',{name:'Undo'}).tap();ok(JSON.stringify(await state())===n,'undo');
 await p.locator('.tile').first().tap();ok((await state()).flat().length===JSON.parse(n).flat().length+1,'tap adds one');await p.getByRole('button',{name:'Undo'}).tap();
 const w0=await open();await p.getByRole('button',{name:'Keep it'}).first().tap();ok(await open()===w0-1&&await p.locator('.warn.kept').count()===1,'keep a hint');await p.locator('.warn.kept button').tap();ok(await open()===w0,'show it again');
 const mid=p.locator('.warn button',{hasText:'between'}).first();ok(await mid.count(),'offers a position in between');await mid.tap();ok(await open()===w0-1,'and that settles it',await open());
 await p.locator(card(0,1)+' .grip').focus();await p.keyboard.press('ArrowUp');ok(await p.evaluate(()=>document.activeElement.closest('.card')?.dataset.i==='0'),'arrow keys');
 await p.locator(card(0,0)+' .face').tap();await p.waitForTimeout(100);await p.screenshot({path:S+name+'-4.png'});const h0=await p.locator('#dlg output').textContent();await p.locator('#dlg').getByRole('button',{name:'More'}).tap();ok(h0!==await p.locator('#dlg output').textContent(),'hold time');await p.getByRole('button',{name:'Close'}).tap();
 ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no sideways scroll');
 const before=JSON.stringify(await state());await p.getByRole('button',{name:'suggested warm-up'}).tap();ok((await state())[0].length>2&&JSON.stringify(await state())!==before,'suggests a warm-up');await p.getByRole('button',{name:'Undo'}).tap();ok(JSON.stringify(await state())===before,'undo brings the old one back');
 await p.evaluate(async()=>(await import('/ui.js')).setName('savasana','Big rest'));ok(await p.locator('.card',{hasText:'Big rest'}).count()===1,'follows a renamed position');
 await p.evaluate(()=>{for(let i=0;i<8;i++)document.querySelector('.tile').click()});await top(card(0,0));const g=await at(card(0,0)+' .grip'),low=side?height-85:(await p.locator('.tray').boundingBox()).y-15,y1=await p.evaluate(()=>scrollY);
 const k=JSON.stringify(await state());await T('touchStart',...g);await T('touchMove',g[0],g[1]+20);await T('touchMove',g[0],low);await p.waitForTimeout(1000);ok(await p.evaluate(()=>scrollY)>y1+50,'scrolls at the edge');await T('touchCancel');await p.waitForTimeout(80);ok(JSON.stringify(await state())===k&&await p.locator('.ghost').count()===0,'a cancelled drag changes nothing');
 const want=JSON.stringify(await state());await p.getByRole('button',{name:'Save session'}).tap();await p.getByRole('button',{name:'Start'}).waitFor();ok(JSON.stringify(await p.evaluate(async()=>(await (await import('/store.js')).get('sessions','t')).blocks.map(b=>b.items.map(i=>i.position))))===want,'saves what is shown');
 }catch(e){ok(false,'stopped',e.message.slice(0,400))}await c.close()}));
await b.close();console.log(bad?bad+' problems':'all good');process.exitCode=bad?1:0;
