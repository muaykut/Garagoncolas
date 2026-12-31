import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Scene,PerspectiveCamera} from 'three';
import {createLoot} from '../server/modules/loot.mjs';
import {lootConfig,lootRank,nearestLoot} from '../shared/loot.js';
import {bagLayout} from '../shared/inventory.js';
import {LootEffects} from '../src/valley/loot-effects.js';
import {pos} from '../src/valley/world-geometry.js';

const mob={name:'Parpali',x:750,y:500,z:'findikli'};
const wood={itemId:'green_wood',quantity:3};
const boots={itemId:'b',gear:{id:'b',name:'Nadir Ayakkabı',slot:'boots',up:0},quantity:1};
const helmet={itemId:'a',gear:{id:'a',name:'Kadim Kask',slot:'helmet',up:1},quantity:1};
function setup(config={}){
 const world={};
 const loot=createLoot(world,p=>bagLayout(p,()=>false),()=>{}, {...lootConfig,...config});
 function player(id){
  const p={id,x:750,y:500,zone:mob.z,hp:100,gear:[],bag:{},gold:0};
  const handlers={},messages=[];
  const socket={on:(k,f)=>handlers[k]=f,emit:(...a)=>messages.push(a)};
  loot.bind(socket,p);
  return {p,messages,near:()=>loot.nearby(socket,p,Date.now()),
   open:d=>handlers.loot_open({dropId:d.dropId}),
   take:(d,entryId)=>handlers.loot_take_item({dropId:d.dropId,entryId}),
   all:(d,extra)=>handlers.loot_take_all({dropId:d.dropId,...extra})};
 }
 const a=player('a'),b=player('b');
 const spawn=(items,gold=0,time=Date.now())=>loot.spawn(mob,a.p,items,gold,time);
 return {loot,a,b,spawn,drops:world.groundLoot};
}

test('Boş ganimet, kuzu, arazi, süre ve düşük nadirlik öncelikli temizlik',()=>{
 const {a,spawn,loot,drops}=setup({maxActiveDrops:2});
 const now=Date.now();
 assert.equal(spawn([]),undefined);
 const forbidden=[wood,{itemId:'shard',quantity:2},...['healthPotion','manaPotion','ore','essence','relic','meat','rawhide','stone'].map(itemId=>({itemId,quantity:1})),{...boots,gear:{...boots.gear,slot:'tool'}}];
 assert.equal(spawn(forbidden),undefined);
 const oldSave={groundLoot:[{items:forbidden,gold:0},{items:[...forbidden,helmet],gold:9}]};
 createLoot(oldSave);
 assert.equal(oldSave.groundLoot.length,1);
 assert.deepEqual(oldSave.groundLoot[0].items,[helmet]);
 assert.equal(oldSave.groundLoot[0].gold,9);
 assert.equal(loot.spawn({...mob,kind:'lamb'},a.p,[wood],3,now),undefined);
 const rare=spawn([helmet],0,now);
 const old=spawn([wood],1,now+1);
 const recent=spawn([],2,now+2);
 assert.equal(rare.position.height,pos(mob.x,mob.y)[1]);
 assert.equal(rare.expiresAt-now,45000);
 assert.equal(old.expiresAt-old.createdAt,45000);
 assert.deepEqual(drops,[rare,recent]);
 loot.prune(now+44999);assert.deepEqual(drops,[rare,recent]);
 loot.prune(now+45000);assert.deepEqual(drops,[recent]);
 loot.prune(now+45002);assert.equal(drops.length,0);
});

test('Kilit, mesafe, süre, geçersiz veri ve iki oyuncunun aynı anda alması',async()=>{
 const {a,b,spawn,drops}=setup();
 const d=spawn([boots],10);
 assert.equal(d.ownerLockUntil-d.createdAt,30000);
 assert.equal(b.near()[0].available,false);
 await b.open(d);assert.match(b.messages.at(-1)[1],/başka/);
 await a.open(d);a.p.x+=70;
 await a.all(d);assert.match(a.messages.at(-1)[1],/yaklaş/);
 assert.equal(nearestLoot({me:a.p,drops:a.near(),serverNow:Date.now()}),undefined);
 a.p.x-=70;
 await a.all(d,{gold:999});assert.equal(a.p.gold,0);
 d.ownerLockUntil=Date.now()-1;
 await b.open(d);
 const id=d.items[0].entryId;
 await Promise.all([a.take(d,id),b.take(d,id),a.take(d,id)]);
 assert.deepEqual(a.p.gear,[boots.gear]);assert.deepEqual(b.p.gear,[]);
 assert.equal(a.p.gold,0);
 await Promise.all([a.take(d,d.goldEntryId),b.all(d)]);
 assert.equal(a.p.gold+b.p.gold,10);assert.equal(drops.length,0);
 const expired=spawn([helmet]);await a.open(expired);
 expired.expiresAt=Date.now()-1;
 await a.all(expired);assert.match(a.messages.at(-1)[1],/artık/);
 assert.deepEqual(a.p.gear,[boots.gear]);
});

test('Dolu çantada ekipman yerde kalır, altın alınır ve parlama düşer',async()=>{
 const {a,spawn,drops}=setup({bagSlots:2});
 const d=spawn([helmet,wood,boots],5);
 assert.deepEqual(d.items.map(e=>e.itemId),['a','b']);
 a.p.bag.green_wood=4;
 await a.open(d);
 assert.equal(a.near()[0].rank,5);
 await a.take(d,d.items[0].entryId);
 assert.equal(a.near()[0].rank,2);
 await a.all(d);
 assert.match(a.messages.at(-1)[1],/yer yok/);
 assert.equal(a.p.gold,5);assert.equal(a.p.bag.green_wood,4);
 assert.deepEqual(a.p.gear,[helmet.gear]);assert.equal(d.items.length,1);
 assert.equal(d.items[0].itemId,'b');
 await a.all(d);assert.equal(drops.length,1);
 delete a.p.bag.green_wood;
 await a.all(d);assert.deepEqual(a.p.gear,[helmet.gear,boots.gear]);assert.equal(drops.length,0);
 assert.deepEqual(a.near(),[]);
});

test('Altı efekt, katmanlar, sesler ve Three.js kaynak temizliği',()=>{
 const scene=new Scene(),fx=new LootEffects(scene),camera=new PerspectiveCamera();
 const profiles=lootConfig.profiles;
 assert.deepEqual(profiles.map(p=>p.name),['Sıradan','Seçkin','Nadir','Destansı','Efsanevi','Kadim']);
 assert.equal(new Set(profiles.map(p=>p.color)).size,6);
 assert.deepEqual(profiles.map(p=>p.rings),[0,1,1,1,1,2]);
 assert.deepEqual(profiles.slice(4).map(p=>p.sound),['ember','bell']);
 let count=0,disposed=0;
 for(const [rank,p] of profiles.entries()){
  assert.equal(lootRank([{rarity:p.name}]),rank);
  if(rank>=4)assert.ok(p.height>profiles[rank-1].height&&p.particles>profiles[rank-1].particles);
  fx.sync([{dropId:'a',position:mob,rank}]);fx.update(1000,camera);
  const g=fx.active.get('a');
  assert.equal(!!g.beam,rank>=2);assert.equal(scene.children.length,1);
  assert.equal(g.root.children.at(-1).geometry.attributes.seed.count,p.particles);
  for(const o of g.root.children)for(const resource of [o.material,o.geometry]){
   count++;resource.addEventListener('dispose',()=>disposed++);
  }
 }
 fx.dispose();assert.equal(scene.children.length,0);assert.equal(count,disposed);
});

test('Eski kayıttaki ganimet süresi ilk düşme anından başlar',()=>{
 const now=Date.now();
 const world={groundLoot:[{items:[],gold:1,createdAt:now-46000,expiresAt:now+59000},
  {items:[helmet],gold:0,createdAt:now-10000,expiresAt:now+170000}]};
 createLoot(world);
 assert.equal(world.groundLoot.length,1);
 assert.equal(world.groundLoot[0].expiresAt,now+35000);
});

test('Mana Parçası kayıt, dolu çanta, yığın ve çift toplama',async()=>{
 const {a,spawn,drops}=setup({bagSlots:1});
 const d=spawn([{itemId:'shard',quantity:1}],12);
 const restored=JSON.parse(JSON.stringify({groundLoot:drops}));
 createLoot(restored);
 assert.equal(restored.groundLoot[0].items[0].itemId,'shard');
 a.p.bag={ore:1};await a.open(d);await a.all(d);
 assert.equal(a.p.gold,12);assert.equal(d.items.length,1);
 a.p.bag={shard:3};const id=d.items[0].entryId;
 await Promise.all([a.take(d,id),a.take(d,id)]);
 assert.equal(a.p.bag.shard,4);assert.equal(drops.length,0);
});
