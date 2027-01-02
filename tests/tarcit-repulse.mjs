import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,AdditiveBlending} from 'three';
import {TarcitRepulse} from '../src/boss/TarcitRepulse.js';
import {TarcitRepulseFX} from '../src/boss/TarcitRepulseFX.js';
import {repulseRadius,repulseDuration} from '../shared/tarcit-repulse.js';
import {createEncounter} from '../server/tarcit.mjs';
import {wave} from '../shared/tarcit.js';
const player=(x,z)=>({x:600+20*x,y:360+20*z,hp:140});
test('Standing repulse: all bearings, no evade, no damage, single displacement',()=>{
 const blast=new TarcitRepulse(),f={x:3,z:4,angle:0,attack:{type:'charge'},moving:true};
 const players=Array.from({length:16},(_,i)=>{
  const a=i*Math.PI/8;
  return {...player(3+8*Math.sin(a),4+8*Math.cos(a)),jumpAt:1490,isJumping:true,block:true,
   parry:true,invulnerable:true,effect:{kind:['dash','dodge','parry','block'][i%4],until:9999}};
 });
 blast.start(f,1000);assert.equal(f.repulse.phase,'PHASE_2_REPULSE');
 assert.equal(f.attack,null);assert.equal(f.moving,false);
 assert.equal(repulseRadius(f.repulse,1500),0);
 blast.update(1600,players);assert.equal(players[0].y,600);
 blast.update(1800,players);
 assert.ok(blast.pushing(players[0]));assert.equal(players[0].effect,null);
 blast.update(2300,players);blast.update(3100,players);
 for(const p of players){
  assert.ok(Math.abs(Math.hypot(p.x-660,p.y-440)-360)<1e-5);
  assert.equal(p.hp,140);assert.equal(p.damageEvent,undefined);
 }
 assert.ok(blast.update(3200,players));blast.dispose();
});
test('Off-centre cast catches far wall and centre even after a skipped tick, respects gate',()=>{
 const b=new TarcitRepulse(),f={x:0,z:-40,angle:0};
 b.start(f,0);
 const p=player(0,53),q=player(0,-40),r=player(0,61);
 b.update(repulseDuration*1000,[p,q,r]);
 assert.ok(p.y>1420&&p.y<=360+20*wave.limit);assert.ok(q.y>360-800);
 assert.equal(r.y,1580);assert.equal(p.hp,140);
});
test('Threshold is one-shot, arrows still hurt and death cancels the pending summon',()=>{
 const boss=createEncounter(),p=player(0,8);
 boss.update(0,[p]);boss.update(8100,[p]);const before=p.y;
 const hit=(t,d)=>boss.strike(t,{x:0,y:36.62,z:4},{x:0,y:36.62,z:-4},d);
 assert.ok(hit(8100,650));const event=boss.state.fight.repulse;
 assert.ok(hit(8200,50));assert.equal(boss.state.hp,1150);
 assert.equal(boss.state.fight.repulse,event);assert.equal(boss.state.damageMultiplier,undefined);
 assert.ok(hit(8300,1150));boss.update(11000,[p]);
 assert.equal(boss.state.fight,undefined);assert.equal(boss.state.holyAuraActive,undefined);
 assert.equal(boss.state.damageMultiplier,undefined);assert.equal(p.y,before);
});
test('Repulse FX reuse buffers, switch off and release both layers',()=>{
 const scene=new Scene(),fx=new TarcitRepulseFX(scene);
 const a={x:0,z:0,start:0,angle:1,limit:58};
 fx.update(a,650);assert.ok(fx.group.visible);
 const buffer=fx.ring.attributes.position;
 fx.update(a,1300);assert.equal(fx.ring.attributes.position,buffer);
 assert.ok(buffer.array.every(Number.isFinite));
 for(const o of fx.group.children){
  assert.equal(o.material.depthWrite,false);assert.equal(o.material.blending,AdditiveBlending);
 }
 fx.update(null,1400);assert.equal(fx.group.visible,false);
 fx.dispose();assert.equal(scene.children.length,0);
});
