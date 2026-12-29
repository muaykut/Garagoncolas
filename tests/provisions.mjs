import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createValley} from '../server/modules/valley.mjs';
import {createCharacter,calculateStats} from '../server/modules/equipment.mjs';
const json=name=>JSON.parse(readFileSync(new URL('../shared/'+name+'.json',import.meta.url)));
const defs=json('classes'),equipment=json('equipment').items,map=json('settlement'),world={};
assert.deepEqual(map.nodes,[]);
const join=createValley(world,()=>{},defs,p=>calculateStats(p,defs,equipment),{},json('recipes'),equipment,map,json('enemies'));
function connect(id){
 const p=createCharacter({id,name:id,classId:'ranger'},defs,equipment);
 const handlers={},errors=[],socket={on:(k,h)=>handlers[k]=h,emit:(k,v)=>{if(k==='game:error')errors.push(v)},volatile:{emit:(k,v)=>{if(k==='state_snapshot')socket.snapshot=v}}};
 join(socket,p);
 return {p,v:p.valley,handlers,errors,socket};
}
const a=connect('A'),b=connect('B'),gather='resource:gather';

import {trees,trader,logging,prices} from '../src/valley/life-config.js';
import {PARPALI_AIM,floor,multiplier} from '../src/valley/ballistics.js';
import {selectedTarget} from '../src/valley/controls.js';
import {setTimeout as wait} from 'node:timers/promises';
import {grove} from '../src/valley/birch.js';
import {Scene} from 'three';
const scene=new Scene(),forest=grove(scene);
const send=(type,extra={})=>a.handlers.valley_action({type,...extra});
const t=trees[0],bag=a.p.inventory;
const tree=t.id;
logging.duration=220;logging.respawn=700;
send('chop',{tree});assert(a.errors.pop());
for(const c of [a,b])Object.assign(c.v,{x:t.x,y:t.y});
send('chop',{tree});b.handlers.valley_action({type:'chop',tree});assert.match(b.errors.pop(),/başkası/);
send('cancelGather');assert.equal(a.v.axeDurability,100);
send('chop',{tree});send('chop',{tree});await wait(420);
assert.equal(a.v.choppedCount,1);assert.equal(a.v.axeDurability,99);assert(bag.green_wood>=2);
assert.equal(a.v.gatheringXP,18);
forest.update(a.socket.snapshot.me,Date.now());assert.equal(scene.children[0].children[0].visible,false);
send('chop',{tree});assert(a.errors.pop());
const gold=a.p.gold,wood=bag.green_wood;
const slotIndex=a.socket.snapshot.me.inventoryLayout.find(e=>e.key==='i:green_wood').slotIndex;
send('sellLife',{slotIndex,quantity:1});assert(a.errors.pop());assert.equal(a.p.gold,gold);
await wait(760);
forest.update(a.socket.snapshot.me,Date.now());assert(scene.children[0].children[0].visible);forest.dispose();
Object.assign(a.v,{x:trader.x,y:trader.y});
for(const qty of [0,-1,1.5,999,'1']){send('sellLife',{slotIndex,quantity:qty});assert(a.errors.pop())}
send('sellLife',{slotIndex,quantity:1});assert.equal(a.p.gold,gold+prices.green_wood);
send('repairTools');assert.equal(a.v.axeDurability,100);assert.equal(a.p.gold,gold+prices.green_wood-10);
a.handlers['craft:make']('grilledChop');assert(a.errors.pop());
bag.lambMeat=1;
a.handlers['craft:make']('grilledChop');assert.equal(a.v.bag.grilledChop,1);assert.equal(a.v.bag.green_wood,wood-2);
send('eatChop');assert(a.v.mealUntil>Date.now()+599000);assert.equal(a.v.bag.grilledChop,0);
await wait(200);
const m=a.socket.snapshot.mobs.find(t=>t.id==='parpali_scout_01');
assert.equal(selectedTarget({me:{x:700,y:360},mobs:[{x:701,y:370,hp:1,kind:'lamb',id:'l'},{x:1150,y:360,id:'x',hp:1}]},null,true),'x');
let base;
for(const buff of [false,true]){
 Object.assign(a.v,{x:360,y:360,crit:0,hitReady:0,mealUntil:buff?Date.now()+20000:0});
 Object.assign(m,{elite:buff,x:460,y:360,hp:5000,armor:0,home:null,aggro:null});
 a.handlers.attack_enemy({skillSlot:'basic',target:m.id,autoAim:true,aimPoint:{x:200,y:110}});
 assert.ok(Math.abs(a.v.effect.h-floor(m.x,m.y)-PARPALI_AIM*(buff?1.8:1))<1e-9);
 m.y=420;
 await wait(680);
 const damage=5000-m.hp;assert(damage>0);
 // Buff rounds before the hit-zone multiplier. Auto aim must still target the body.
 assert.equal(a.v.lastArrow.zone,'body');
 const factor=multiplier.body;
 if(!buff)base=Math.round(damage/factor);
 else assert.equal(damage,Math.round(Math.round(base*1.15)*factor));
}
assert.deepEqual(a.errors,[]);
console.log('OK · cutting, contention, respawn, trade, repair, cooking, buff, auto aim');
process.exit(0);
