/* MIT: optional external JSON backups; no cloud credentials or sync journal. */
(function(root){
'use strict';
function snapshot(s){return {lists:s.lists,tasks:s.tasks,backgrounds:s.backgrounds||{},theme:s.theme,sort:s.sort};}
function createBackup(options){
 const {getState,onStatus}=options;
 const env=options.env||root;
 let handle=null,last=null,error='',enabled=false,ready=false,writing=false,queued=false,sequence=0;
 let timer=null,dbPromise=null,previous='',initializing=false;
 const supported=typeof env.showDirectoryPicker==='function'&&!!env.indexedDB;
 function info(){return {supported,enabled,ready,writing,last,error,folder:handle?.name||'',current:!!last&&previous===JSON.stringify(snapshot(getState()))};}
 function notify(){onStatus(info());}
 function db(){if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{const r=env.indexedDB.open('meine-listen-backup-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('settings');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});return dbPromise;}
 async function store(value){const d=await db();return new Promise((resolve,reject)=>{const t=d.transaction('settings','readwrite');if(value===null)t.objectStore('settings').delete('config');else t.objectStore('settings').put(value,'config');t.oncomplete=resolve;t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error);});}
 async function load(){const d=await db();return new Promise((resolve,reject)=>{const r=d.transaction('settings','readonly').objectStore('settings').get('config');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
 async function init(){if(initializing)return;initializing=true;try{if(supported){const c=await load();if(c?.handle){handle=c.handle;enabled=true;last=c.last||null;previous=typeof c.signature==='string'?c.signature:'';ready=await handle.queryPermission({mode:'readwrite'})==='granted';if(ready)schedule();else error='Ordnerzugriff erneut erlauben.';}}}catch(e){error='Sicherungseinstellungen konnten nicht geladen werden.';}notify();}
 async function choose(){if(!supported)throw Error('Dieser Browser unterstützt keine automatische Ordnersicherung.');const chosen=await env.showDirectoryPicker({mode:'readwrite',id:'meine-listen-backup'});if(await chosen.queryPermission({mode:'readwrite'})!=='granted')throw Error('Schreibzugriff fehlt.');if(writing)throw Error('Eine Sicherung läuft bereits.');await store({handle:chosen,last:null,signature:''});handle=chosen;enabled=true;ready=true;last=null;previous='';error='';sequence++;notify();await flush(true);}
 async function authorize(){if(!handle)return choose();if(await handle.requestPermission({mode:'readwrite'})!=='granted')throw Error('Schreibzugriff nicht erteilt.');ready=true;error='';notify();await flush(true);}
 async function disable(){if(writing)throw Error('Eine Sicherung läuft bereits.');await store(null);sequence++;enabled=false;ready=false;handle=null;last=null;previous='';error='';if(timer)env.clearTimeout(timer);notify();}
 function schedule(){if(!enabled||!ready)return;queued=true;if(timer)env.clearTimeout(timer);timer=env.setTimeout(()=>{timer=null;void flush();},700);}
 async function flush(force=false){
  if(!enabled||!ready||!handle)return false;
  if(writing){queued=true;return false;}
  const data=JSON.stringify(snapshot(getState()),null,2),signature=JSON.stringify(snapshot(getState()));
  if(!force&&signature===previous){queued=false;return true;}
  const target=handle,revision=sequence;writing=true;queued=false;notify();
  try{
   if(await target.queryPermission({mode:'readwrite'})!=='granted'){ready=false;throw Error('Ordnerzugriff erneut erlauben.');}
   // Never overwrite an existing backup: unique files retain previous snapshots.
   const name='meine-listen-'+new Date().toISOString().replace(/[:.]/g,'-')+'-'+env.crypto.randomUUID()+'.json';
   const file=await target.getFileHandle(name,{create:true});
   const writer=await file.createWritable();
   try{await writer.write(data);await writer.close();}catch(e){try{await writer.abort();}catch{}throw e;}
   if(revision===sequence){last=Date.now();previous=signature;error='';try{await store({handle:target,last,signature:signature});}catch{error='Datei gesichert, Sicherungseinstellungen konnten nicht gespeichert werden.';}}
   return true;
  }catch(e){error=e.message||'Sicherung fehlgeschlagen.';return false;}
  finally{writing=false;notify();if(queued&&enabled&&ready)schedule();}
 }
 return {info,init,choose,authorize,disable,schedule,flush};
}
const api={snapshot,createBackup};if(typeof module!=='undefined')module.exports=api;else root.ListBackup=api;
})(globalThis);
