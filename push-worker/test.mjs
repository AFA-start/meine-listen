/* MIT: local Node 22+ tests. Real SQLite, Web Crypto + independent Node decryption; mock push delivery only. */
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {generateKeyPairSync,randomBytes,createECDH,hkdfSync,createDecipheriv,verify} from 'node:crypto';
import {allowedEndpoint,validSubscription,encryptPayload,vapid,api,runCron} from './worker.mjs';
const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON;');db.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));
const DB={prepare(q){let values=[];return {bind(...args){values=args;return this;},async first(){return db.prepare(q).get(...values)||null;},async all(){return {results:db.prepare(q).all(...values)};},async run(){return {meta:db.prepare(q).run(...values)};}};},async batch(items){db.exec('BEGIN');try{const results=[];for(const i of items)results.push(await i.run());db.exec('COMMIT');return results;}catch(e){db.exec('ROLLBACK');throw e;}}};
const {publicKey,privateKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1'}),jwk=privateKey.export({format:'jwk'});
const pub=Buffer.concat([Buffer.from([4]),Buffer.from(jwk.x,'base64url'),Buffer.from(jwk.y,'base64url')]).toString('base64url');
const env={DB,VAPID_PUBLIC_KEY:pub,VAPID_PRIVATE_KEY:jwk.d,VAPID_SUBJECT:'mailto:push@example.test',ENROLLMENT_CODE:randomBytes(24).toString('base64url')};
const groupA=randomBytes(32).toString('base64url'),groupB=randomBytes(32).toString('base64url');
const ua=createECDH('prime256v1');ua.generateKeys();const auth=randomBytes(16);
const endpoint='https://fcm.googleapis.com/fcm/send/mock-device';
const sub={endpoint,keys:{p256dh:ua.getPublicKey().toString('base64url'),auth:auth.toString('base64url')}};
function decrypt(bytes){
 const b=Buffer.from(bytes),salt=b.subarray(0,16);assert.equal(b.readUInt32BE(16),4096);const len=b[20],as=b.subarray(21,21+len),cipher=b.subarray(21+len);
 const secret=ua.computeSecret(as);
 const ikm=hkdfSync('sha256',secret,auth,Buffer.concat([Buffer.from('WebPush: info\0'),ua.getPublicKey(),as]),32);
 const key=hkdfSync('sha256',ikm,salt,Buffer.from('Content-Encoding: aes128gcm\0'),16);
 const nonce=hkdfSync('sha256',ikm,salt,Buffer.from('Content-Encoding: nonce\0'),12);
 const d=createDecipheriv('aes-128-gcm',key,nonce);d.setAuthTag(cipher.subarray(-16));
 const plain=Buffer.concat([d.update(cipher.subarray(0,-16)),d.final()]);assert.equal(plain.at(-1),2);return JSON.parse(plain.subarray(0,-1).toString('utf8'));
}
assert.ok(allowedEndpoint(endpoint));assert.ok(allowedEndpoint('https://web.push.apple.com/foo'));assert.ok(allowedEndpoint('https://updates.push.services.mozilla.com/wpush/v2/a'));assert.ok(allowedEndpoint('https://wns2-am3p.notify.windows.com/w/?token=abc'));
for(const bad of ['http://fcm.googleapis.com','https://fcm.googleapis.com.evil.test','https://notify.windows.com.evil.test','https://evil.test','https://127.0.0.1','https://web.push.apple.com:444/foo','https://abc@fcm.googleapis.com/'])assert.equal(allowedEndpoint(bad),false,bad);
assert.ok(validSubscription(sub));assert.ok(!validSubscription({...sub,keys:{...sub.keys,auth:'bad'}}));
const payload={kind:'reminder',id:'task-1',at:Date.now()};
assert.deepEqual(decrypt(await encryptPayload({...sub.keys,endpoint},payload)),payload);
const v=await vapid(env,endpoint),jwt=v.split('t=')[1].split(',')[0],parts=jwt.split('.');
assert.ok(verify('sha256',Buffer.from(parts[0]+'.'+parts[1]),{key:publicKey,dsaEncoding:'ieee-p1363'},Buffer.from(parts[2],'base64url')));
assert.equal(JSON.parse(Buffer.from(parts[1],'base64url')).aud,'https://fcm.googleapis.com');
assert.equal(JSON.parse(Buffer.from(parts[1],'base64url')).sub,env.VAPID_SUBJECT);
async function call(path,token,data,origin='https://afa-start.github.io'){
 const headers={Origin:origin};if(token)headers.Authorization='Bearer '+token;if(data!==undefined)headers['Content-Type']='application/json';
 const response=await api(new Request('https://worker.example/v1/'+path,{method:data===undefined?'GET':'POST',headers,body:data===undefined?undefined:JSON.stringify(data)}),env);
 return {status:response.status,body:await response.json()};
}
assert.equal((await call('config')).body.publicKey,pub);
assert.equal((await call('config',null,undefined,'https://evil.test')).status,403);
assert.equal((await call('state')).status,401);
assert.equal((await call('create',groupA,{invite:'wrong'})).status,403);
assert.equal((await call('create',groupA,{invite:env.ENROLLMENT_CODE})).status,200);
assert.equal((await call('create',groupB,{invite:env.ENROLLMENT_CODE})).status,200);
assert.equal(db.prepare('SELECT COUNT(*) AS n FROM push_groups WHERE id=?').get(groupA).n,0,'only hashes stored');
assert.equal((await call('device',groupA,{id:'dev-1',subscription:sub})).status,200);
assert.equal((await call('device',groupB,{id:'dev-2',subscription:sub})).status,409);
assert.equal((await call('device',groupB,{id:'dev-2',subscription:{...sub,endpoint:'https://evil.test'}})).status,400);
const now=Date.now(),due=now-1;
assert.equal((await call('reminder',groupA,{id:'task-1',at:due})).status,200);
assert.equal((await call('state',groupB)).body.reminders.length,0);
assert.equal((await call('cancel',groupB,{id:'task-1',at:due})).status,200);
assert.equal((await call('state',groupA)).body.reminders.length,1);
assert.equal((await call('cancel',groupA,{id:'task-1',at:due-1})).status,200);
assert.equal((await call('state',groupA)).body.reminders.length,1);
const sent=[];let code=201;
const originalFetch=globalThis.fetch;
globalThis.fetch=async(url,options)=>{assert.equal(url,endpoint);assert.equal(options.redirect,'manual');assert.equal(options.headers['Content-Encoding'],'aes128gcm');sent.push(decrypt(options.body));return new Response(null,{status:code});};
try{
 await runCron(env,now);assert.equal(sent.length,1);assert.deepEqual(sent[0],{kind:'reminder',id:'task-1',at:due});
 await runCron(env,now+60000);assert.equal(sent.length,1,'already sent not repeated');
 assert.equal((await call('cancel',groupA,{id:'task-1',at:due})).status,200);
 assert.equal((await call('reminder',groupA,{id:'task-2',at:due})).status,200);
 code=503;await runCron(env,now);assert.equal(sent.length,2);
 await runCron(env,now+60000);assert.equal(sent.length,2,'lease/backoff avoids repeat');
 code=201;await runCron(env,now+180000);assert.equal(sent.length,3,'temporary push failures retried');
 assert.equal((await call('test',groupA,{id:'dev-1'})).status,200);
 assert.equal(sent.at(-1).kind,'test');
 assert.equal((await call('test',groupA,{id:'dev-1'})).status,429);
 db.prepare('UPDATE push_devices SET last_test=0 WHERE device_id=?').run('dev-1');code=302;assert.equal((await call('test',groupA,{id:'dev-1'})).status,502,'redirect response rejected without following');
 assert.equal((await call('reminder',groupA,{id:'task-3',at:due})).status,200);
 code=410;await runCron(env,now);assert.deepEqual((await call('state',groupA)).body.devices,[]);
 assert.equal((await call('delete-group',groupA,{})).status,200);assert.equal((await call('state',groupA)).status,401);
 assert.equal((await call('state',groupB)).status,200);
 assert.equal(db.prepare('SELECT COUNT(*) AS n FROM push_deliveries').get().n,0);
}finally{globalThis.fetch=originalFetch;}
// Public enrollment is disabled until both Turnstile secrets and additive schema exist.
assert.equal((await call('config')).body.enrollment,'invite');
assert.equal((await call('config')).body.pairing,true);
const groupC=randomBytes(32).toString('base64url');
assert.equal((await call('create',groupC,{challenge:'challenge'})).status,503);
env.TURNSTILE_SITE_KEY='test-site-key-123';env.TURNSTILE_SECRET_KEY='test-secret-not-a-real-credential';
assert.equal((await call('config')).body.enrollment,'turnstile');
let frame=await api(new Request('https://worker.example/v1/enroll-frame'),env);assert.equal(frame.status,200);assert.ok(frame.headers.get('Content-Security-Policy').includes('frame-ancestors https://afa-start.github.io'));const frameText=await frame.text();assert.ok(frameText.includes(env.TURNSTILE_SITE_KEY));assert.ok(!frameText.includes(env.TURNSTILE_SECRET_KEY));
let verifiedHost='wrong.example',action='ml_enroll';const redeemed=new Set();
globalThis.fetch=async (url,opt)=>{assert.equal(url,'https://challenges.cloudflare.com/turnstile/v0/siteverify');assert.equal(opt.redirect,'manual');assert.equal(opt.body.get('secret'),env.TURNSTILE_SECRET_KEY);const token=opt.body.get('response');const success=!redeemed.has(token);redeemed.add(token);return new Response(JSON.stringify({success,hostname:verifiedHost,action}),{status:200});};
try{
 assert.equal((await call('create',groupC,{challenge:'wrong-host'})).status,403);
 verifiedHost='meine-listen-push.arne-arnold.workers.dev';action='wrong';assert.equal((await call('create',groupC,{challenge:'wrong-action'})).status,403);
 action='ml_enroll';assert.equal((await call('create',groupC,{challenge:'good'})).status,200);
 assert.equal((await call('create',randomBytes(32).toString('base64url'),{challenge:'good'})).status,403);
 for(let n=0;n<4;n++)assert.equal((await call('create',randomBytes(32).toString('base64url'),{challenge:'ok'+n})).status,200);
 assert.equal((await call('create',randomBytes(32).toString('base64url'),{challenge:'rate-limit'})).status,429);
}finally{globalThis.fetch=originalFetch;}
const pairHash=randomBytes(32).toString('base64url'),iv=randomBytes(12).toString('base64url'),ciphertext=randomBytes(59).toString('base64url');
assert.equal((await call('pair-create',groupC,{hash:pairHash,iv,ciphertext})).status,200);
const row=db.prepare('SELECT * FROM push_pair_codes').get();assert.equal(row.ciphertext,ciphertext);assert.notEqual(row.group_id,groupC);
assert.equal((await call('pair-redeem',null,{hash:randomBytes(32).toString('base64url')})).status,404);
const redeem=await call('pair-redeem',null,{hash:pairHash});assert.equal(redeem.status,200);assert.deepEqual(redeem.body,{iv,ciphertext});assert.equal((await call('pair-redeem',null,{hash:pairHash})).status,404);
await call('pair-create',groupC,{hash:pairHash,iv,ciphertext});db.prepare('UPDATE push_pair_codes SET expires_at=0').run();assert.equal((await call('pair-redeem',null,{hash:pairHash})).status,404);
assert.equal((await call('delete-group',groupC,{})).status,200);assert.equal(db.prepare('SELECT COUNT(*) AS n FROM push_pair_codes').get().n,0);
console.log('Turnstile verification, quota, encrypted one-time pairing, expiry and deletion OK');
console.log('Web Push: RFC payload, signature, origin/endpoint validation, group isolation, SQLite, cancellation, delivery lease, retry and deletion OK');
