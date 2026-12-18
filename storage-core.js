/* MIT: transactional task/journal storage, lossless migration from LocalStorage. */
(function(root){
'use strict';
const MARKER='{"storage":"meine-listen-indexeddb-v1"}';
const clone=o=>JSON.parse(JSON.stringify(o));
const conflict=()=>Object.assign(new Error('Ein anderes App-Fenster hat den Datenbestand geändert. Bitte dieses Fenster nicht schließen, bevor ungesicherte Änderungen exportiert wurden.'),{name:'StorageConflictError'});
function openDb(idb,name){
 return new Promise((resolve,reject)=>{
  const req=idb.open(name,1);
  req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('records'))req.result.createObjectStore('records');};
  req.onerror=()=>reject(req.error||Error('IndexedDB konnte nicht geöffnet werden.'));
  req.onblocked=()=>reject(Error('Bitte andere Fenster von Meine Listen schließen und erneut starten.'));
  req.onsuccess=()=>resolve(req.result);
 });
}
function readDb(db){
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('records','readonly'),req=tx.objectStore('records').get('current');
  tx.oncomplete=()=>resolve(req.result);
  tx.onabort=()=>reject(tx.error||Error('Datenbank konnte nicht gelesen werden.'));
 });
}
// Check-and-set in a single transaction: a stale tab cannot overwrite a newer revision.
function writeDb(db,expected,value){
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('records','readwrite'),os=tx.objectStore('records'),req=os.get('current');
  let error;
  req.onsuccess=()=>{
   if((req.result?.revision??0)!==expected){error=conflict();tx.abort();return;}
   try{os.put({revision:expected+1,value},'current');}catch(e){error=e;tx.abort();}
  };
  tx.oncomplete=()=>resolve(expected+1);
  tx.onabort=()=>reject(error||tx.error||Error('Lokaler Datenbank-Schreibvorgang fehlgeschlagen.'));
 });
}
async function open({key='meine-listen-v1',fresh,valid,env=root}){
 const ls=env.localStorage,raw=ls.getItem(key),marked=raw===MARKER;
 let legacy=null;
 if(raw&&!marked){legacy=JSON.parse(raw);if(!valid(legacy))throw Error('Vorhandene lokale Daten konnten nicht validiert werden. Sie wurden nicht verändert.');}
 let db,record;
 function fallback(reason){
  let expected=raw;
  return {mode:'localStorage',notice:reason,value:legacy||fresh(),write(value){
   if(ls.getItem(key)!==expected)throw conflict();
   const next=JSON.stringify(value);ls.setItem(key,next);expected=next;
  }};
 }
 try{
  if(!env.indexedDB)throw Error('IndexedDB nicht verfügbar.');
  db=await openDb(env.indexedDB,key+'-db');
  record=await readDb(db);
 }catch(e){
  db?.close();
  if(marked)throw Error('Der vorhandene Datenbankbestand konnte nicht geöffnet werden. Keine Daten löschen. '+(e.message||''));
  // Old browsers / file: may lack IndexedDB. Never reset a valid legacy dataset.
  return fallback('IndexedDB nicht verfügbar.');
 }
 if(record){
  if(!valid(record.value)||!Number.isSafeInteger(record.revision)||record.revision<1){db.close();throw Error('Der vorhandene Datenbankbestand ist ungültig. Er wurde nicht verändert.');}
  if(legacy&&JSON.stringify(legacy)!==JSON.stringify(record.value)){db.close();throw Error('Zwei unterschiedliche lokale Datenstände gefunden. Beide wurden erhalten. Bitte andere App-Fenster schließen und Unterstützung anfordern.');}
 }else{
  if(marked){db.close();throw Error('Die lokale Datenbank fehlt. Bitte nicht weiterarbeiten oder Browserdaten löschen.');}
  const value=legacy||fresh();
  try{const revision=await writeDb(db,0,value);record={revision,value};}
  catch(e){db.close();if(e.name==='StorageConflictError')throw e;return fallback('Datenbank-Migration fehlgeschlagen. Die bisherigen Daten wurden erhalten.');}
 }
 // Only replace the large legacy value AFTER the database transaction has committed.
 // Do not touch the OAuth credentials or backups.
 if(ls.getItem(key)!==raw){db.close();throw conflict();}
 if(!marked){try{ls.setItem(key,MARKER);}catch(e){db.close();throw Error('Die Daten wurden in der Datenbank gesichert, aber die Migration konnte nicht abgeschlossen werden. Bitte erneut versuchen; keine Daten löschen.');}}
 let revision=record.revision,tail=Promise.resolve();
 db.onversionchange=()=>db.close();
 return {mode:'indexedDB',value:record.value,write(value){
  const snapshot=clone(value);
  const job=tail.catch(()=>{}).then(async()=>{
   if(ls.getItem(key)!==MARKER)throw conflict();
   revision=await writeDb(db,revision,snapshot);
  });
  tail=job;return job;
 }};
}
const api={open,MARKER};if(typeof module!=='undefined')module.exports=api;else root.ListStorage=api;
})(globalThis);
