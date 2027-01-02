import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene} from 'three';
import {createEncounter} from '../server/tarcit.mjs';
import {MeteorStrike} from '../server/tarcit-meteor.mjs';
import {meteor,meteorPose,impactAt} from '../shared/tarcit-meteor.js';
import {TarcitMeteorFX} from '../src/boss/TarcitMeteorFX.js';

const player=(z,hp=200)=>({x:600,y:360+20*z,hp,maxHp:hp});
const flight=()=>({x:9,z:3,angle:.2});
test('Meteor: single refill uses locked party HP, aerial hitbox follows sword bearer and resets',()=>{
 const b=createEncounter(),p=player(10),q=player(16,260);
 b.update(0,[p,q]);
 assert.equal(b.state.max,5200);
 b.update(8100,[p]);
 const shoot=(at,d,y=36.62)=>b.strike(at,{x:0,y,z:3},{x:0,y,z:-3},d);
 assert.ok(shoot(8100,2599));assert.equal(b.state.hp,2601);
 assert.ok(shoot(8101,1));assert.equal(b.state.hp,5200);
 assert.ok(shoot(8102,2700));assert.equal(b.state.hp,2500);
 b.update(10301,[p]);
 const event=b.state.fight.meteor;
 assert.equal(event.targets.length,12);
 assert.equal(b.state.fight.kangal.max,1300);
 b.update(11701,[p]);
 const target=b.aim(11701);
 assert.equal(target.lift,meteor.height);
 assert.equal(shoot(11701,2),false);
 assert.ok(shoot(11701,2,target.h));assert.equal(b.state.hp,2498);
 assert.equal(b.state.fight.meteor,event);
 assert.ok(shoot(11702,2498,target.h));assert.ok(b.state.isDead);
 assert.equal(b.state.fight,undefined);assert.equal(b.state.holyAuraActive,undefined);
 assert.equal(b.state.damageMultiplier,undefined);
 b.reset();b.update(13500,[p]);
 assert.equal(b.state.max,2000);assert.equal(b.state.phase2,undefined);
});
test('Meteor: stationary marks, staggered impacts, late ticks and swept landing jump',()=>{
 const s=new MeteorStrike(),f=flight(),target={},p=player(14),hits=[];
 const e=s.start(f,1000,[p]);
 const run=(ms)=>s.update(f,target,1000+ms,[p],(player,at,damage)=>hits.push([at,damage]));
 const mark=e.targets[0],fixedZ=mark.z;
 assert.ok(Math.abs(mark.z-14)<1e-9);assert.equal(mark.x,0);
 run(2899);assert.equal(hits.length,0);
 run(2900);run(2900);assert.deepEqual(hits,[[3900,14]]);
 for(let i=1;i<meteor.count;i++)assert.ok(impactAt(i)>impactAt(i-1));
 p.y=360+20*50;
 run(5300);assert.equal(s.index,12);assert.equal(mark.z,fixedZ);
 run(6150);assert.equal(f.x,0);assert.equal(f.z,0);assert.equal(target.h,36.62);
 run(7100);run(7500);assert.equal(hits.at(-1)[1],16);
 assert.equal(run(7650),true);assert.equal(f.meteor,undefined);
 assert.equal(hits.length,2);assert.equal(s.contact.size,0);
 for(const jump of [true,false]){
  p.y=360+20*52;s.start(f,1000,[p]);p.y=360;p.jumpAt=jump?7000:0;
  hits.length=0;run(6100);run(6150);run(6300);
  assert.equal(hits.length,jump?0:1);if(!jump)assert.equal(hits[0][1],24);
 }
});
test('Meteor: shared arc, pooled VFX and disposal',()=>{
 const scene=new Scene(),fx=new TarcitMeteorFX(scene),f=flight(),pose={};
 const e=new MeteorStrike().start(f,0,[player(10)]),buffer=fx.buffer;
 for(let i=0;i<=460;i++){
  const t=i/60;
  meteorPose(e,t,pose);assert.ok(pose.y>=35);
  fx.update(e,t*1000);assert.equal(fx.buffer,buffer);
  assert.ok(fx.used<=buffer.count);
 }
 assert.ok(buffer.array.every(Number.isFinite));
 assert.equal(fx.mesh.visible,false);
 fx.update(e,1600);assert.ok(fx.mesh.visible);fx.update(null,1700);
 assert.equal(fx.mesh.visible,false);
 fx.dispose();assert.equal(scene.children.length,0);
});
