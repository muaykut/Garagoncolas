import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createValley,rollParpali} from '../server/modules/valley.mjs';
import {createCharacter,calculateStats} from '../server/modules/equipment.mjs';
import {walkable} from '../server/modules/life-system.js';
import {config,bounds} from '../src/valley/life-config.js';
import {createCollision} from '../shared/collision.js';

const json=name=>JSON.parse(readFileSync(new URL('../shared/'+name+'.json',import.meta.url)));
const classes=json('classes'),gear=json('equipment').items,map=json('settlement'),enemies=json('enemies');
const coast=config.pastures.find(p=>p.name==='Kıyı ovası');
const collision=createCollision(map.obstacles,bounds);

test('Halys rerolls Elite stats from base values',()=>{
 const m={kind:'halys',level:3,max:100,power:8};
 for(const roll of [.1,.09,.02,.8]){
  rollParpali(m,roll);
  const elite=roll<.1;
  assert.equal(m.elite,elite);
  assert.equal(m.name,elite?'Elit Kahverengi Kokarca':'Kahverengi Kokarca');
  assert.deepEqual([m.max,m.hp,m.power],elite?[150,150,12]:[100,100,8]);
 }
});

test('Four coastal Halys scouts share chase, death, loot and home respawn rules',async t=>{
 const world={},handlers={};
 let state,step,now=Date.now();
 t.mock.method(Date,'now',()=>now);
 t.mock.method(globalThis,'setInterval',(callback,ms)=>{assert.equal(ms,50);step=callback});
 const join=createValley(world,()=>{},classes,p=>calculateStats(p,classes,gear),{},json('recipes'),gear,map,enemies);
 const profile=createCharacter({id:'coast',name:'Coast',classId:'ranger'},classes,gear);
 function emit(key,value){
  if(key==='game:error')assert.fail(value);
  if(key==='state_snapshot')state=value;
 }
 join({on:(key,fn)=>handlers[key]=fn,emit,volatile:{emit}},profile);
 const p=profile.valley;
 Object.assign(p,{x:coast.x,y:coast.y});
 step();
 const scouts=state.mobs.filter(m=>m.kind==='halys');
 assert.equal(scouts.length,4);
 assert.equal(new Set(scouts.map(m=>m.id)).size,4);
 for(const m of scouts){
  const base=enemies.find(def=>def.id===m.id.replace('halys_','parpali_'));
  assert.ok(base);
  const factor=m.elite?1.5:1;
  assert.deepEqual([m.max,m.power,m.armor,m.level,m.respawnMs],
   [base.maxHp*factor,base.attack*factor,base.armor,base.level,base.respawnMs]);
  assert.ok(walkable(m.home,coast));
  assert.equal(collision.blocked(m.home.x,m.home.y),false);
  assert.ok(Math.hypot(m.home.x-coast.x,m.home.y-coast.y)>config.herdRadius*.6*20);
 }
 const m=scouts[0],initialX=m.x;
 rollParpali(m,.05); // Exercise sight acquisition with a guaranteed level 3 elite.
 Object.assign(p,{x:m.x+75,y:m.y});
 function advance(ms){now+=ms;for(let i=0;i<4;i++)step()}
 advance(200);
 assert.equal(m.aggro,p.id);
 assert.ok(m.x>initialX);
 Object.assign(p,{x:m.x+30,y:m.y});
 m.hp=1;
 p.bag.shard=0;p.gold=100;
 const forced=t.mock.method(Math,'random',()=>0);
 handlers.attack_enemy({skillSlot:'knife',target:m.id});
 forced.mock.restore();
 assert.equal(m.hp,0);
 assert.equal(m.aggro,null);
 assert.equal(m.respawnAt-now,m.respawnMs);
 assert.equal(world.groundLoot.length,1);
 assert.equal(world.groundLoot[0].expiresAt-world.groundLoot[0].createdAt,45000);
 assert.equal(world.groundLoot[0].monsterType,m.name);
 assert.ok(world.groundLoot[0].gold>0);
 const drop=world.groundLoot[0],shard=drop.items.find(e=>e.itemId==='shard');
 assert.ok(shard&&drop.items.some(e=>e.gear));
 assert.equal(p.bag.shard,0);
 await handlers.loot_open({dropId:drop.dropId});
 await handlers.loot_take_item({dropId:drop.dropId,entryId:shard.entryId});
 assert.equal(p.bag.shard,1);
 handlers.valley_action({type:'upgrade'});
 assert.equal(p.bag.shard,0);assert.equal(p.up,1);assert.equal(p.gold,50);
 assert.equal(p.gear.find(g=>g.id===p.equipped).up,1);
 Object.assign(p,{x:coast.x,y:coast.y});
 advance(200);
 assert.ok(state.fallenIds.includes(m.id));
 assert.ok(!state.mobs.some(q=>q.id===m.id));
 advance(m.respawnMs-201);
 assert.ok(!state.mobs.some(q=>q.id===m.id));
 advance(1);
 const revived=state.mobs.filter(q=>q.id===m.id);
 assert.equal(revived.length,1);
 assert.equal(m.hp,m.max);
 assert.deepEqual({x:m.x,y:m.y},m.home);
 assert.equal(m.kind,'halys');
 assert.equal(m.damageEvent,null);
 assert.equal(state.mobs.filter(q=>q.kind==='halys').length,4);
 Object.assign(p,{x:360,y:360});
 Object.assign(p.bag,{green_wood:1,lambMeat:1});
 t.mock.method(Math,'random',()=>0);
 handlers['craft:make']('grilledChop');
 assert.equal(p.bag.shard,1);assert.equal(p.bag.grilledChop,1);
});
