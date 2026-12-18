/* MIT: simulated transactional browser-storage tests, no network or private data. */
'use strict';
const assert=require('node:assert/strict'),{open,MARKER}=require('./storage-core.js');
const key='meine-listen-v1',fresh=()=>({lists:[],tasks:[],backgrounds:{},theme:'auto',sort:'new'}),valid=s=>Array.isArray(s?.lists)&&Array.isArray(s?.tasks);
function mockEnv(limit=5*1024*1024){
 const values=new Map();let record,fail=false,tail=Promise.resolve();
 const quota=()=>Object.assign(Error('The quota has been exceeded.'),{name:'QuotaExceededError'});
 const localStorage={getItem:k=>values.get(k)??null,setItem(k,v){const n=[...values].filter(([x])=>x!==k).reduce((a,[x,y])=>a+x.length+y.length,0)+k.length+String(v).length;if(n>limit)throw quota();values.set(k,String(v));},removeItem:k=>values.delete(k)};
 // The mock serializes transactions and commits writes only when they complete.
 const db={objectStoreNames:{contains:()=>true},createObjectStore(){},close(){},transaction(){
  const tx={error:null,aborted:false,put:undefined,abort(){this.aborted=true;},objectStore(){return {get(){const req={};tail=tail.then(()=>new Promise(resolve=>setImmediate(()=>{req.result=record===undefined?undefined:structuredClone(record);req.onsuccess?.();if(tx.aborted){tx.onabort?.();}else{if(tx.put!==undefined)record=structuredClone(tx.put);tx.oncomplete?.();}resolve();})));return req;},put(v){if(fail)throw quota();tx.put=structuredClone(v);}};}};return tx;
 }};
 const indexedDB={open(){const req={result:db};setImmediate(()=>req.onsuccess?.());return req;}};
 return {localStorage,indexedDB,set fail(v){fail=v;},get record(){return structuredClone(record);},set record(v){record=v;}};
}
function options(env){return {env,key,fresh,valid};}
(async()=>{
 // A nearly full LocalStorage entry containing photos and pending sync metadata.
 const env=mockEnv(),legacy=fresh();legacy.lists=Array.from({length:7},(_,i)=>({id:'l'+i,name:'Liste '+i}));
 const photo='data:image/jpeg;base64,'+'A'.repeat(320000);
 legacy.backgrounds=Object.fromEntries(legacy.lists.map(l=>[l.id,photo]));
 legacy._sync={provider:'dropbox',account:'demo:account',pending:['task:task-1:title'],map:Object.fromEntries(legacy.lists.map(l=>['photo:'+l.id+':value',['photo',l.id,'value',photo,1,'seed']])),seen:{'file-a':true},order:{ids:legacy.lists.map(l=>l.id)}};
 legacy.tasks=[{id:'task-1',title:'Vorhanden'}];env.localStorage.setItem(key,JSON.stringify(legacy));env.localStorage.setItem('ml-db-refresh-v1','TEST-GRANT');
 const oldRaw=env.localStorage.getItem(key);const a=await open(options(env));assert.equal(a.mode,'indexedDB');assert.deepEqual(a.value,legacy);assert.equal(env.localStorage.getItem(key),MARKER);assert.equal(env.localStorage.getItem('ml-db-refresh-v1'),'TEST-GRANT');
 // Increase beyond the original LocalStorage limit, including journal duplicates.
 const large=structuredClone(legacy);for(let i=7;i<12;i++){const id='l'+i;large.lists.push({id,name:'Liste '+i});large.backgrounds[id]=photo;large._sync.map['photo:'+id+':value']=['photo',id,'value',photo,2,'seed'];}
 assert.throws(()=>env.localStorage.setItem('quota-test',JSON.stringify(large)),{name:'QuotaExceededError'});
 await a.write(large);assert.deepEqual(env.record.value,large);
 const b=await open(options(env));assert.deepEqual(b.value,large);
 // Rapid writes are cloned at submission; last successful write persists.
 const next=structuredClone(large);next.tasks.push({id:'task-2',title:'Neu'});
 const j1=b.write(next);next.tasks[1].title='Geändert';const j2=b.write(next);await Promise.all([j1,j2]);assert.equal(env.record.value.tasks[1].title,'Geändert');
 // A stale tab cannot replace the newest record.
 await assert.rejects(a.write(legacy),{name:'StorageConflictError'});assert.equal(env.record.value.tasks[1].title,'Geändert');
 // A failing write does not destroy the last committed version. Retry works.
 env.fail=true;next.tasks.push({id:'task-3',title:'Nicht gespeichert'});await assert.rejects(b.write(next),{name:'QuotaExceededError'});assert.equal(env.record.value.tasks.length,2);
 env.fail=false;await b.write(next);assert.equal(env.record.value.tasks.length,3);
 // Migration write error preserves the entire legacy entry and uses fallback.
 const e=mockEnv();e.localStorage.setItem(key,oldRaw);e.fail=true;const fallback=await open(options(e));assert.equal(fallback.mode,'localStorage');assert.equal(e.localStorage.getItem(key),oldRaw);assert.deepEqual(fallback.value,legacy);
 e.fail=false;const migrated=await open(options(e));assert.equal(migrated.mode,'indexedDB');assert.deepEqual(migrated.value,legacy);
 // Missing DB behind a marker fails closed, not with a writable empty dataset.
 const f=mockEnv();f.localStorage.setItem(key,MARKER);await assert.rejects(open(options(f)),/Datenbank fehlt/);assert.equal(f.record,undefined);
 // Interrupted migration (equal copies) is recoverable; different copies stay untouched.
 const g=mockEnv();g.record={revision:1,value:legacy};g.localStorage.setItem(key,oldRaw);assert.deepEqual((await open(options(g))).value,legacy);assert.equal(g.localStorage.getItem(key),MARKER);
 const h=mockEnv();h.record={revision:1,value:legacy};h.localStorage.setItem(key,JSON.stringify(fresh()));await assert.rejects(open(options(h)),/Zwei unterschiedliche/);assert.deepEqual(h.record.value,legacy);assert.equal(h.localStorage.getItem(key),JSON.stringify(fresh()));
 // An existing damaged record, or invalid legacy JSON, cannot be overwritten.
 const i=mockEnv();i.record={revision:1,value:{broken:true}};i.localStorage.setItem(key,MARKER);await assert.rejects(open(options(i)),/ungültig/);assert.deepEqual(i.record.value,{broken:true});
 console.log('Storage tests: migration, over-quota data, journal, restart, transaction failure/retry, stale windows, recovery: OK');
})().catch(e=>{console.error(e);process.exitCode=1;});
