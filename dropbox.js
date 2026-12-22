/* MIT: Dropbox App Folder, OAuth authorization code + PKCE, no secret. */
'use strict';
function createDropboxSync(adapter){
// Public OAuth client identifier, not a secret. Only default to it on the official deployment.
const defaultClient=location.origin==='https://afa-start.github.io'&&['/meine-listen/','/meine-listen/index.html'].includes(location.pathname)?'vyztncwcmp6znz1':'';
const core=globalThis.ListSyncCore, authKey='ml-db-auth-v1', refreshKey='ml-db-refresh-v1', cfgKey='ml-db-client-v1', pkceKey='ml-db-pkce-v1';
const api='https://api.dropboxapi.com/2/', content='https://content.dropboxapi.com/2/', redirect=location.origin+(location.pathname.endsWith('/')?location.pathname+'index.html':location.pathname), scope='files.metadata.read files.content.read files.content.write';
const uuid=()=>crypto.randomUUID(), read=(s,k)=>{try{return JSON.parse(s.getItem(k)||'null')}catch{return null}}, copy=x=>JSON.parse(JSON.stringify(x));
let meta=adapter.load()||{provider:'dropbox',map:{},clock:0,pending:[],seen:{},account:null}, before=copy(adapter.get()), saved=read(localStorage,refreshKey), token=saved?.refresh?{...saved,expires:0}:read(sessionStorage,authKey), client=(meta.provider==='dropbox'&&meta.account?meta.account.split(':')[0]:'')||localStorage.getItem(cfgKey)||token?.client||defaultClient, busy=false,starting=true,timer,status='Nicht verbunden';
if(token&&(!token.account||token.client!==client||(meta.account&&meta.account!==token.client+':'+token.account)))token=null;
const notify=s=>{status=s;adapter.status(s)};
function commit(next,s){const durable=adapter.persist(s,next);meta=next;before=copy(s);return durable;}
function capture(s,manualOrder=false){const next=copy(meta),d=core.diff(before,s,next.clock,uuid());core.merge(next.map,d.ops);next.clock=d.clock;next.pending=[...new Set([...next.pending,...d.ops.map(core.key)])];if(manualOrder){const order={version:1,clock:(next.order?.clock||0)+1,device:uuid(),ids:s.lists.map(l=>l.id)};if(!core.validOrder(order))throw Error('Ungültige Listenreihenfolge');next.order=order;next.orderPending=true;}const durable=commit(next,s);durable?.catch?.(()=>{});if((d.ops.length||manualOrder)&&token){clearTimeout(timer);timer=setTimeout(sync,900);}return true;}
function base64(b){return btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
async function login(id=client,remember=true){if(busy||starting)throw Error('Bitte warte einen Moment.');if(!/^[a-zA-Z0-9_-]{5,100}$/.test(id))throw Error('Bitte gültigen Dropbox App-Key eingeben.');if(!isSecureContext||location.protocol==='file:')throw Error('HTTPS-Bereitstellung erforderlich.');if(meta.account&&client!==id)throw Error('App-Key-Wechsel: separaten Browser-Kontext verwenden.');localStorage.setItem(cfgKey,id);client=id;const verifier=base64(crypto.getRandomValues(new Uint8Array(48))),nonce=uuid();const challenge=base64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier)));sessionStorage.setItem(pkceKey,JSON.stringify({verifier,nonce,client,remember}));location.assign('https://www.dropbox.com/oauth2/authorize?'+new URLSearchParams({client_id:id,response_type:'code',redirect_uri:redirect,token_access_type:remember?'offline':'online',scope,state:nonce,code_challenge:challenge,code_challenge_method:'S256'}));}
// Keep only the long-lived grant in a separate browser-storage entry; never put it in task data or exports.
function clearAuth(){token=null;clearTimeout(timer);sessionStorage.removeItem(authKey);localStorage.removeItem(refreshKey);}
async function tokenRequest(params){
 const r=await fetch('https://api.dropboxapi.com/oauth2/token',{method:'POST',body:new URLSearchParams(params),cache:'no-store',credentials:'omit'});
 const j=await r.json().catch(()=>null);
 if(!r.ok||!j?.access_token||!Number.isFinite(j.expires_in)||j.expires_in<=0){
  const e=Error('Dropbox-Anmeldung: HTTP '+r.status);e.invalidGrant=r.status===400&&j?.error==='invalid_grant';throw e;
 }
 return j;
}
async function exchange(code,verifier,remember){
 const j=await tokenRequest({client_id:client,grant_type:'authorization_code',code,code_verifier:verifier,redirect_uri:redirect});
 if(!j.account_id)throw Error('Dropbox-Konto konnte nicht ermittelt werden.');
 if(meta.account&&meta.account!==client+':'+j.account_id)throw Error('Anderes Konto! Lokale Daten bleiben getrennt.');
 if(remember&&!j.refresh_token)throw Error('Dropbox hat keine dauerhafte Anmeldung erteilt. Bitte erneut anmelden.');
 const next={access:j.access_token,account:j.account_id,client,expires:Date.now()+j.expires_in*1000,remember};
 if(remember){
  next.refresh=j.refresh_token;
  localStorage.setItem(refreshKey,JSON.stringify({refresh:next.refresh,account:next.account,client}));
  sessionStorage.removeItem(authKey);
 }else{
  sessionStorage.setItem(authKey,JSON.stringify(next));localStorage.removeItem(refreshKey);
 }
 token=next;
}
async function access(force=false){
 if(!token||token.client!==client)throw Error('Bitte erneut bei Dropbox anmelden.');
 if(token.refresh){const stored=read(localStorage,refreshKey);if(stored?.refresh!==token.refresh||stored?.client!==client||stored?.account!==token.account){token=null;throw Error('Bitte erneut bei Dropbox anmelden.');}}
 if(!force&&token.access&&token.expires>Date.now()+60000)return token.access;
 if(!token.refresh){clearAuth();throw Error('Bitte erneut bei Dropbox anmelden (Sitzung abgelaufen).');}
 const current=token;
 // If another app window removed/replaced the saved grant, do not resurrect it.
 const stored=read(localStorage,refreshKey);
 if(stored?.refresh!==current.refresh||stored?.client!==client||stored?.account!==current.account){token=null;throw Error('Bitte erneut bei Dropbox anmelden.');}
 let j;
 try{j=await tokenRequest({client_id:client,grant_type:'refresh_token',refresh_token:current.refresh});}
 catch(e){if(e.invalidGrant){if(read(localStorage,refreshKey)?.refresh===current.refresh)clearAuth();else token=null;throw Error('Dropbox-Zugriff widerrufen oder abgelaufen – bitte erneut anmelden.');}throw e;}
 if(token!==current||read(localStorage,refreshKey)?.refresh!==current.refresh)throw Error('Dropbox-Verbindung wurde geändert.');
 if(j.account_id&&j.account_id!==current.account)throw Error('Anderes Konto! Lokale Daten bleiben getrennt.');
 if(j.refresh_token&&j.refresh_token!==current.refresh){
  localStorage.setItem(refreshKey,JSON.stringify({refresh:j.refresh_token,account:current.account,client}));
  current.refresh=j.refresh_token;
 }
 current.access=j.access_token;current.expires=Date.now()+j.expires_in*1000;
 return current.access;
}
async function call(host,path,body,arg){
 const h={Authorization:'Bearer '+await access()};if(arg){h['Dropbox-API-Arg']=JSON.stringify(arg);if(body!==undefined)h['Content-Type']='application/octet-stream';}else h['Content-Type']='application/json';
 const request=()=>fetch(host+path,{method:'POST',headers:h,body:arg?body:JSON.stringify(body),cache:'no-store',credentials:'omit'});
 let r=await request();
 // 401 means the request was not authorized; refresh and retry once, not indefinitely.
 if(r.status===401){h.Authorization='Bearer '+await access(true);r=await request();}
 if(!r.ok){const j=await r.json().catch(()=>null);const e=Error('Dropbox: HTTP '+r.status+(r.status===401?' – bitte erneut anmelden.':''));e.status=r.status;e.dropboxTag=typeof j?.error_summary==='string'?j.error_summary.split('/').slice(0,2).join('/'):'';throw e;}
 return r.json();
}
// Optional pairing file, separate from tasks, journals, histories and local backups.
const reminderPath='/ml-reminder-group-v1.json',reminderTokenRE=/^[A-Za-z0-9_-]{43}$/;
async function readReminderLink(){
 if(!token||starting)throw Error('Bitte zuerst bei Dropbox anmelden.');
 let j;try{j=await call(content,'files/download',undefined,{path:reminderPath});}catch(e){if(e.status===409&&e.dropboxTag==='path/not_found')return null;throw e;}
 if(j?.version!==1||!reminderTokenRE.test(j.token||''))throw Error('Ungültige Kopplungsdatei in Dropbox.');return j.token;
}
async function saveReminderLink(groupToken){
 if(!token||starting||!reminderTokenRE.test(groupToken||''))throw Error('Dropbox oder Erinnerungsgruppe nicht verbunden.');
 try{await call(content,'files/upload',JSON.stringify({version:1,token:groupToken}),{path:reminderPath,mode:'add',autorename:false,mute:true,strict_conflict:true});}
 catch(e){if(e.status!==409||e.dropboxTag!=='path/conflict')throw e;const existing=await readReminderLink();if(existing!==groupToken)throw Error('Dropbox enthält bereits eine andere Erinnerungsgruppe. Sie wurde nicht überschrieben.');}
 return true;
}
async function removeReminderLink(){
 if(!token||starting)throw Error('Bitte zuerst bei Dropbox anmelden.');
 let meta;try{meta=await call(api,'files/get_metadata',{path:reminderPath});}catch(e){if(e.status===409&&e.dropboxTag==='path/not_found')return false;throw e;}
 if(meta?.['.tag']!=='file'||typeof meta.rev!=='string')throw Error('Kopplungsdatei konnte nicht sicher entfernt werden.');
 await call(api,'files/delete_v2',{path:reminderPath,parent_rev:meta.rev});return true;
}
async function download(item){const j=await call(content,'files/download',undefined,{path:item.id});if(j.version!==1||!Array.isArray(j.ops)||!j.ops.every(core.validate))throw Error('Ungültige Änderungsdatei');return j.ops;}
async function sync(){if(starting||busy||!token)return;if(!navigator.onLine){notify('Dropbox offline – wartet auf Verbindung');return;}if(!adapter.canApply())return;busy=true;notify('Synchronisiere …');try{await access();const account=client+':'+token.account;if(meta.account&&meta.account!==account)throw Error('Anderes Konto! Lokale Daten bleiben getrennt.');let j=await call(api,'files/list_folder',{path:'',recursive:false,limit:2000}),items=[...j.entries];while(j.has_more){j=await call(api,'files/list_folder/continue',{cursor:j.cursor});items.push(...j.entries);}
const remote=[],remoteOrders=[];for(const item of items){if(item['.tag']!=='file'||meta.seen[item.name])continue;if(/^ml-change-[a-f0-9-]+\.json$/i.test(item.name))remote.push([item.name,await download(item)]);else if(/^ml-order-[a-f0-9-]+\.json$/i.test(item.name)){const o=await call(content,'files/download',undefined,{path:item.id});if(!core.validOrder(o))throw Error('Ungültige Listenreihenfolge in Dropbox');remoteOrders.push([item.name,o]);}}
if(!adapter.canApply()){notify('Sync wartet auf Ende der Bearbeitung');return;}let next=copy(meta);if(!next.account){next.account=account;const init=core.diff({lists:[],tasks:[],backgrounds:{}},adapter.get(),next.clock,uuid());const missing=init.ops.filter(o=>!next.map[core.key(o)]);core.merge(next.map,missing);next.pending.push(...missing.map(core.key));next.clock=Math.max(next.clock,init.clock);}
for(const [name,ops] of remote){next.clock=Math.max(next.clock,core.merge(next.map,ops));next.seen[name]=true;}
for(const [name,o] of remoteOrders){if(core.newerOrder(o,next.order)){next.order=o;next.orderPending=false;}else if(next.order&&o.clock===next.order.clock&&o.device===next.order.device){next.orderPending=false;}next.seen[name]=true;}
next.pending=[...new Set(next.pending)];let projected=core.project(next.map,adapter.get());if(next.order)projected.lists=core.orderLists(projected.lists,next.order.ids);if(!adapter.valid(projected))throw Error('Zusammengeführte Daten ungültig');const durable=commit(next,projected);adapter.apply(projected);await durable;await adapter.flush?.();
if(meta.pending.length){const keys=[...meta.pending],ops=keys.map(k=>meta.map[k]).filter(Boolean),name='ml-change-'+uuid()+'.json';await call(content,'files/upload',JSON.stringify({version:1,ops}),{path:'/'+name,mode:'add',autorename:false,mute:true,strict_conflict:true});next=copy(meta);const sent=new Map(ops.map(o=>[core.key(o),JSON.stringify(o)]));next.pending=next.pending.filter(k=>sent.get(k)!==JSON.stringify(next.map[k]));next.seen[name]=true;await commit(next,adapter.get());await adapter.flush?.();}
if(meta.orderPending&&meta.order){const o=copy(meta.order),name='ml-order-'+o.device+'.json';await call(content,'files/upload',JSON.stringify(o),{path:'/'+name,mode:'overwrite',autorename:false,mute:true});next=copy(meta);if(next.order?.device===o.device&&next.order?.clock===o.clock)next.orderPending=false;next.seen[name]=true;await commit(next,adapter.get());await adapter.flush?.();}
notify('Dropbox · '+new Date().toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'}));}catch(e){notify('Sync: '+(e.name==='QuotaExceededError'?'Lokaler Browserspeicher voll – bitte Daten exportieren.':e.message));}finally{busy=false;}}
async function start(){try{const q=new URLSearchParams(location.search);if(q.has('code')||q.has('error')){const p=read(sessionStorage,pkceKey);history.replaceState(null,'',redirect);sessionStorage.removeItem(pkceKey);if(q.has('error')||!p||q.get('state')!==p.nonce||p.client!==client)throw Error('Anmeldung abgebrochen oder ungültig.');await exchange(q.get('code'),p.verifier,p.remember===true);}starting=false;if(token)await sync();else notify('Nicht verbunden');}catch(e){notify(e.message);}finally{starting=false;}}
function logout(){if(busy){notify('Synchronisierung läuft – bitte danach trennen');return;}clearAuth();notify('Nicht verbunden');}
window.addEventListener('storage',e=>{if((e.key===refreshKey||e.key===null)&&token?.refresh){const stored=read(localStorage,refreshKey);if(stored?.refresh!==token.refresh){token=null;clearTimeout(timer);notify('Nicht verbunden');}}});
window.addEventListener('online',sync);window.addEventListener('focus',sync);document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});setInterval(()=>{if(!document.hidden)sync()},30000);
return {capture,login,logout,sync,start,readReminderLink,saveReminderLink,removeReminderLink,get connected(){return !!token&&!starting},get client(){return client},get defaultClient(){return defaultClient},get remember(){return token?.remember!==false},get lockedClient(){return !!meta.account},get status(){return status}};
}
