/* MIT: deterministische Zusammenführung, unabhängig von OneDrive. */
(function(root){
'use strict';
const own=(o,k)=>Object.hasOwn(o,k), safeId=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,120}$/.test(x)&&!Object.hasOwn(Object.prototype,x)&&x!=='prototype';
const fields={list:['name','color','icon'],task:['title','list','done','star','day','created'],photo:['value']};
const palette=['blue','purple','green','pink','orange','gray'];
const allowed=(kind,k,v)=>k==='deleted'?v===true:kind==='list'? (k==='name'?typeof v==='string'&&v.length<=100:k==='color'?palette.includes(v):k==='icon'?v==='list':false):kind==='task'?(k==='title'?typeof v==='string'&&v.length<=500:k==='list'?safeId(v):['done','star'].includes(k)?typeof v==='boolean':k==='day'?v===null||typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v):k==='created'?Number.isFinite(v):false):kind==='photo'&&k==='value'&&(v===null||typeof v==='string'&&v.length<=350000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(v));
function validate(op){return Array.isArray(op)&&op.length===6&&own(fields,op[0])&&safeId(op[1])&&typeof op[2]==='string'&&allowed(op[0],op[2],op[3])&&Number.isSafeInteger(op[4])&&op[4]>0&&safeId(op[5])&&!(op[0]==='list'&&['day','important','inbox','search'].includes(op[1]));}
const key=op=>op.slice(0,3).join(':');
function merge(map,ops){let max=0;for(const op of ops){if(!validate(op))throw Error('Ungültige Änderungsdatei');const k=key(op),old=map[k];max=Math.max(max,op[4]);if(!old||op[4]>old[4]||op[4]===old[4]&&op[5]>old[5])map[k]=op;}return max;}
function snapshot(s){let m={};for(const [kind,rows] of [['list',s.lists],['task',s.tasks]])for(const r of rows)for(const k of fields[kind])if(own(r,k))m[[kind,r.id,k].join(':')]=r[k];for(const [id,v] of Object.entries(s.backgrounds||{}))m['photo:'+id+':value']=v;return m;}
function diff(before,after,clock,device){const a=snapshot(before),b=snapshot(after),out=[],deleted=new Set();for(const k of Object.keys(a)){if(own(b,k))continue;const [kind,id,field]=k.split(':');if(kind==='photo')out.push([kind,id,field,null,++clock,device]);else if(!Object.keys(b).some(x=>x.startsWith(kind+':'+id+':'))&&!deleted.has(kind+':'+id)){deleted.add(kind+':'+id);out.push([kind,id,'deleted',true,++clock,device]);}}for(const [k,v] of Object.entries(b))if(!own(a,k)||a[k]!==v)out.push([...k.split(':'),v,++clock,device]);return {ops:out,clock};}
function project(map,local){const lists={},tasks={},backgrounds={},dead=new Set();for(const [kind,id,k,v] of Object.values(map)){if(k==='deleted'){dead.add(kind+':'+id);continue;}if(kind==='photo'){if(v!==null)backgrounds[id]=v;continue;}const dest=kind==='list'?lists:tasks;(dest[id]??={id})[k]=v;}
const ls=Object.values(lists).filter(x=>!dead.has('list:'+x.id)&&fields.list.every(k=>own(x,k))).sort((a,b)=>a.id.localeCompare(b.id));const ids=new Set(ls.map(l=>l.id));const ts=Object.values(tasks).filter(x=>!dead.has('task:'+x.id)&&fields.task.every(k=>own(x,k))&&(x.list==='inbox'||ids.has(x.list)));for(const k of Object.keys(backgrounds))if(!ids.has(k)&&!['day','important','inbox'].includes(k))delete backgrounds[k];return {...local,lists:ls,tasks:ts,backgrounds};}

function moveList(lists,fromId,toId,after=false){
  if(fromId===toId||!lists.some(l=>l.id===fromId)||!lists.some(l=>l.id===toId))return lists.slice();
  const item=lists.find(l=>l.id===fromId),out=lists.filter(l=>l.id!==fromId);
  out.splice(out.findIndex(l=>l.id===toId)+(after?1:0),0,item);return out;
}
function orderLists(lists,ids){
  const rank=new Map(ids.map((id,i)=>[id,i]));
  return lists.slice().sort((a,b)=>(rank.get(a.id)??Infinity)-(rank.get(b.id)??Infinity)||0);
}
function validOrder(o){
  return !!o&&o.version===1&&Number.isSafeInteger(o.clock)&&o.clock>0&&safeId(o.device)&&Array.isArray(o.ids)&&o.ids.length<=20000&&o.ids.every(id=>safeId(id)&&!['day','important','inbox','search'].includes(id))&&new Set(o.ids).size===o.ids.length;
}
function newerOrder(a,b){return !!a&&(!b||a.clock>b.clock||a.clock===b.clock&&a.device>b.device);}
const api={merge,diff,project,validate,key,moveList,orderLists,validOrder,newerOrder};if(typeof module!=='undefined')module.exports=api;else root.ListSyncCore=api;
})(globalThis);
