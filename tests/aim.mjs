import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createValley} from '../server/modules/valley.mjs';
import {createCharacter,calculateStats} from '../server/modules/equipment.mjs';
import {config} from '../src/valley/life-config.js';
import {setTimeout as wait} from 'node:timers/promises';
const json=name=>JSON.parse(readFileSync(new URL('../shared/'+name+'.json',import.meta.url)));
const defs=json('classes'),gear=json('equipment').items,map=json('settlement');
assert.deepEqual(map.nodes,[]);
const join=createValley({},()=>{},defs,p=>calculateStats(p,defs,gear),{},json('recipes'),gear,map,json('enemies'));
const profile=createCharacter({id:'test',name:'Test',classId:'ranger'},defs,gear);
const handlers={};let state;
join({on:(key,fn)=>handlers[key]=fn,emit:(k,v)=>{if(k==='game:error')errors.push(v)},volatile:{emit:(k,v)=>{if(k==='state_snapshot')state=v}}},profile);
assert.equal(handlers['resource:gather'],undefined);
const p=profile.valley;
const errors=[];
const fire=(skillSlot,extra={})=>handlers.attack_enemy({skillSlot,...extra});
await wait(210);
const m=state.mobs.find(t=>t.id==='goblin_scout_01');
assert(m);
import {floor} from '../src/valley/ballistics.js';
Object.assign(p,{x:360,y:360,crit:0,mana:100});
for(const slot of ['basic','q']){
 let base;
 for(const [zone,h,factor] of [['body',1.03,1],['head',1.96,2],['heart',1.46,1.5],['miss',3.2,0]]){
  Object.assign(m,{x:460,y:360,home:null,aggro:null,hp:5000,armor:0});
  Object.assign(p,{skillReady:0,hitReady:0,drawUntil:0,lastArrow:null});
  fire(slot,{target:m.id,aimPoint:{x:460,y:360,h:floor(460,360)+h}});
  await wait(800);
  const damage=5000-m.hp;
  console.log(slot,zone,damage,p.lastArrow);
  if(zone==='body')base=damage;
  assert.equal(p.lastArrow?.zone||'miss',zone);
  assert.equal(damage,Math.round(base*factor));
 }
}
// A target moves beyond the original contact during draw and then backs away.
Object.assign(p,{hitReady:0,drawUntil:0,lastArrow:null});
Object.assign(m,{x:460,y:360,home:null,aggro:null,hp:5000,armor:0});
fire('basic',{aimPoint:{x:454,y:360,h:1.05,hitId:m.id}});
m.y+=20;
await wait(390);
m.x+=18;
await wait(450);
assert(m.hp<5000,'arrow should continue beyond the old impact point');
assert.deepEqual(errors,[]);
process.exit(0);
