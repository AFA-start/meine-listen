const CACHE='meine-listen-0.5.0';const FILES=['./','./index.html','./storage-core.js?v=0.4.10','./sync-core.js','./import-core.js','./dropbox.js?v=0.4.10','./backup.js','./reminders.js?v=0.5.0','./manifest.webmanifest','./icon-192.png','./icon-512.png'];self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('meine-listen-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;e.respondWith(fetch(e.request).catch(()=>caches.match(e.request).then(r=>r||(e.request.mode==='navigate'?caches.match('./index.html'):Response.error()))))});

// Read only the local task title, without ever contacting Dropbox from the worker.
function localTaskTitle(id){return new Promise(resolve=>{
 let db,done=false,timer=setTimeout(()=>finish(''),1500);
 function finish(value){if(done)return;done=true;clearTimeout(timer);db?.close();resolve(value);}
 try{
  const req=indexedDB.open('meine-listen-v1-db',1);
  req.onupgradeneeded=()=>{req.transaction.abort();finish('');};
  req.onerror=()=>finish('');
  req.onsuccess=()=>{
   db=req.result;if(done){db.close();return;}
   if(!db.objectStoreNames.contains('records'))return finish('');
   const tx=db.transaction('records','readonly'),get=tx.objectStore('records').get('current');
   get.onsuccess=()=>{const t=get.result?.value?.tasks?.find(t=>t.id===id&&!t.done);finish(typeof t?.title==='string'?t.title.slice(0,160):'');};
   get.onerror=()=>finish('');tx.onabort=()=>finish('');
  };
 }catch{finish('');}
});}
self.addEventListener('push',event=>event.waitUntil((async()=>{
 let payload={};try{payload=event.data?.json()||{};}catch{}
 const id=typeof payload.id==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(payload.id)?payload.id:null;
 const test=payload.kind==='test',title=!test&&id?await localTaskTitle(id):'';
 await self.registration.showNotification('Meine Listen',{body:test?'Die Testbenachrichtigung ist angekommen.':title||'Eine Aufgabe ist fällig.',icon:new URL('./icon-192.png',self.registration.scope).href,tag:test?'ml-test':'ml-reminder-'+(id||'generic'),data:{id:test?null:id}});
})()));
self.addEventListener('notificationclick',event=>{event.notification.close();event.waitUntil((async()=>{
 const id=event.notification.data?.id,valid=typeof id==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(id);
 const scope=self.registration.scope,all=await self.clients.matchAll({type:'window',includeUncontrolled:true}),client=all.find(c=>c.url.startsWith(scope));
 if(client){try{await client.focus();if(valid)client.postMessage({type:'ml-open-reminder',id});return;}catch{}}
 await self.clients.openWindow(new URL('./index.html'+(valid?'#reminder='+id:''),scope).href);
})());});

self.addEventListener('message',e=>{if(e.data?.type==='ml-push-ready')e.ports?.[0]?.postMessage({type:'ml-push-ready'});});
