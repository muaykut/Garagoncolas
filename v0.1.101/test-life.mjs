import assert from 'node:assert/strict';
import {LifeSkillSystem,initLife,walkable} from './life-system.js';
import {config as C} from './life-config.js';
import {Mesh,lamb} from './world-geometry.js';
let fits=true,saves=0,t=Date.now();
const sys=new LifeSkillSystem(()=>fits,()=>0,()=>saves++);
const p={id:1,hp:100,zone:'findikli',bag:{}};
initLife(p);
const other={...p,id:2,bag:{}};
assert.equal(sys.lambs.length,C.spawnCount*C.pastures.length);
const states=new Set();
for(let i=0;i<400;i++){
 t+=100;sys.step([p],t,.1);
 for(const m of sys.lambs){
  assert(walkable(m,m.home));assert.equal(m.hp,8);states.add(m.state);
 }
}
for(const state of ['Idle','Wander','Graze','Flee','Dead']){
 if(!['Dead','Flee'].includes(state))assert(states.has(state));
 const mesh=new Mesh();lamb(mesh,{phase:1,state},false);assert(mesh.v.length&&mesh.v.every(Number.isFinite));
}
const m=sys.lambs[0],at=q=>{q.x=m.x-10;q.y=m.y};
at(p);at(other);
sys.strike(p,m,4,t);assert.equal(m.state,'Flee');assert.equal(m.hp,4);
const old=m.x;t+=100;sys.step([p],t,.1);t+=450;sys.step([p],t,.45);
assert.notEqual(m.x,old);at(p);at(other);
sys.strike(p,m,4,t);assert.equal(m.state,'Dead');assert.deepEqual(p.bag,{});
const token=m.token;
p.toolDurability=0;assert.equal(sys.check(p,m),'Kasap Bıçağı gerekli');p.toolDurability=100;
p.currentEnergy=0;assert.equal(sys.check(p,m),'Yetersiz enerji');p.currentEnergy=30;
fits=false;assert.equal(sys.check(p,m),'Envanterde yer yok');fits=true;
sys.start(p,token,t);assert(sys.start(other,token,t).error);
p.x++;sys.step([p],t+=300,0);assert(!m.owner);
sys.start(p,token,t);p.hp--;sys.step([p],t+=300,0);assert(!m.owner);
sys.start(p,token,t);fits=false;sys.step([p],t+=2100,0);fits=true;
assert(!m.owner);assert.equal(p.currentEnergy,30);assert.equal(p.toolDurability,100);
t=m.until-20;sys.start(p,token,t);sys.start(p,token,t+10);
sys.step([p],t+=1100,0);assert.equal(m.state,'Dead');assert(m.owner);
sys.step([p],t+=901,0);
assert.equal(saves,1);assert(m.isHarvested);assert.equal(p.currentEnergy,29);assert.equal(p.toolDurability,99);
assert(p.bag.lambMeat>=1);assert(sys.start(p,token,t).error);
sys.step([],t+=89999,0);assert.equal(m.state,'Hidden');
sys.step([],t+=1,0);assert.equal(m.hp,8);assert.notEqual(m.token,token);
at(p);sys.strike(p,m,20,t);sys.start(p,m.token,t);sys.step([p],t+=2001,0);
assert.equal(p.gatheringLevel,2);assert.equal(p.butcheredCount,2);assert.equal(sys.stats(p).mastery,5);
const q=JSON.parse(JSON.stringify(p));initLife(q);assert.deepEqual(p,q);
const untouched=sys.lambs[1];sys.strike(p,untouched,20,t);
sys.step([],t+=60001,0);assert.equal(untouched.state,'Fade');
sys.step([],t+=500,0);sys.step([],t+=90000,0);assert.equal(untouched.hp,8);
console.log('Sürü, hareket, hasar, süre, kilit, iptal, ganimet, yeniden doğma ve seviye testleri geçti.');
