/* MIT: optional, invitation-only reminder service. Never sends task titles or Dropbox credentials. */
(function(root){
'use strict';
const API='https://meine-listen-push.arne-arnold.workers.dev',KEY='ml-push-v1';
const official=location.origin==='https://afa-start.github.io'&&['/meine-listen/','/meine-listen/index.html'].includes(location.pathname);
const tokenRE=/^[A-Za-z0-9_-]{43}$/,safeId=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(id)&&!Object.hasOwn(Object.prototype,id)&&id!=='prototype';
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/g,'');
const un64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),c=>c.charCodeAt(0));
const code=()=>b64(crypto.getRandomValues(new Uint8Array(32)));
const te=new TextEncoder(),td=new TextDecoder(), shortRE=/^[A-Za-z0-9_-]{16}$/;
async function pairHash(c){return b64(await crypto.subtle.digest('SHA-256',te.encode('ml-pair-id-v1:'+c)));}
async function pairKey(c){return crypto.subtle.importKey('raw',await crypto.subtle.digest('SHA-256',te.encode('ml-pair-key-v1:'+c)),'AES-GCM',false,['encrypt','decrypt']);}
function create({getTasks,canSync,onChange}){
 let cfg=null,workerKey=null,reg=null,enrollment='invite',pairing=false,pushWorkerReady=false,isRegistered=false,deviceCount=0,serviceReady=false,status='',serial=Promise.resolve(),timer=null,refreshing=false;
 try{const c=JSON.parse(localStorage.getItem(KEY)||'null');if(c&&tokenRE.test(c.token)&&safeId(c.device)){cfg={token:c.token,device:c.device,cache:cleanDates(c.cache),known:cleanKnown(c.known),pending:cleanDates(c.pending)};}}catch{}
 function cleanDates(x){return Object.fromEntries(Object.entries(x||{}).filter(([id,v])=>safeId(id)&&Number.isSafeInteger(v)));}
 function cleanKnown(x){return Object.fromEntries(Object.entries(x||{}).filter(([id,v])=>safeId(id)&&v===true));}
 const supported=official&&'serviceWorker'in navigator&&'PushManager'in root&&'Notification'in root&&isSecureContext;
 const info=()=>({official,supported,connected:!!cfg,enrollment,pairing,registered:isRegistered,deviceCount,serviceReady,canSubscribe:!!(workerKey&&reg&&pushWorkerReady&&serviceReady&&supported),permission:root.Notification?.permission||'unsupported',status});
 function notify(text){if(text!==undefined)status=text;onChange?.(info());}
 function persist(){if(cfg)localStorage.setItem(KEY,JSON.stringify(cfg));else localStorage.removeItem(KEY);}
 function queue(fn){const job=serial.catch(()=>{}).then(fn);serial=job;return job;}
 async function request(path,data,token=cfg?.token){
  if(!official)throw Error('Erinnerungsdienst nur in der offiziellen Ausgabe verfügbar.');
  if(!navigator.onLine)throw Error('Keine Internetverbindung – Erinnerungsdienst nicht erreichbar.');
  const headers={Accept:'application/json'};if(token)headers.Authorization='Bearer '+token;if(data!==undefined)headers['Content-Type']='application/json';
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),15000);
  try{
   const r=await fetch(API+'/v1/'+path,{method:data===undefined?'GET':'POST',headers,body:data===undefined?undefined:JSON.stringify(data),credentials:'omit',cache:'no-store',signal:controller.signal});
   const j=await r.json().catch(()=>null);
   if(!r.ok||!j)throw Object.assign(Error(j?.error||'Erinnerungsdienst noch nicht verfügbar (HTTP '+r.status+').'),{status:r.status});
   return j;
  }finally{clearTimeout(timeout);}
 }
 function at(id){return cfg&&Object.hasOwn(cfg.cache,id)?cfg.cache[id]:null;}
 function makeCache(rows){const out={};for(const r of rows||[]){if(safeId(r.id)&&Number.isSafeInteger(r.at))out[r.id]=r.at;}return out;}
 // Only cancel schedules for known tasks, never for a task another device has not synced yet.
 function reconcile(tasks){
  if(!cfg||!canSync())return false;
  const byId=new Map(tasks.map(t=>[t.id,t]));let dirty=false;
  for(const [id,due] of Object.entries(cfg.cache)){
   const t=byId.get(id);
   if(t&&!cfg.known[id]){cfg.known[id]=true;dirty=true;}
   if((t?.done||(!t&&cfg.known[id]))&&cfg.pending[id]!==due){cfg.pending[id]=due;dirty=true;}
  }
  for(const id of Object.keys(cfg.known))if(!Object.hasOwn(cfg.cache,id)&&!Object.hasOwn(cfg.pending,id)){delete cfg.known[id];dirty=true;}
  return dirty;
 }
 function tasksChanged(tasks=getTasks()){
  try{if(reconcile(tasks))persist();}catch(e){notify('Erinnerungen: lokales Speichern fehlgeschlagen.');}
  if(cfg&&Object.keys(cfg.pending).length){clearTimeout(timer);timer=setTimeout(refresh,100);}
 }
 async function drain(c){
  for(const [id,due] of Object.entries(c.pending)){
   if(cfg!==c)return;
   await request('cancel',{id,at:due},c.token);
   if(c.pending[id]===due)delete c.pending[id];
   if(c.cache[id]===due)delete c.cache[id];
   persist();
  }
 }
 async function pull(){
  const c=cfg;if(!c)return;
  if(canSync()&&reconcile(getTasks()))persist();
  await drain(c);
  const remote=await request('state',undefined,c.token);if(cfg!==c)return;
  c.cache=makeCache(remote.reminders);isRegistered=remote.devices?.includes(c.device)||false;deviceCount=remote.devices?.length||0;
  if(canSync()&&reconcile(getTasks())){persist();await drain(c);}
  persist();notify(isRegistered?'Gerät für Push registriert.':'Gruppe verbunden – Push auf diesem Gerät noch nicht aktiviert.');
 }
 function refresh(){
  if(!official||!cfg||refreshing)return Promise.resolve();
  refreshing=true;
  return queue(pull).catch(e=>{notify('Erinnerungsdienst: '+e.message);}).finally(()=>{refreshing=false;});
 }
 async function verifyWorker(r){
  if(!r?.active)return false;
  return new Promise(resolve=>{const channel=new MessageChannel(),timer=setTimeout(()=>{channel.port1.close();resolve(false);},1000);channel.port1.onmessage=e=>{clearTimeout(timer);channel.port1.close();resolve(e.data?.type==='ml-push-ready');};try{r.active.postMessage({type:'ml-push-ready'},[channel.port2]);}catch{clearTimeout(timer);channel.port1.close();resolve(false);}});
 }
 async function prepare(){
  if(!official){notify('Erinnerungsdienst nur in der offiziellen Ausgabe verfügbar.');return;}
  try{
   const j=await request('config',undefined,null);
   workerKey=un64(j.publicKey);if(j.version!==1||workerKey.length!==65||workerKey[0]!==4)throw Error('Ungültiger öffentlicher Push-Schlüssel.');
   serviceReady=true;enrollment=j.enrollment==='turnstile'?'turnstile':'invite';pairing=j.pairing===true;
   if(supported){
    reg=await navigator.serviceWorker.getRegistration();pushWorkerReady=await verifyWorker(reg);
    if(!pushWorkerReady){navigator.serviceWorker.ready.then(async r=>{reg=r;pushWorkerReady=await verifyWorker(r);notify();}).catch(()=>{});}
   }
   if(cfg)await refresh();else notify('Erinnerungsdienst verfügbar.');if(supported&&!pushWorkerReady)notify('Für Push bitte die App aktualisieren oder neu starten.');
  }catch(e){serviceReady=false;notify('Erinnerungsdienst: '+e.message);}
 }
 async function connect(token,registration){
  if(cfg)throw Error('Zuerst die aktuelle Gruppe verlassen.');
  if(!tokenRE.test(token))throw Error('Ungültiger Kopplungscode (43 Zeichen).');
  // Server gets only a random capability. User explicitly creates or joins a group.
  const next={token,device:crypto.randomUUID(),cache:{},known:{},pending:{}};
  cfg=next;try{persist();}catch(e){cfg=null;throw Error('Kopplungscode konnte nicht lokal gespeichert werden.');}
  try{
   const remote=await request(registration?'create':'state',registration,token);
   next.cache=makeCache(remote.reminders);isRegistered=false;deviceCount=remote.devices?.length||0;persist();tasksChanged();notify('Gruppe verbunden. Jetzt Benachrichtigungen aktivieren.');
  }catch(e){cfg=null;persist();throw e;}
 }
 function createGroup(invite){return queue(()=>connect(code(),{invite:invite.trim()}));}
 function createPublicGroup(challenge){return queue(()=>connect(code(),{challenge}));}
 function makePairCode(){return queue(async()=>{
  if(!cfg||!pairing)throw Error('Kurzzeitkopplung noch nicht verfügbar.');
  const c=b64(crypto.getRandomValues(new Uint8Array(12))),iv=crypto.getRandomValues(new Uint8Array(12));
  const ciphertext=b64(await crypto.subtle.encrypt({name:'AES-GCM',iv},await pairKey(c),te.encode(cfg.token)));
  const result=await request('pair-create',{hash:await pairHash(c),iv:b64(iv),ciphertext});
  return {code:c,expires:result.expires};
 });}
 function joinCode(input){const c=input.trim();if(tokenRE.test(c))return joinGroup(c);return queue(async()=>{
  if(cfg)throw Error('Zuerst die aktuelle Gruppe verlassen.');
  if(!shortRE.test(c)||!pairing)throw Error('Ungültiger Kopplungscode.');
  const result=await request('pair-redeem',{hash:await pairHash(c)},null);
  let token;try{token=td.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:un64(result.iv)},await pairKey(c),un64(result.ciphertext)));}catch{throw Error('Kopplungscode konnte nicht entschlüsselt werden. Bitte neuen Code erstellen.');}
  await connect(token);
 });}
 function joinGroup(token){return queue(()=>connect(token.trim()));}
 function getCode(){if(!cfg)throw Error('Keine Gruppe verbunden.');return cfg.token;}
 function enable(){
  if(!cfg||!info().canSubscribe)throw Error('Push noch nicht verfügbar. Auf iOS muss die App vom Home-Bildschirm gestartet werden.');
  // Called directly from the button gesture; do not await network work before subscribe.
  const c=cfg,subscriptionPromise=reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:workerKey});
  return subscriptionPromise.then(sub=>queue(async()=>{
   if(cfg!==c)throw Error('Gruppe wurde geändert.');
   await request('device',{id:c.device,subscription:sub.toJSON()},c.token);if(!isRegistered)deviceCount++;isRegistered=true;notify('Benachrichtigungen aktiviert.');
  }));
 }
 function disable(){return queue(async()=>{
  if(!cfg)return;await request('unsubscribe',{id:cfg.device});
  if(supported){const r=reg||await navigator.serviceWorker.getRegistration();const s=await r?.pushManager.getSubscription();if(s)await s.unsubscribe();}
  if(isRegistered)deviceCount=Math.max(0,deviceCount-1);isRegistered=false;notify('Benachrichtigungen auf diesem Gerät deaktiviert.');
 });}
 function leave(removeGroup=false){return queue(async()=>{
  if(!cfg)return;
  try{await request(removeGroup?'delete-group':'unsubscribe',removeGroup?{}:{id:cfg.device});}catch(e){if(e.status!==401)throw e;}
  if(supported){try{const r=reg||await navigator.serviceWorker.getRegistration();const s=await r?.pushManager.getSubscription();if(s)await s.unsubscribe();}catch{}}
  cfg=null;persist();isRegistered=false;deviceCount=0;notify(removeGroup?'Erinnerungsgruppe gelöscht.':'Gerät von Erinnerungsgruppe getrennt.');
 });}
 function test(){return queue(async()=>{if(!cfg||!isRegistered)throw Error('Bitte Benachrichtigungen aktivieren.');await request('test',{id:cfg.device});notify('Test vom Push-Dienst angenommen.');});}
 function setReminder(id,due){
  return queue(async()=>{
   if(!cfg)throw Error('Bitte zuerst eine Erinnerungsgruppe verbinden.');
   if(!safeId(id)||!getTasks().some(t=>t.id===id&&!t.done))throw Error('Aufgabe nicht offen.');
   if(!canSync())throw Error('Bitte zuerst die lokalen Aufgaben speichern.');
   if(!Number.isSafeInteger(due)||due<Date.now()||due>Date.now()+5*366*86400000)throw Error('Bitte einen zukünftigen Zeitpunkt wählen (maximal fünf Jahre).');
   const c=cfg,row=await request('reminder',{id,at:due},c.token);
   c.cache[id]=row.at;c.known[id]=true;delete c.pending[id];persist();notify(deviceCount?'Erinnerung beim Server gespeichert.':'Erinnerung gespeichert – noch kein Push-Gerät registriert.');
  });
 }
 function cancelReminder(id){
  return queue(async()=>{
   if(!cfg)throw Error('Keine Erinnerungsgruppe verbunden.');
   const due=at(id);if(due===null)return;
   await request('cancel',{id,at:due},cfg.token);
   // The conditional cancellation does not erase a reminder concurrently rescheduled on another device.
   await pull();
   if(at(id)!==null)throw Error('Erinnerungszeitpunkt wurde auf einem anderen Gerät geändert. Erneut prüfen.');
   notify('Erinnerung entfernt.');
  });
 }
 if(official){
  window.addEventListener('online',()=>{if(cfg)refresh();});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&cfg)refresh();});
  setInterval(()=>{if(!document.hidden&&cfg)refresh();},60000);
 }
 return {info,at,prepare,refresh,tasksChanged,createGroup,createPublicGroup,makePairCode,joinCode,joinGroup,getCode,enable,disable,leave,test,setReminder,cancelReminder};
}
root.ListReminder={create};
})(globalThis);
