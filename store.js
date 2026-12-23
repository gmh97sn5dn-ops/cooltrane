/* What this device keeps: sessions (with everything needed to run them) and the history. */
const NAME='yoga-app';let db=null;const mem={sessions:new Map(),history:new Map()};
const ready=new Promise(ok=>{try{const r=indexedDB.open(NAME,1);r.onupgradeneeded=()=>{r.result.createObjectStore('sessions',{keyPath:'id'});r.result.createObjectStore('history',{keyPath:'id'})};
  r.onsuccess=()=>{db=r.result;db.onversionchange=()=>db.close();ok()};r.onerror=r.onblocked=()=>ok()}catch{ok()}});
export const persistent=async()=>{await ready;return!!db};
async function tx(store,mode,fn){await ready;return new Promise((ok,no)=>{const t=db.transaction(store,mode),r=fn(t.objectStore(store));t.oncomplete=()=>ok(r?.result);t.onerror=t.onabort=()=>no(t.error||Error('Storage is full'))})}
export const all=async s=>{await ready;return db?tx(s,'readonly',o=>o.getAll()):[...mem[s].values()]};
export const get=async(s,id)=>{await ready;return db?tx(s,'readonly',o=>o.get(id)):mem[s].get(id)};
export const put=async(s,v)=>{await ready;return db?tx(s,'readwrite',o=>o.put(v)):mem[s].set(v.id,v)};
export const del=async(s,id)=>{await ready;return db?tx(s,'readwrite',o=>o.delete(id)):mem[s].delete(id)};
const box={};
export const pref={get(k,d){try{const v=localStorage.getItem('yoga.'+k);return v==null?d:JSON.parse(v)}catch{return k in box?box[k]:d}},
  set(k,v){box[k]=v;try{v==null?localStorage.removeItem('yoga.'+k):localStorage.setItem('yoga.'+k,JSON.stringify(v))}catch{}}};
