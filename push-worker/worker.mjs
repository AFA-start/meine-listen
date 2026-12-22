/* MIT — Meine Listen Web Push service. RFC 8291/8292, Worker-native Web Crypto; no dependencies. */
const ORIGIN='https://afa-start.github.io', ENROLL_HOST='meine-listen-push.arne-arnold.workers.dev';
const DAY=86400000, MAX_GROUPS=100, MAX_DEVICES=10, MAX_REMINDERS=500, PAIR_TTL=600000;
const te=new TextEncoder(), tokenRE=/^[A-Za-z0-9_-]{43}$/, idRE=/^[A-Za-z0-9_-]{1,120}$/;
const safeId=s=>typeof s==='string'&&idRE.test(s)&&!Object.hasOwn(Object.prototype,s)&&s!=='prototype';
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/g,'');
const un64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),c=>c.charCodeAt(0));
const concat=(...xs)=>{const a=xs.map(x=>new Uint8Array(x)),out=new Uint8Array(a.reduce((n,x)=>n+x.length,0));let n=0;for(const x of a){out.set(x,n);n+=x.length;}return out;};
async function hash(s){return b64(await crypto.subtle.digest('SHA-256',te.encode(s)));}
async function same(a,b){if(typeof a!=='string'||typeof b!=='string'||!a||!b)return false;const x=un64(await hash(a)),y=un64(await hash(b));let diff=0;for(let i=0;i<x.length;i++)diff|=x[i]^y[i];return diff===0;}
function allowedEndpoint(value){
 if(typeof value!=='string'||value.length>2048)return false;
 try{const u=new URL(value),h=u.hostname;return u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&!u.hash&&(h==='fcm.googleapis.com'||h==='updates.push.services.mozilla.com'||h.endsWith('.push.apple.com')||h.endsWith('.notify.windows.com'));}catch{return false;}
}
function validSubscription(s){try{return !!s&&allowedEndpoint(s.endpoint)&&typeof s.keys?.p256dh==='string'&&/^[A-Za-z0-9_-]{87}$/.test(s.keys.p256dh)&&un64(s.keys.p256dh).length===65&&un64(s.keys.p256dh)[0]===4&&typeof s.keys?.auth==='string'&&/^[A-Za-z0-9_-]{22}$/.test(s.keys.auth)&&un64(s.keys.auth).length===16;}catch{return false;}}
function ready(env){try{return !!env.DB&&typeof env.VAPID_PUBLIC_KEY==='string'&&/^[A-Za-z0-9_-]{87}$/.test(env.VAPID_PUBLIC_KEY)&&un64(env.VAPID_PUBLIC_KEY)[0]===4&&tokenRE.test(env.VAPID_PRIVATE_KEY||'')&&/^mailto:[^\s@]+@[^\s@]+$/.test(env.VAPID_SUBJECT||'')&&typeof env.ENROLLMENT_CODE==='string'&&env.ENROLLMENT_CODE.length>=20;}catch{return false;}}
// Diagnostic stages deliberately omit endpoints, keys, payloads and exception messages.
async function step(name,fn){try{return await fn();}catch(e){console.error('Push diagnostic:',name,e?.name||'Error');throw e;}}
async function hkdf(ikm,salt,info,n){const k=await crypto.subtle.importKey('raw',ikm,'HKDF',false,['deriveBits']);return new Uint8Array(await crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt,info},k,n*8));}
async function encryptPayload(subscription,payload){
 const ua=un64(subscription.p256dh),auth=un64(subscription.auth);
 const ephemeral=await step('ecdh-generate',()=>crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']));
 const as=new Uint8Array(await step('ecdh-export',()=>crypto.subtle.exportKey('raw',ephemeral.publicKey)));
 const recipient=await step('ecdh-import',()=>crypto.subtle.importKey('raw',ua,{name:'ECDH',namedCurve:'P-256'},false,[]));
 const shared=await step('ecdh-derive',()=>crypto.subtle.deriveBits({name:'ECDH',public:recipient},ephemeral.privateKey,256));
 const ikm=await step('hkdf-ikm',()=>hkdf(shared,auth,concat(te.encode('WebPush: info\0'),ua,as),32));
 const salt=crypto.getRandomValues(new Uint8Array(16));
 const key=await step('hkdf-content-key',()=>hkdf(ikm,salt,te.encode('Content-Encoding: aes128gcm\0'),16));
 const nonce=await step('hkdf-nonce',()=>hkdf(ikm,salt,te.encode('Content-Encoding: nonce\0'),12));
 const aes=await step('aes-import',()=>crypto.subtle.importKey('raw',key,'AES-GCM',false,['encrypt']));
 const plain=concat(te.encode(JSON.stringify(payload)),new Uint8Array([2]));
 if(plain.length+16>4096)throw Error('Payload too large');
 const encrypted=await step('aes-encrypt',()=>crypto.subtle.encrypt({name:'AES-GCM',iv:nonce,tagLength:128},aes,plain));
 const header=new Uint8Array(21);header.set(salt);new DataView(header.buffer).setUint32(16,4096);header[20]=as.length;
 return concat(header,as,encrypted);
}
async function vapid(env,endpoint){
 const pub=un64(env.VAPID_PUBLIC_KEY);
 const key=await step('vapid-import',()=>crypto.subtle.importKey('jwk',{kty:'EC',crv:'P-256',x:b64(pub.slice(1,33)),y:b64(pub.slice(33)),d:env.VAPID_PRIVATE_KEY,ext:false},{name:'ECDSA',namedCurve:'P-256'},false,['sign']));
 const parts=b64(te.encode(JSON.stringify({typ:'JWT',alg:'ES256'})))+'.'+b64(te.encode(JSON.stringify({aud:new URL(endpoint).origin,exp:Math.floor(Date.now()/1000)+3600,sub:env.VAPID_SUBJECT})));
 const signature=await step('vapid-sign',()=>crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,te.encode(parts)));
 return 'vapid t='+parts+'.'+b64(signature)+', k='+env.VAPID_PUBLIC_KEY;
}
async function sendPush(env,device,payload,ttl=3600){
 if(!allowedEndpoint(device.endpoint))throw Error('Invalid endpoint');
 const [body,authorization]=await Promise.all([step('encrypt',()=>encryptPayload(device,payload)),step('vapid',()=>vapid(env,device.endpoint))]);
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),12000);
 try{
  // Workers with older compatibility dates do not support redirect:'error'.
  // Manual redirects are never followed; a 3xx is an unsuccessful delivery.
  const r=await step('push-fetch',()=>fetch(device.endpoint,{method:'POST',redirect:'manual',signal:controller.signal,headers:{Authorization:authorization,'Content-Type':'application/octet-stream','Content-Encoding':'aes128gcm',TTL:String(ttl),Urgency:'normal'},body}));
  if(r.body)await r.body.cancel().catch(()=>{});return {ok:r.ok,status:r.status};
 }finally{clearTimeout(timeout);}
}
function json(value,status=200){return new Response(JSON.stringify(value),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Access-Control-Allow-Origin':ORIGIN,'Vary':'Origin','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Authorization, Content-Type','X-Content-Type-Options':'nosniff'}});}
function err(status,message){return json({error:message},status);}
async function body(req){
 const reader=req.body?.getReader();if(!reader)throw new Error('Empty request');
 const chunks=[];let n=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>8192){await reader.cancel();throw new Error('Request too large');}chunks.push(value);}return JSON.parse(new TextDecoder().decode(concat(...chunks)));}finally{reader.releaseLock();}
}
const sql=(db,q,...args)=>args.length?db.prepare(q).bind(...args):db.prepare(q);
// Keep third-party challenge JavaScript on the Worker origin, away from local tasks and Dropbox grants.
function turnstileReady(env){return typeof env.TURNSTILE_SITE_KEY==='string'&&/^[A-Za-z0-9_-]{10,100}$/.test(env.TURNSTILE_SITE_KEY)&&typeof env.TURNSTILE_SECRET_KEY==='string'&&env.TURNSTILE_SECRET_KEY.length>=20;}
async function extraSchema(db){try{await sql(db,'SELECT 1 FROM push_pair_codes LIMIT 1').first();await sql(db,'SELECT 1 FROM push_enroll_limits LIMIT 1').first();return true;}catch{return false;}}
function challengePage(env){
 const nonce=b64(crypto.getRandomValues(new Uint8Array(18)));
 const source=`<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sicherheitsprüfung</title><style nonce="${nonce}">body{margin:0;display:grid;place-items:center;min-height:100vh;background:transparent;font:14px system-ui}#challenge{width:100%;max-width:320px}</style><div id="challenge"></div><script nonce="${nonce}">window.onReady=function(){turnstile.render('#challenge',{sitekey:${JSON.stringify(env.TURNSTILE_SITE_KEY)},action:'ml_enroll',size:'flexible',callback:function(token){parent.postMessage({type:'ml-turnstile',token:token},${JSON.stringify(ORIGIN)});},'error-callback':function(){parent.postMessage({type:'ml-turnstile-error'},${JSON.stringify(ORIGIN)});},'expired-callback':function(){parent.postMessage({type:'ml-turnstile-expired'},${JSON.stringify(ORIGIN)});}});};</script><script nonce="${nonce}" src="https://challenges.cloudflare.com/turnstile/v0/api.js?onload=onReady&render=explicit" async defer></script></html>`;
 return new Response(source,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':`default-src 'none'; script-src 'nonce-${nonce}' 'strict-dynamic' https://challenges.cloudflare.com; style-src 'nonce-${nonce}' 'unsafe-inline'; frame-src https://challenges.cloudflare.com; connect-src https://challenges.cloudflare.com; frame-ancestors ${ORIGIN}; base-uri 'none'; form-action 'none'`,'Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}});
}
async function verifyChallenge(env,token,ip){
 if(!turnstileReady(env)||typeof token!=='string'||!token||token.length>2048)return false;
 const params=new URLSearchParams({secret:env.TURNSTILE_SECRET_KEY,response:token});if(ip)params.set('remoteip',ip);
 const r=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',redirect:'manual',body:params});
 if(!r.ok)return false;const j=await r.json();return j.success===true&&j.hostname===ENROLL_HOST&&j.action==='ml_enroll';
}
// Do not retain IP addresses: per-day keyed buckets, with global quota as an additional brake.
async function reserveEnrollment(env,ip,now=Date.now()){
 const day=Math.floor(now/DAY),bucket=await hash(env.TURNSTILE_SECRET_KEY+'|'+day+'|'+(ip||'unknown'));
 const rows=await env.DB.batch([
  sql(env.DB,'INSERT INTO push_enroll_limits(bucket,day,count) VALUES(?,?,1) ON CONFLICT(bucket) DO UPDATE SET count=count+1', 'global:'+day,day),
  sql(env.DB,'INSERT INTO push_enroll_limits(bucket,day,count) VALUES(?,?,1) ON CONFLICT(bucket) DO UPDATE SET count=count+1',bucket,day)
 ]);
 const global=await sql(env.DB,'SELECT count FROM push_enroll_limits WHERE bucket=?','global:'+day).first();
 const local=await sql(env.DB,'SELECT count FROM push_enroll_limits WHERE bucket=?',bucket).first();
 return global?.count<=30&&local?.count<=5;
}
async function state(env,group){
 const rows=await sql(env.DB,'SELECT task_id AS id,due_at AS at FROM push_reminders WHERE group_id=? ORDER BY due_at LIMIT ?',group,MAX_REMINDERS).all();
 const dev=await sql(env.DB,'SELECT device_id AS id FROM push_devices WHERE group_id=?',group).all();
 return {reminders:rows.results,devices:dev.results.map(r=>r.id)};
}
async function removeDevice(env,group,id,endpoint){
 await sql(env.DB,'DELETE FROM push_devices WHERE group_id=? AND device_id=? AND endpoint=?',group,id,endpoint).run();
}
async function api(req,env){
 const url=new URL(req.url),path=url.pathname,origin=req.headers.get('Origin');
 if(origin&&origin!==ORIGIN)return err(403,'Herkunft nicht erlaubt.');
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:{'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Max-Age':'600','Vary':'Origin'}});
 if(!ready(env))return err(503,'Erinnerungsdienst ist noch nicht eingerichtet.');
 if(path==='/v1/config'&&req.method==='GET'){
  await sql(env.DB,'SELECT 1 FROM push_groups LIMIT 1').first();
  const pairing=await extraSchema(env.DB);return json({version:1,publicKey:env.VAPID_PUBLIC_KEY,pairing,enrollment:pairing&&turnstileReady(env)?'turnstile':'invite'});
 }
 if(path==='/v1/enroll-frame'&&req.method==='GET'){if(!turnstileReady(env)||!await extraSchema(env.DB))return err(503,'Registrierung derzeit nicht verfügbar.');return challengePage(env);}
 const db=env.DB;
 if(path==='/v1/pair-redeem'&&req.method==='POST'){
  let data;try{data=await body(req);}catch{return err(400,'Ungültige Anfrage.');}
  if(!tokenRE.test(data?.hash||''))return err(400,'Ungültiger Kopplungscode.');
  const row=await sql(db,'DELETE FROM push_pair_codes WHERE code_hash=? AND expires_at>? RETURNING iv,ciphertext',data.hash,Date.now()).first();
  return row?json(row):err(404,'Kopplungscode ungültig, abgelaufen oder bereits verwendet.');
 }
 const auth=req.headers.get('Authorization')||'',token=auth.startsWith('Bearer ')?auth.slice(7):'';
 if(!tokenRE.test(token))return err(401,'Anmeldung an der Erinnerungsgruppe erforderlich.');
 const group=await hash(token);
 if(path==='/v1/create'&&req.method==='POST'){
  let data;try{data=await body(req);}catch{return err(400,'Ungültige Anfrage.');}
  if(!await same(data?.invite,env.ENROLLMENT_CODE)){
   if(!data?.challenge)return err(403,'Einladungscode ist ungültig.');
   if(!turnstileReady(env)||!await extraSchema(db))return err(503,'Öffentliche Registrierung noch nicht eingerichtet.');
   const ip=req.headers.get('CF-Connecting-IP')||'';
   if(!await verifyChallenge(env,data.challenge,ip))return err(403,'Sicherheitsprüfung nicht bestanden. Bitte erneut versuchen.');
   if(!await reserveEnrollment(env,ip))return err(429,'Registrierungslimit erreicht. Bitte morgen erneut versuchen.');
  }
  // The quota check and INSERT occur in one statement, including concurrent registrations.
  await sql(db,'INSERT OR IGNORE INTO push_groups(id,created_at) SELECT ?,? WHERE (SELECT COUNT(*) FROM push_groups)<?',group,Date.now(),MAX_GROUPS).run();
  if(!await sql(db,'SELECT id FROM push_groups WHERE id=?',group).first())return err(429,'Beta-Gruppenlimit erreicht.');
  return json(await state(env,group));
 }
 if(!await sql(db,'SELECT id FROM push_groups WHERE id=?',group).first())return err(401,'Erinnerungsgruppe unbekannt.');
 if(path==='/v1/state'&&req.method==='GET')return json(await state(env,group));
 if(req.method!=='POST')return err(404,'Pfad nicht gefunden.');
 let data;try{data=await body(req);}catch{return err(400,'Ungültige Anfrage.');}
 if(path==='/v1/pair-create'){
  const {hash:codeHash,iv,ciphertext}=data||{};
  if(!tokenRE.test(codeHash||'')||!/^[-_A-Za-z0-9]{16}$/.test(iv||'')||!/^[-_A-Za-z0-9]{79}$/.test(ciphertext||''))return err(400,'Ungültige Kopplungsdaten.');
  const expires=Date.now()+PAIR_TTL;
  await sql(db,'INSERT INTO push_pair_codes(group_id,code_hash,iv,ciphertext,expires_at) VALUES(?,?,?,?,?) ON CONFLICT(group_id) DO UPDATE SET code_hash=excluded.code_hash,iv=excluded.iv,ciphertext=excluded.ciphertext,expires_at=excluded.expires_at',group,codeHash,iv,ciphertext,expires).run();
  return json({expires});
 }
 if(path==='/v1/reminder'){
  const {id,at}=data||{};if(!safeId(id)||!Number.isSafeInteger(at)||at<Date.now()-DAY||at>Date.now()+5*366*DAY)return err(400,'Ungültiger Erinnerungszeitpunkt.');
  await sql(db,'INSERT INTO push_reminders(group_id,task_id,due_at) SELECT ?,?,? WHERE (SELECT COUNT(*) FROM push_reminders WHERE group_id=?)<? OR EXISTS(SELECT 1 FROM push_reminders WHERE group_id=? AND task_id=?) ON CONFLICT(group_id,task_id) DO UPDATE SET due_at=excluded.due_at',group,id,at,group,MAX_REMINDERS,group,id).run();
  const row=await sql(db,'SELECT due_at FROM push_reminders WHERE group_id=? AND task_id=?',group,id).first();
  if(!row)return err(429,'Erinnerungslimit erreicht.');
  return json({id,at:row.due_at});
 }
 if(path==='/v1/cancel'){
  const {id,at}=data||{};if(!safeId(id)||!Number.isSafeInteger(at))return err(400,'Ungültige Erinnerung.');
  await sql(db,'DELETE FROM push_reminders WHERE group_id=? AND task_id=? AND due_at=?',group,id,at).run();
  return json({ok:true});
 }
 if(path==='/v1/device'){
  const {id,subscription:s}=data||{};if(!safeId(id)||!validSubscription(s))return err(400,'Push-Abonnement oder Anbieter ungültig.');
  const existing=await sql(db,'SELECT group_id FROM push_devices WHERE endpoint=?',s.endpoint).first();
  if(existing&&existing.group_id!==group)return err(409,'Dieses Push-Abonnement ist bereits mit einer anderen Gruppe verbunden.');
  // Validate the actual EC point, not just its length.
  try{await crypto.subtle.importKey('raw',un64(s.keys.p256dh),{name:'ECDH',namedCurve:'P-256'},false,[]);}catch{return err(400,'Ungültiger Push-Schlüssel.');}
  try{
   await sql(db,'INSERT INTO push_devices(group_id,device_id,endpoint,p256dh,auth) SELECT ?,?,?,?,? WHERE (SELECT COUNT(*) FROM push_devices WHERE group_id=?)<? OR EXISTS(SELECT 1 FROM push_devices WHERE group_id=? AND device_id=?) ON CONFLICT(group_id,device_id) DO UPDATE SET endpoint=excluded.endpoint,p256dh=excluded.p256dh,auth=excluded.auth',group,id,s.endpoint,s.keys.p256dh,s.keys.auth,group,MAX_DEVICES,group,id).run();
  }catch{return err(409,'Gerät konnte nicht registriert werden. Bitte eine vorhandene Verbindung trennen.');}
  if(!await sql(db,'SELECT device_id FROM push_devices WHERE group_id=? AND device_id=?',group,id).first())return err(429,'Gerätelimit erreicht.');
  return json({ok:true});
 }
 if(path==='/v1/unsubscribe'){
  if(!safeId(data?.id))return err(400,'Ungültiges Gerät.');
  await sql(db,'DELETE FROM push_devices WHERE group_id=? AND device_id=?',group,data.id).run();
  return json({ok:true});
 }
 if(path==='/v1/test'){
  if(!safeId(data?.id))return err(400,'Ungültiges Gerät.');
  const device=await step('test-device-claim',()=>sql(db,'UPDATE push_devices SET last_test=? WHERE group_id=? AND device_id=? AND last_test<? RETURNING *',Date.now(),group,data.id,Date.now()-60000).first());
  if(!device)return err(429,'Gerät noch nicht registriert oder Test erst vor Kurzem gesendet.');
  const r=await step('test-send',()=>sendPush(env,device,{kind:'test'},60));
  if(r.status===404||r.status===410){await removeDevice(env,group,data.id,device.endpoint);return err(410,'Push-Abonnement abgelaufen. Bitte erneut aktivieren.');}
  if(!r.ok)return err(502,'Push-Dienst hat den Test abgelehnt (HTTP '+r.status+').');
  return json({ok:true});
 }
 if(path==='/v1/delete-group'){
  // Explicit deletes also work if foreign-key cascades are disabled.
  if(await extraSchema(db))await sql(db,'DELETE FROM push_pair_codes WHERE group_id=?',group).run();
  await db.batch([sql(db,'DELETE FROM push_deliveries WHERE group_id=?',group),sql(db,'DELETE FROM push_devices WHERE group_id=?',group),sql(db,'DELETE FROM push_reminders WHERE group_id=?',group),sql(db,'DELETE FROM push_groups WHERE id=?',group)]);
  return json({ok:true});
 }
 return err(404,'Pfad nicht gefunden.');
}
async function runCron(env,now=Date.now()){
 if(!ready(env))return;
 const db=env.DB;
 // Small batches keep Free-plan CPU/subrequests bounded. A per-recipient lease prevents overlapping cron duplicate sends.
 const rows=await sql(db,"SELECT r.group_id,r.task_id,r.due_at,d.device_id FROM push_reminders r JOIN push_devices d ON d.group_id=r.group_id LEFT JOIN push_deliveries p ON p.group_id=r.group_id AND p.task_id=r.task_id AND p.due_at=r.due_at AND p.device_id=d.device_id WHERE r.due_at BETWEEN ? AND ? AND (p.status IS NULL OR (p.status='pending' AND p.next_at<=? AND p.attempts<5)) ORDER BY r.due_at LIMIT 5",now-DAY,now,now).all();
 const results=await Promise.allSettled(rows.results.map(async row=>{
  const {group_id:g,task_id:id,due_at:at,device_id:d}=row;
  const claim=await sql(db,"INSERT INTO push_deliveries(group_id,task_id,due_at,device_id,status,next_at,attempts) VALUES(?,?,?,?,'pending',?,1) ON CONFLICT(group_id,task_id,due_at,device_id) DO UPDATE SET attempts=attempts+1,next_at=excluded.next_at WHERE status='pending' AND next_at<=? AND attempts<5 RETURNING attempts",g,id,at,d,now+120000,now).first();
  if(!claim)return;
  // Recheck the schedule and subscription after claiming.
  const current=await sql(db,'SELECT d.* FROM push_devices d JOIN push_reminders r ON r.group_id=d.group_id WHERE r.group_id=? AND r.task_id=? AND r.due_at=? AND d.device_id=?',g,id,at,d).first();
  let status='failed',delay=0;
  if(current){
   try{
    const ttl=Math.max(60,Math.min(3600,Math.floor((at+DAY-Date.now())/1000)));
    const r=await sendPush(env,current,{kind:'reminder',id,at},ttl);
    if(r.ok)status='sent';
    else if(r.status===404||r.status===410)await removeDevice(env,g,d,current.endpoint);
    else if(r.status===429||r.status>=500)status=claim.attempts<5?'pending':'failed';
   }catch{status=claim.attempts<5?'pending':'failed';}
  }
  if(status==='pending')delay=Math.min(15,2**claim.attempts)*60000;
  await sql(db,'UPDATE push_deliveries SET status=?,next_at=? WHERE group_id=? AND task_id=? AND due_at=? AND device_id=? AND attempts=?',status,now+delay,g,id,at,d,claim.attempts).run();
 }));
 const errors=results.filter(r=>r.status==='rejected').length;if(errors)console.error('Reminder delivery bookkeeping failures:',errors);
 // Daily bounded retention of past reminders/delivery bookkeeping.
 if(new Date(now).getUTCMinutes()===0&&new Date(now).getUTCHours()===3){
  await db.batch([sql(db,'DELETE FROM push_deliveries WHERE due_at<?',now-30*DAY),sql(db,'DELETE FROM push_reminders WHERE due_at<?',now-30*DAY)]);
  if(await extraSchema(db))await db.batch([sql(db,'DELETE FROM push_pair_codes WHERE expires_at<=?',now),sql(db,'DELETE FROM push_enroll_limits WHERE day<?',Math.floor(now/DAY)-1)]);
 }
}
export {allowedEndpoint, validSubscription, encryptPayload, vapid, api, runCron};
export default {
 async fetch(req,env){try{return await api(req,env);}catch(e){console.error('Reminder API failed:',e?.name||'Error');return err(500,'Erinnerungsdienst derzeit nicht verfügbar.');}},
 async scheduled(event,env,ctx){ctx.waitUntil(runCron(env).catch(e=>console.error('Reminder cron failed:',e?.name||'Error')));}
};
