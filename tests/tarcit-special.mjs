import test from 'node:test';
import assert from 'node:assert/strict';
import {createHunter} from '../server/tarcit-ai.mjs';
import {crescentHit,fallTime} from '../shared/tarcit-special.js';
import {TarcitSpecialAttacks} from '../src/boss/TarcitSpecialAttacks.js';
import {Group,Scene} from 'three';

function setup(){
 // Drive specific animation fixtures independently of the live weighted draw.
 const rolls=[0,0,.55,0,.99,.84];
 const state={hp:1200},aim={x:600,y:360},hunter=createHunter(state,aim,()=>rolls.shift()??0);
 const p={x:600,y:920,hp:500};
 let now=10000;
 function step(ms=50){hunter.update(now+=ms,[p])}
 step(0);
 function until(type,phase){
  for(let i=0;i<400;i++){
   const a=state.fight.attack;
   if(a?.type===type&&a.phase===phase)return a;
   step();
  }
  assert.fail(type+' '+phase);
 }
 return {state,p,aim,hunter,step,until,now:()=>now};
}
test('Charge locks a lane, sweeps once and stops on cancel',()=>{
 const {state,p,aim,hunter,step,until}=setup();
 const a=until('charge','prep');assert.equal(a.duration,1);
 assert.ok(aim.y>360);assert.equal(p.hp,500);
 until('charge','cast');step(510);
 assert.equal(p.hp,472);assert.ok(Math.abs(p.y-980)<1e-6);
 assert.equal(a.phase,'impact');assert.ok(aim.y>850);
 hunter.cancel();assert.equal(state.fight,undefined);assert.equal(aim.y,360);
});
test('Sidestep and both i-frame actions avoid a charge',()=>{
 for(const kind of ['side','dash','dodge']){
  const {p,step,until,now}=setup();until('charge','prep');
  if(kind==='side')p.x+=100;
  until('charge','cast');
  if(kind!=='side')p.effect={kind,until:now()+600};
  step(500);assert.equal(p.hp,500);assert.equal(p.y,920);
 }
});
test('Melee, swept crescent, orbital sequence and repeat',()=>{
 const {p,until,step,now}=setup();
 until('melee','cast');step(220);assert.equal(p.hp,455);
 until('cleave','cast');p.effect={kind:'dodge',until:now()+500};
 until('cleave','impact');assert.equal(p.hp,455);
 const a=until('blade','prep');assert.equal(p.hp,438);
 assert.equal(a.targets.length,9);assert.equal(a.duration+fallTime(0),1.9);
 until('blade','cast');step(300);assert.equal(p.hp,438);
 step(120);assert.equal(p.hp,412);assert.equal(p.stunnedUntil,now()+450);
 until('charge','prep');
 assert.ok(crescentHit(3,8.875,10,11));assert.ok(!crescentHit(4.1,8,9,11));
});
test('VFX cancellation releases pooled objects without touching scene siblings',()=>{
 const scene=new Scene(),root=new Group();scene.add(root);
 const fx=new TarcitSpecialAttacks(scene,{root,sword:root,shieldHand:root});
 const {until}=setup();
 for(const type of ['charge','cleave','blade']){
  const a=until(type,'prep');fx.startAttack(type,a);fx.update(.016);
  assert.equal(fx.group.visible,true);fx.cancel();assert.equal(fx.group.visible,false);
 }
 fx.dispose();assert.deepEqual(scene.children,[root]);
});
