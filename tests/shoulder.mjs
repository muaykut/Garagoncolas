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
const m=state.mobs.find(t=>t.id==='parpali_scout_01');
assert(m);

import {trace,movingStart} from '../src/valley/ballistics.js';
const crossing={x:375,y:360};
const line={x:-12,y:1.95,z:-.5},end={...line,z:.5};
assert.equal(trace(line,end,crossing),null);
assert.equal(trace(movingStart(line,crossing,{x:345,y:360}),end,crossing).zone,'head');
assert.equal(trace({x:-11.37,y:1.16,z:-1},{x:-11.37,y:1.16,z:1},{x:360,y:360}).zone,'body');
import {PerspectiveCamera} from 'three';
import {terrainHeight} from '../src/valley/world-geometry.js';
import {limitPitch,shoulder,sight,bladeTarget} from '../src/valley/aiming.js';
const camera=new PerspectiveCamera(2*Math.atan(1/1.95)*180/Math.PI,16/9,.2,230);
let cases=0;
for(const [x,z] of [[-12,0],[8,12],[18,-8],[60,43],[88,21],[100,55]])
for(const crouch of [true,false])for(const zoom of [.6,.89,2.1])
for(let i=0;i<16;i++)for(const pitch of [-2,-.6,-.22,0,.5,1.5]){
 const yaw=i*Math.PI/8;
 shoulder(camera,x,z,yaw,limitPitch(pitch),zoom,crouch);
 const a=camera.position;
 assert(a.y>=terrainHeight(a.x,a.z)+.419);
 if(pitch<-.5||pitch>.4){
  const point=sight(camera,0,.04,[],{x:(x+30)*20,y:(z+18)*20,crouch});
  const diff=point.h-terrainHeight(x,z);
  assert(pitch<0?diff>30:diff<1);
 }
 cases++;
}
console.log(cases,'camera checks passed');
Object.assign(p,{x:360,y:360,mana:100,crit:0});
const reset=()=>Object.assign(p,{hitReady:0,drawUntil:0,skillReady:0,bladeReady:0,mana:100,lastArrow:null});
for(const slot of ['basic','q']){
 reset();
 shoulder(camera,-12,0,0,limitPitch(-2),2.1,false);
 const aimPoint=sight(camera,0,.04,[],p);
 fire(slot,{aimPoint});assert(p.effect.projectile&&p.effect.h>p.effect.fromH+25);
 await wait(1600);
}
for(const iso of [true,false]){
 for(const slot of ['basic','q','knife','r']){
  reset();
  const blade=slot==='knife'||slot==='r';
  Object.assign(m,{elite:false,x:371.8,y:blade?326:260,hp:5000,home:null,aggro:null,armor:0});
  shoulder(camera,-12,0,0,.268,.89,false);
  const aimPoint=sight(camera,0,.04,[{src:m,x:m.x,y:m.y}],p);
  if(blade){
   const enemy=bladeTarget([m],p,aimPoint.hitId,Math.PI,slot==='r');
   assert.equal(enemy.id,m.id);
   assert.equal(bladeTarget([m],p,m.id,0,true),undefined);
   fire(slot,{target:m.id,facing:Math.PI});
   assert(p.effect.blade);
  }else{
   assert.equal(aimPoint.hitId,m.id);
   fire(slot,iso?{target:m.id,autoAim:true}:{aimPoint});
   await wait(820);
  }
  assert(m.hp<5000,slot);console.log(iso?'iso':'shoulder',slot,5000-m.hp);
 }
}
assert.deepEqual(errors,[]);
process.exit(0);
