// Starting the app when files are old, broken or missing. Needs the local server. Run: node tests/boot.mjs
import {createRequire} from 'module';const {chromium}=createRequire('/opt/node22/lib/node_modules/')('playwright');
import http from 'http';import fs from 'fs';import path from 'path';let bad=0;const ok=(c,m)=>{if(!c)bad++;console.log(c?'ok  ':'FAIL',m)};
const root=new URL('..',import.meta.url).pathname;let old=true,broken=false;
// like GitHub Pages: every file may be kept for 10 minutes
const srv=http.createServer((q,s)=>{const f=q.url.split('?')[0].slice(1)||'index.html',p=path.join(root,f);if(!fs.existsSync(p)){s.writeHead(404);return s.end()}
  let b=fs.readFileSync(p);if(old&&f==='index.html')b=String(b).replace(/<script src="boot[^>]*>/,'<script type="module" src="app.js">').replace(/ <button data-tab="bike">.*\n/,'');
  if(old&&f==='app.js')b=String(b).replace(',bike:bikeTab','').replace("location.hash==='#bike'?'bike':",'');if(broken&&f==='bikedata.js')b='syntax error here';
  s.writeHead(200,{'Cache-Control':f==='index.html'?'no-cache':'max-age=600','Content-Type':{'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml'}[path.extname(f)]||'application/octet-stream'});s.end(b)}).listen(8124);
const b=await chromium.launch(),c=await b.newContext({serviceWorkers:'block'}),p=await c.newPage(),U='http://localhost:8124/#bike';
await p.goto(U);await p.getByText('Choose a session').waitFor();old=false;await p.goto('about:blank');await p.goto(U);
await p.getByRole('heading',{name:'Bike'}).waitFor({timeout:8000}).then(()=>ok(true,'old files in the cache do not mix with a new version'),()=>ok(false,'old files in the cache do not mix with a new version'));
broken=true;const d=await b.newContext({serviceWorkers:'block'}),q=await d.newPage();await q.goto(U);await q.getByText('Something went wrong').waitFor();ok(/SyntaxError/.test(await q.locator('pre').textContent()),'a broken app says why');
broken=false;await q.getByRole('button',{name:'Load the app again'}).click();await q.getByRole('heading',{name:'Bike'}).waitFor();ok(true,'and recovers');
await b.close();srv.close();if(bad)process.exitCode=1;
