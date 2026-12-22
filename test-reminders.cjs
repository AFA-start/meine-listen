/* MIT: simulated reminder client state/queue test; no user credentials or external network. */
'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),crypto=require('node:crypto').webcrypto;
const code=fs.readFileSync('reminders.js','utf8'),key='ml-push-v1';
const data=new Map(),localStorage={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)};
const groups=new Map(),pairs=new Map(),calls=[];let tasks=[{id:'one',done:false}],online=true,changed=0;
const ctx=vm.createContext({location:{origin:'https://afa-start.github.io',pathname:'/meine-listen/index.html'},isSecureContext:true,localStorage,crypto,btoa,atob,Uint8Array,TextEncoder,TextDecoder,AbortController,URL,Date,Notification:undefined,navigator:{get onLine(){return online;}},document:{hidden:false,addEventListener(){}},window:{addEventListener(){}},setTimeout,clearTimeout,setInterval(){},fetch:async(url,opt)=>{
 const token=opt.headers.Authorization?.slice(7),path=url.split('/').at(-1),v=opt.body?JSON.parse(opt.body):null;calls.push({path,token,v});const response=(status,j)=>({status,ok:status<300,json:async()=>j});
 if(path==='config'){const pub=new Uint8Array(65);pub[0]=4;return response(200,{version:1,publicKey:btoa(String.fromCharCode(...pub)).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_'),pairing:true,enrollment:'turnstile'});}
 if(path==='pair-redeem'){const p=pairs.get(v.hash);if(!p)return response(404,{error:'bad code'});pairs.delete(v.hash);return response(200,p);}
 if(path==='create'){if(v.invite!=='valid'&&v.challenge!=='valid-challenge')return response(403,{error:'bad invite'});groups.set(token,{});return response(200,{reminders:[],devices:[]});}
 const g=groups.get(token);if(!g)return response(401,{error:'unknown group'});
 if(path==='pair-create'){pairs.set(v.hash,{iv:v.iv,ciphertext:v.ciphertext});return response(200,{expires:Date.now()+600000});}
 if(path==='state')return response(200,{reminders:Object.entries(g).map(([id,at])=>({id,at})),devices:[]});
 if(path==='reminder'){g[v.id]=v.at;return response(200,v);}
 if(path==='cancel'){if(g[v.id]===v.at)delete g[v.id];return response(200,{ok:true});}
 if(path==='unsubscribe')return response(200,{ok:true});
 throw Error(path);
}});
vm.runInContext(code,ctx);
const make=()=>ctx.ListReminder.create({getTasks:()=>tasks,canSync:()=>true,onChange:()=>changed++});
(async()=>{
 const a=make();await assert.rejects(a.createGroup('bad'),/bad invite/);assert.equal(a.info().connected,false);
 await a.createGroup('valid');const token=a.getCode(),due=Date.now()+3600000;
 assert.equal(token.length,43);await a.setReminder('one',due);assert.equal(a.at('one'),due);
 await assert.rejects(a.setReminder('unknown',due),/nicht offen/);
 // Offline completion queues cancellation without claiming it was sent.
 online=false;tasks[0].done=true;a.tasksChanged();await a.refresh();assert.equal(groups.get(token).one,due);
 assert.equal(JSON.parse(localStorage.getItem(key)).pending.one,due);
 // After restart, pending cancellation survives and drains when online.
 const b=make();online=true;await b.refresh();assert.equal(groups.get(token).one,undefined);
 // Other device may schedule a task whose Dropbox data has not arrived locally.
 groups.get(token).remote=due;await b.refresh();assert.equal(b.at('remote'),due);
 assert.equal(groups.get(token).remote,due);
 tasks.push({id:'remote',done:false});b.tasksChanged();tasks=tasks.filter(t=>t.id!=='remote');b.tasksChanged();await b.refresh();assert.equal(groups.get(token).remote,undefined);
 tasks=[{id:'one',done:false}];online=false;await assert.rejects(b.setReminder('one',due),/Internetverbindung/);assert.equal(b.at('one'),null);online=true;
 await b.setReminder('one',due);await b.cancelReminder('one');assert.equal(b.at('one'),null);
 await b.leave();assert.equal(localStorage.getItem(key),null);
 const c=make();await c.joinGroup(token);assert.equal(c.info().connected,true);assert.ok(changed>0);
 await c.prepare();assert.equal(c.info().enrollment,'turnstile');
 const pair=await c.makePairCode();assert.equal(pair.code.length,16);assert.ok(!JSON.stringify([...pairs]).includes(token));assert.ok(!JSON.stringify(calls.at(-1)).includes(pair.code));
 localStorage.removeItem(key);const paired=make();await paired.prepare();await paired.joinCode(pair.code);assert.equal(paired.getCode(),token);
 localStorage.removeItem(key);const replay=make();await replay.prepare();await assert.rejects(replay.joinCode(pair.code),/bad code/);assert.equal(replay.info().connected,false);
 await replay.createPublicGroup('valid-challenge');assert.equal(replay.info().connected,true);assert.notEqual(replay.getCode(),token);
 console.log('Reminder client: invite, pairing, offline cancellation/restart, unknown task safety, server confirmation OK');
})().catch(e=>{console.error(e);process.exitCode=1;});
