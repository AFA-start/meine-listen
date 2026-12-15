const assert=require('node:assert/strict'),c=require('./sync-core.js');
const empty={lists:[],tasks:[],backgrounds:{},theme:'auto',sort:'new'};
const initial={...empty,lists:[{id:'L',name:'Test',color:'blue',icon:'list'}],tasks:[{id:'T',title:'Test',list:'L',done:false,star:false,day:null,created:123}]};
let d=c.diff(empty,initial,0,'A'),base={};c.merge(base,d.ops);assert.deepEqual(c.project(base,empty),initial);
const a=structuredClone(initial),b=structuredClone(initial);a.tasks[0].done=true;b.tasks[0].title='Neu';const da=c.diff(initial,a,d.clock,'A'),db=c.diff(initial,b,d.clock,'B');const m=structuredClone(base),n=structuredClone(base);c.merge(m,da.ops);c.merge(m,db.ops);c.merge(n,db.ops);c.merge(n,da.ops);assert.deepEqual(c.project(m,empty),c.project(n,empty));assert.equal(c.project(m,empty).tasks[0].done,true);assert.equal(c.project(m,empty).tasks[0].title,'Neu');
const gone={...initial,tasks:[]};c.merge(m,c.diff(initial,gone,d.clock,'C').ops);c.merge(m,db.ops);assert.equal(c.project(m,empty).tasks.length,0);assert.equal(c.validate(['task','__proto__','title','bad',1,'A']),false);console.log('Merge, unabhängige Änderungen, Löschung, Validierung: OK');
