import assert from 'node:assert/strict';
import {LifeSkillSystem,initLife,quality,roll,registry} from '../server/modules/life-system.js';
import {fishing as F,catches,phase,needle} from '../shared/fishing.js';
import {prices,trader} from '../src/valley/life-config.js';
import {fishingSpot} from '../src/valley/world-geometry.js';
import {FishingRig} from '../src/valley/fishing.js';
import {Scene} from 'three';
const life=new LifeSkillSystem(()=>0,()=>{});
const p={x:1300,y:75,id:'old',zone:'findikli',hp:100,bag:{},gold:0};
initLife(p);initLife(p);
assert.equal(p.fishingRank,'Acemi');assert.equal(p.fishingLevel,1);assert.equal(p.fishingXP,0);
assert.equal(p.rodDurability,100);
p.bag.basic_fishing_rod=1;p.storage={bag:{basic_fishing_rod:1,lambMeat:3}};
initLife(p);
assert.deepEqual(p.bag,{});assert.deepEqual(p.storage.bag,{lambMeat:3});
assert(!fishingSpot({...p,y:195},Math.PI));
assert(!fishingSpot({...p,y:100},Math.PI));
for(const y of [75,45,20]){
 const spot=fishingSpot({...p,y},Math.PI);
 assert(spot&&y-spot.y===110);
}
assert(!fishingSpot({...p,y:45},0));
assert(life.cast(p,0,0).error);assert(!fishingSpot({...p,x:360,y:360},Math.PI));
let seed=123;
const random=()=>((seed=seed*16807%2147483647)/2147483647);
for(const q of ['good','perfect']){
 assert(Math.abs(catches.reduce((s,[,v])=>s+v[q],0)-1)<1e-10);
 const n={};
 for(let i=0;i<50000;i++){const k=roll(q,random);n[k]=(n[k]||0)+1}
 for(const [k,v] of catches)assert(Math.abs(n[k]/50000-v[q])<.01);
 console.log(q,n);
}
assert.equal(roll('miss',()=>assert.fail()),'nothing');
function begin(){life.cast(p,Math.PI,1000);return life.fishing.get(p.id)}
const s=begin(),at=u=>s.reel+u/s.barSpeed;
assert.equal(phase(s,s.land),'Waiting');assert.equal(phase(s,s.biteTime),'Biting');
assert.equal(phase(s,s.reel),'Reeling');
assert.equal(quality(s,s.reel-1),'miss');assert(Math.abs(needle(s,at(1))-1)<1e-12);assert(Math.abs(needle(s,at(2)))<1e-12);
assert(s.biteTime-s.land>=10000&&s.biteTime-s.land<=60000);
for(const pass of [1,3,11,101]){
 const center=(s.perfectStart+s.perfectEnd)/2;
 assert.equal(quality(s,at(pass+1-center)),'perfect');
 assert.equal(quality(s,at(pass+1-s.zoneEnd+.01)),'good');
}
for(const [u,q] of [[s.zoneStart-.001,'miss'],[s.zoneStart+.001,'good'],[s.perfectStart+.001,'perfect'],[s.perfectEnd+.001,'perfect'],[s.zoneEnd+.07,'miss']])assert.equal(quality(s,at(u)),q);
const scene=new Scene(),rig=new FishingRig(scene);
for(const t of [s.castTime,s.land,s.biteTime+120,s.reel+100])rig.update({angle:Math.PI,a:35,b:-8.25,h:.5},s,t);
assert(rig.float.position.y<F.seaLevel);rig.dispose();assert.equal(scene.children.length,0);
life.cancel(p);life.pull(p,s.id,at(s.perfectStart+.01));assert.equal(p.rodDurability,100);assert.equal(p.fishingXP,0);
const oldRandom=Math.random;
for(const [item,r,price,xp] of [['sudak_fish',.1,20,25],['clam',.3,10,15],['seaweed',.6,3,8],['nothing',.95,0,2]]){
 const c=begin(),t=c.reel+(c.perfectStart+.03)/c.barSpeed;
 Math.random=()=>r;
 try{life.pull(p,c.id,t);life.pull(p,c.id,t)}finally{Math.random=oldRandom}
 assert.equal(c.result.xp,xp);assert.equal(c.result.item,item);
 if(price){
  assert.equal(p.bag[item],1);assert.equal(prices[item],price);
  p.x=trader.x;p.y=trader.y;
  const gold=p.gold;life.trade(p,{type:'sellLife',slotIndex:0,quantity:1},t,[{slotIndex:0,key:'i:'+item,qty:1}]);
  assert.equal(p.gold-gold,price);p.x=1300;p.y=75;
 }else assert(!('nothing' in p.bag));
 life.step([p],t+600,.05);
}
assert.equal(p.fishingLevel,2);assert.equal(p.fishingXP,0);
const late=begin();life.step([p],late.reel+120000,.05);assert.equal(late.result,undefined);
life.pull(p,late.id,late.reel+(60+late.perfectStart+.01)/late.barSpeed);
assert.equal(late.result.q,'perfect');
life.cancel(p);begin();p.hp--;life.step([p],2000,.05);assert(!life.fishing.has(p.id));
for(let i=0;i<100;i++){
 registry.Gathering.Butchering(p,life.stats(p));
 assert.equal(p.bag.rawhide||0,Math.floor(p.bag.lambMeat/2));
}
assert.equal(p.rodDurability,95);
p.rodDurability=0;
assert.match(life.cast(p,Math.PI,9999).error,/onar/);
Object.assign(p,{x:trader.x,y:trader.y,gold:10,axeDurability:100,toolDurability:100});
life.trade(p,{type:'repairTools'},9999);assert.equal(p.rodDurability,100);
const saved=JSON.parse(JSON.stringify(p));initLife(saved);
assert.equal(saved.fishingLevel,2);assert(saved.catchesById.clam>=1);
console.log('OK fishing, trade, save, hide ratio');
