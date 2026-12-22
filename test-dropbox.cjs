/* MIT: simulated OAuth and Dropbox API regression tests; never uses real credentials. */
'use strict';
const assert=require('node:assert/strict'), vm=require('node:vm'), fs=require('node:fs'), crypto=require('node:crypto').webcrypto;
const code=fs.readFileSync('dropbox.js','utf8'), core=fs.readFileSync('sync-core.js','utf8');
const client='test-app-key', account='dbid:test', savedKey='ml-db-refresh-v1', authKey='ml-db-auth-v1', pkceKey='ml-db-pkce-v1';
const storage=()=>{const data=new Map();return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)}};
const response=(status,j)=>({status,ok:status>=200&&status<300,json:async()=>j});
const grant=()=>({access_token:'access-for-test',refresh_token:'refresh-for-test',account_id:account,expires_in:14400});
let now=Date.now();
class Clock extends Date{static now(){return now;}}
function app({local=storage(),session=storage(),search='',online=true,meta,reply,persistHook}={}){
 let state={lists:[],tasks:[],backgrounds:{},theme:'auto',sort:'new'};
 let savedMeta=meta??null,status='',assigned='',calls=[];
 const location={origin:'https://example.test',pathname:'/index.html',protocol:'https:',search,assign:v=>assigned=v};
 const ctx=vm.createContext({location,history:{replaceState(){}},isSecureContext:true,localStorage:local,sessionStorage:session,crypto,URLSearchParams,TextEncoder,Uint8Array,btoa,Date:Clock,navigator:{onLine:online},window:{addEventListener(){}},document:{hidden:false,addEventListener(){}},setInterval(){},setTimeout(){},clearTimeout(){},
 fetch:async(url,options)=>{calls.push({url,options});if(reply){const r=await reply(url,options);if(r)return r;}if(url.endsWith('/oauth2/token')){const params=options.body;assert.equal(params.get('client_id'),client);assert.equal(params.has('client_secret'),false);if(params.get('grant_type')==='authorization_code')return response(200,grant());assert.equal(params.get('grant_type'),'refresh_token');assert.equal(params.get('refresh_token'),'refresh-for-test');const j=grant();delete j.refresh_token;delete j.account_id;return response(200,j);}if(url.endsWith('/files/list_folder'))return response(200,{entries:[],has_more:false});throw Error('Unexpected mocked request: '+url);}});
 vm.runInContext(core,ctx);vm.runInContext(code,ctx);
 const adapter={load:()=>savedMeta,get:()=>state,valid:()=>true,canApply:()=>true,persist:(s,m)=>{state=s;savedMeta=m;return persistHook?.(s,m);},apply:s=>{state=s;},status:s=>status=s};
 const sync=ctx.createDropboxSync(adapter);
 return {sync,local,session,calls,ctx,get status(){return status;},get assigned(){return assigned;},get meta(){return savedMeta;},get state(){return state;}};
}
(async()=>{
 // Existing account stays bound. Upgrade requires one fresh authorization.
 const local=storage(),session=storage();local.setItem('ml-db-client-v1',client);
 const a=app({local,session});await a.sync.start();await a.sync.login(client,true);
 const auth=new URL(a.assigned);assert.equal(auth.searchParams.get('token_access_type'),'offline');assert.equal(auth.searchParams.get('code_challenge_method'),'S256');
 const nonce=auth.searchParams.get('state'), b=app({local,session,search:'?code=test-code&state='+nonce});
 await b.sync.start();assert.match(b.status,/^Dropbox · /);assert.ok(local.getItem(savedKey));assert.equal(session.getItem(authKey),null);assert.equal(session.getItem(pkceKey),null);
 assert.equal(JSON.stringify(b.meta).includes('refresh-for-test'),false);assert.equal(JSON.stringify(b.state).includes('refresh-for-test'),false);
 // New session = app/browser restart. No stored access token; refresh works.
 const c=app({local,meta:b.meta});await c.sync.start();assert.match(c.status,/^Dropbox · /);assert.equal(c.calls[0].options.body.get('grant_type'),'refresh_token');
 now+=14401*1000;await c.sync.sync();assert.equal(c.calls.filter(x=>x.url.endsWith('/oauth2/token')).length,2);
 // A 401 is retried once with a fresh access token.
 let requests=0;const d=app({local,meta:b.meta,reply:(url)=>url.endsWith('/files/list_folder')&&++requests===1?response(401,{}):null});
 await d.sync.start();assert.match(d.status,/^Dropbox · /);assert.equal(requests,2);assert.equal(d.calls.filter(x=>x.url.endsWith('/oauth2/token')).length,2);
 // Offline/retry: retain grant after network and server errors.
 const e=app({local,meta:b.meta,online:false});await e.sync.start();assert.match(e.status,/offline/);assert.equal(e.calls.length,0);e.ctx.navigator.onLine=true;await e.sync.sync();assert.match(e.status,/^Dropbox · /);
 let fail=true;const f=app({local,meta:b.meta,reply:url=>url.endsWith('/oauth2/token')&&fail?response(503,{}):null});
 await f.sync.start();assert.match(f.status,/503/);assert.ok(local.getItem(savedKey));fail=false;await f.sync.sync();assert.match(f.status,/^Dropbox · /);
 const g=app({local,meta:b.meta,reply:url=>url.endsWith('/oauth2/token')?response(400,{error:'invalid_grant'}):null});
 await g.sync.start();assert.match(g.status,/erneut anmelden/);assert.equal(local.getItem(savedKey),null);assert.equal(JSON.stringify(g.meta),JSON.stringify(b.meta));
 // Do not save an authorization for a different account.
 const h=app({local,session,meta:b.meta});await h.sync.start();await h.sync.login(client,true);
 const i=app({local,session,meta:b.meta,search:'?code=test-code&state='+new URL(h.assigned).searchParams.get('state'),reply:url=>url.endsWith('/oauth2/token')?response(200,{...grant(),account_id:'dbid:other'}):null});
 await i.sync.start();assert.match(i.status,/Anderes Konto/);assert.equal(local.getItem(savedKey),null);assert.equal(i.calls.length,1);
 // Session-only opt-out: no persistent credentials, disconnect clears both stores.
 const j=app({local,session,meta:b.meta});await j.sync.start();await j.sync.login(client,false);assert.equal(new URL(j.assigned).searchParams.get('token_access_type'),'online');
 const k=app({local,session,meta:b.meta,search:'?code=test-code&state='+new URL(j.assigned).searchParams.get('state')});
 await k.sync.start();assert.match(k.status,/^Dropbox · /);assert.equal(local.getItem(savedKey),null);assert.ok(session.getItem(authKey));assert.equal(k.sync.remember,false);k.sync.logout();assert.equal(session.getItem(authKey),null);assert.equal(k.status,'Nicht verbunden');
 local.setItem(savedKey,JSON.stringify({refresh:'refresh-for-test',account,client}));const l=app({local,meta:b.meta});await l.sync.start();l.sync.logout();assert.equal(local.getItem(savedKey),null);
 const m=app({local,meta:b.meta});await m.sync.start();assert.equal(m.status,'Nicht verbunden');assert.equal(m.calls.length,0);
 // Asynchronous local data storage: never upload until a durable write succeeds.
 local.setItem(savedKey,JSON.stringify({refresh:'refresh-for-test',account,client}));
 const pending={...b.meta,map:{'task:test-task:title':['task','test-task','title','test',1,'seed']},pending:['task:test-task:title'],clock:1};
 let failWrite=true,uploads=0;
 const n=app({local,meta:pending,persistHook:async()=>{if(failWrite)throw Object.assign(Error('quota'),{name:'QuotaExceededError'});},reply:url=>url.endsWith('/files/upload')?(uploads++,response(200,{})):null});
 await n.sync.start();assert.match(n.status,/Browserspeicher voll/);assert.equal(uploads,0);assert.equal(n.meta.pending.length,1);
 failWrite=false;await n.sync.sync();assert.match(n.status,/^Dropbox · /);assert.equal(uploads,1);assert.equal(n.meta.pending.length,0);
 // Optional private pairing file: create only, no overwrite of a competing group, conditional removal.
 const group='A'.repeat(43),other='B'.repeat(43);let link=null,uploadsPair=0;
 const pairApp=app({local,meta:b.meta,reply:(url,opt)=>{
  if(url.endsWith('/files/download')){assert.equal(JSON.parse(opt.headers['Dropbox-API-Arg']).path,'/ml-reminder-group-v1.json');return link?response(200,{version:1,token:link}):response(409,{error_summary:'path/not_found/'});}
  if(url.endsWith('/files/upload')){const a=JSON.parse(opt.headers['Dropbox-API-Arg']);assert.equal(a.path,'/ml-reminder-group-v1.json');assert.equal(a.mode,'add');uploadsPair++;if(link)return response(409,{error_summary:'path/conflict/file/'});link=JSON.parse(opt.body).token;return response(200,{});}
  if(url.endsWith('/files/get_metadata'))return link?response(200,{'.tag':'file',rev:'testrev'}):response(409,{error_summary:'path/not_found/'});
  if(url.endsWith('/files/delete_v2')){const a=JSON.parse(opt.body);assert.equal(a.path,'/ml-reminder-group-v1.json');assert.equal(a.parent_rev,'testrev');link=null;return response(200,{});}
 }});await pairApp.sync.start();assert.equal(pairApp.sync.connected,true);assert.equal(await pairApp.sync.readReminderLink(),null);await pairApp.sync.saveReminderLink(group);assert.equal(await pairApp.sync.readReminderLink(),group);await pairApp.sync.saveReminderLink(group);await assert.rejects(pairApp.sync.saveReminderLink(other),/andere Erinnerungsgruppe/);assert.equal(link,group);assert.equal(JSON.stringify(pairApp.meta).includes(group),false);assert.equal(JSON.stringify(pairApp.state).includes(group),false);assert.equal(uploadsPair,3);assert.equal(await pairApp.sync.removeReminderLink(),true);assert.equal(await pairApp.sync.readReminderLink(),null);
 console.log('Dropbox OAuth and durable-write regression tests passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
