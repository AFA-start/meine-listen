const {prepareImport}=require('./import-core.js');
function runImportTests(prepareImport) {
  function check(v,msg){if(!v)throw Error(msg);}
  const empty={lists:[],tasks:[],backgrounds:{},theme:"dark",sort:"old"};
  const list={id:"ms-list-one",name:"Redaktion",color:"blue",icon:"list"}, task={id:"ms-task-one",title:"Artikel",list:list.id,done:false,star:true,day:null,created:123};
  const source={...empty,theme:"auto",sort:"new",lists:[list],tasks:[task],backgrounds:{}};
  const existing={...empty,lists:[{...list,name:"Meine Redaktion"}],tasks:[{...task,title:"Bearbeitet",done:true}]};
  const first=prepareImport(empty,source);
  check(first.addedTasks===1&&first.addedLists===1,"first import");
  check(first.state.theme==="dark"&&first.state.sort==="old","local preferences preserved");
  const second=prepareImport(first.state,source);
  check(second.addedTasks===0&&second.addedLists===0&&second.state.tasks.length===1,"repeat import");
  const edits=prepareImport(existing,source);
  check(edits.state.tasks[0].done&&edits.state.tasks[0].title==="Bearbeitet"&&edits.state.lists[0].name==="Meine Redaktion","local edits preserved");
  const extra={...source,tasks:[task,{...task,id:"ms-task-two",list:"inbox"}]};
  check(prepareImport(existing,extra).state.tasks.length===2,"new and inbox tasks");
  const dead={"list:ms-list-one:deleted":true};
  check(prepareImport(empty,source,"merge",dead).addedTasks===0,"deleted list not recreated");
  check(prepareImport(empty,source,"merge",{"task:ms-task-one:deleted":true}).addedTasks===0,"deleted task not recreated");
  check(prepareImport(existing,source,"replace").state.tasks[0].done===false,"replace explicit");
  let blocked=0;for(const x of [{...source,tasks:[task,task]},{...source,tasks:[{...task,list:"missing"}]},{...source,lists:[{...list,id:"__proto__"}]}]){try{prepareImport(empty,x)}catch{blocked++}}
  check(blocked===3,"invalid data rejected");
  return "9 import checks passed";
}
console.log(runImportTests(prepareImport));
