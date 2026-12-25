// Version numbers and file lists agree. Run: node tests/release.mjs
import assert from 'assert/strict';import fs from 'fs';
const r=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8'),v=/VERSION='([^']+)'/.exec(r('version.js'))[1];
assert.equal(/VERSION='([^']+)'/.exec(r('sw.js'))[1],v);assert.equal(/boot\.js\?v=([^"]+)"/.exec(r('index.html'))[1],v);
const list=f=>new Set(/FILES=\[([^\]]+)\]/.exec(r(f))[1].match(/[^',]+/g)),sw=list('sw.js'),boot=list('boot.js');
for(const f of fs.readdirSync(new URL('..',import.meta.url)).filter(f=>f.endsWith('.js')&&f!=='sw.js')){assert(sw.has(f),f+' missing in sw.js');if(f!=='boot.js')assert(boot.has(f),f+' missing in boot.js')}
console.log('ok   release '+v);
