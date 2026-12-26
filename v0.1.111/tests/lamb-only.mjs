import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createValley} from '../server/modules/valley.mjs';
import {createCharacter,calculateStats} from '../server/modules/equipment.mjs';
import {config} from '../src/valley/life-config.js';
import {setTimeout as wait} from 'node:timers/promises';
const json=name=>JSON.parse(readFileSync(new URL('../shared/'+name+'.json',import.meta.url)));
const defs=json('classes'),gear=json('equipment').items,map=json('settlement');
assert.deepEqual(map.nodes,[]);
// Keep herd wandering and spawn timing reproducible in this isolated test.
let seed=111;
Math.random=()=>((seed=seed*16807%2147483647)/2147483647);
const join=createValley({},()=>{},defs,p=>calculateStats(p,defs,gear),{},json('recipes'),gear,map,json('enemies'));
const profile=createCharacter({id:'test',name:'Test',classId:'ranger'},defs,gear);
const handlers={};let state;
join({on:(key,fn)=>handlers[key]=fn,emit:(k,v)=>{if(k==='game:error')throw Error(v)},volatile:{emit:(k,v)=>{if(k==='state_snapshot')state=v}}},profile);
assert.equal(handlers['resource:gather'],undefined);
const p=profile.valley;
config.gatherDuration=.25;
for(let i=0;i<3;i++){
 Object.assign(p,{x:config.pastures[i].x,y:config.pastures[i].y,skillReady:0,mana:100});
 await wait(180);
 const m=state.mobs.find(q=>q.kind==='lamb'&&q.id==='lamb'+(i*4));
 assert(m);
 Object.assign(p,{x:m.x-8,y:m.y});
 handlers.attack_enemy({skillSlot:i===1?'r':'q',target:m.id,autoAim:i!==1});
 assert.equal(p.lastCast.key,i===1?'R':'Q');assert.equal((i===1?p.bladeReady:p.skillReady)-p.lastCast.at,4000);
 for(let n=0;n<25&&!state.me.life.corpse;n++)await wait(50);
 assert(state.me.life.corpse);
 const cmd={type:'butcher',corpse:state.me.life.corpse};
 if(!i){
  handlers.valley_action(cmd);handlers.valley_action({type:'cancelGather'});
  assert.equal(p.butcheredCount,0);
 }
 handlers.valley_action(cmd);handlers.valley_action(cmd);
 for(let n=0;n<20&&p.butcheredCount===i;n++)await wait(50);
 assert.equal(p.bag.rawhide||0,Math.floor(p.bag.lambMeat/2));
 assert.equal(p.butcheredCount,i+1);assert.equal(p.toolDurability,99-i);
}
handlers.attack_enemy({skillSlot:'e'});
assert.equal(p.lastCast.key,'E');assert.equal(p.supportReady-p.lastCast.at,5000);
await wait(180);
assert.equal(state.me.lastCast.key,'E');assert(state.serverNow<p.supportReady);
assert(p.bag.lambMeat>=3);assert.equal(p.gatheringLevel,2);
Object.assign(p,{x:360,y:360});
console.log('OK · 3 sürü, iptal, et ve XP');
process.exit(0);
