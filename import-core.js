/* MIT: validated import with additive merge and optional replacement. */
(function(root){
'use strict';
function prepareImport(current, incoming, mode="merge", journal={}) {
  const has=(o,k)=>Object.hasOwn(o,k);
  const object=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
  const safeId=x=>typeof x==="string"&&/^[a-zA-Z0-9_-]{1,120}$/.test(x)&&!has(Object.prototype,x)&&x!=="prototype";
  const built=["day","important","inbox","search"], colors=["blue","purple","green","pink","orange","gray"];
  const str=(s,max)=>typeof s==="string"&&s.length<=max;
  const fail=()=>{throw Error("Ungültige Listen- oder Aufgabendaten.");};
  if(!object(incoming)||!Array.isArray(incoming.lists)||!Array.isArray(incoming.tasks)||!["auto","light","dark"].includes(incoming.theme)||!["new","old","alpha"].includes(incoming.sort))fail();
  const li=new Set(), ti=new Set();
  const lists=incoming.lists.map(l=>{
    if(!object(l)||!safeId(l.id)||built.includes(l.id)||li.has(l.id)||!str(l.name,100)||!colors.includes(l.color)||(has(l,"icon")&&l.icon!=="list"))fail();
    li.add(l.id);return {id:l.id,name:l.name,color:l.color,icon:"list"};
  });
  const tasks=incoming.tasks.map(t=>{
    if(!object(t)||!safeId(t.id)||ti.has(t.id)||!str(t.title,500)||!(t.list==="inbox"||li.has(t.list))||typeof t.done!=="boolean"||typeof t.star!=="boolean"||!Number.isFinite(t.created)||!(t.day===null||typeof t.day==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(t.day)))fail();
    ti.add(t.id);return {id:t.id,title:t.title,list:t.list,done:t.done,star:t.star,day:t.day,created:t.created};
  });
  const backgrounds={};
  if(has(incoming,"backgrounds")){
    if(!object(incoming.backgrounds))fail();
    for(const [id,p] of Object.entries(incoming.backgrounds)){
      if(!(li.has(id)||["day","important","inbox"].includes(id))||typeof p!=="string"||p.length>350000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(p))fail();
      backgrounds[id]=p;
    }
  }
  const dead=(kind,id)=>has(journal,kind+":"+id+":deleted");
  if(mode==="replace"){
    if(lists.some(l=>dead("list",l.id))||tasks.some(t=>dead("task",t.id)))throw Error("Dieser Export enthält bereits synchronisiert gelöschte IDs. Bitte Zusammenführen wählen; gelöschte Einträge lassen sich so nicht wiederherstellen.");
    return {state:{lists,tasks,backgrounds,theme:incoming.theme,sort:incoming.sort},addedLists:lists.length,addedTasks:tasks.length,skippedLists:0,skippedTasks:0};
  }
  if(mode!=="merge")fail();
  const oldLists=new Set(current.lists.map(l=>l.id)), oldTasks=new Set(current.tasks.map(t=>t.id));
  const addLists=lists.filter(l=>!oldLists.has(l.id)&&!dead("list",l.id));
  const addedListIds=new Set(addLists.map(l=>l.id)), allowed=new Set([...oldLists,...addedListIds,"inbox"]);
  const addTasks=tasks.filter(t=>!oldTasks.has(t.id)&&!dead("task",t.id)&&allowed.has(t.list)&&!dead("list",t.list));
  const mergedPhotos={...current.backgrounds};
  for(const [id,p] of Object.entries(backgrounds))if(addedListIds.has(id))mergedPhotos[id]=p;
  return {state:{...current,lists:[...current.lists,...addLists],tasks:[...current.tasks,...addTasks],backgrounds:mergedPhotos},addedLists:addLists.length,addedTasks:addTasks.length,skippedLists:lists.length-addLists.length,skippedTasks:tasks.length-addTasks.length};
}
if(typeof module!=='undefined')module.exports={prepareImport};else root.ListImport={prepareImport};
})(globalThis);
