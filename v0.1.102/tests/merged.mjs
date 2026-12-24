import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createValley} from '../server/modules/valley.mjs';
import {createCharacter,calculateStats} from '../server/modules/equipment.mjs';
const json=name=>JSON.parse(readFileSync(new URL('../shared/'+name+'.json',import.meta.url)));
const defs=json('classes'),equipment=json('equipment').items,map=json('settlement'),world={};
const join=createValley(world,()=>{},defs,p=>calculateStats(p,defs,equipment),{},json('recipes'),equipment,map,json('enemies'));
function connect(id){
 const p=createCharacter({id,name:id,classId:'occultist'},defs,equipment);
 const handlers={},errors=[],socket={on:(k,h)=>handlers[k]=h,emit:(k,v)=>{if(k==='game:error')errors.push(v)},volatile:{emit:(k,v)=>{if(k==='state_snapshot')socket.snapshot=v}}};
 join(socket,p);
 return {p,v:p.valley,handlers,errors,socket};
}
const a=connect('A'),b=connect('B'),gather='resource:gather';
a.handlers.interact_npc({npcId:'quest',action:'quest-accept'});
assert.equal(a.p.coastQuest,true);
a.handlers[gather]('ore-a');assert.equal(a.p.inventory.iron_ore,undefined);
for(const actor of [a,b]){
 const node=map.nodes.find(n=>n.id==='ore-a');
 Object.assign(actor.v,{x:node.x,y:node.y});actor.handlers[gather]('ore-a');
}
assert.equal(a.p.inventory.iron_ore,3);assert.equal(b.p.inventory.iron_ore,undefined);
assert.equal(a.p.coastCount,1);assert.equal(b.p.coastCount,undefined);
a.handlers['craft:make']('iron_ingot');assert.equal(a.p.inventory.iron_ingot,undefined);
Object.assign(a.v,{x:360,y:360});a.handlers['craft:make']('iron_ingot');assert.equal(a.p.inventory.iron_ingot,1);
const weapon=a.v.weapon,attack=a.v.strengthBonus;
a.handlers.equip_item({slot:'weapon',itemId:null});assert.equal(a.v.ranged,false);assert.ok(a.v.strengthBonus<attack);
a.handlers.equip_item({slot:'weapon',itemId:weapon});assert.equal(a.v.ranged,true);assert.equal(a.v.strengthBonus,attack);
a.handlers.move({x:0,y:0,crouch:true,seq:1});assert.equal(a.v.crouch,true);
a.handlers.valley_action({type:'jump'});assert.ok(a.v.jumpAt);
a.handlers.valley_action({type:'dodge',x:-1,y:0});assert.ok(a.v.x<360);
a.handlers.attack_enemy({skillSlot:'basic',aimPoint:{x:500,y:405}});assert.equal(a.v.effect.x,500);
setTimeout(async()=>{
 assert.ok(a.socket.snapshot.mobs.some(m=>m.id==='goblin_scout_01'));
 assert.ok(a.socket.snapshot.harvestTimers['ore-a']>Date.now());
 assert.equal(a.socket.snapshot.players[0].weapon,b.v.weapon);
 a.p.level=2;
 a.handlers.valley_action({type:'talent',branch:'focus'});
 a.handlers.valley_action({type:'talent',branch:'focus'});
 assert.equal(a.p.attributes.focus,6);
 // A controlled encounter in an isolated world. Keep the nearer target off the projectile line.
 const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 const snap=a.socket.snapshot;
 const target=snap.mobs.find(m=>m.id==='goblin_scout_01');
 const other=snap.mobs.find(m=>m.id==='goblin_scout_02');
 for(const mob of snap.mobs)if(mob!==target&&mob!==other&&mob.kind!=='lamb')Object.assign(mob,{x:1200,y:1200});
 Object.assign(a.v,{x:630,y:470,hitReady:0});
 Object.assign(target,{x:780,y:470,home:null,aggro:null});
 Object.assign(other,{x:725,y:515,home:null,aggro:null});
 a.handlers.attack_enemy({skillSlot:'basic',aimPoint:{x:820,y:470}});
 await wait(140);assert.equal(target.hp,target.max);
 await wait(460);assert.ok(target.hp<target.max);assert.equal(other.hp,other.max);
 console.log('OK · attributes, delayed projectile collision, off-axis target untouched');
 console.log('OK · NPC, quest, shared respawn, inventory, forge, equipment, jump, dodge, aim, goblins, snapshots');
 process.exit(0);
},280);
