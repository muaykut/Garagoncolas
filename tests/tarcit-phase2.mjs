import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene} from 'three';
import {createHunter} from '../server/tarcit-ai.mjs';
import {TarcitCombatDirector} from '../src/boss/TarcitCombatDirector.js';
import {divinePose,leap} from '../shared/tarcit-phase2.js';
import {TarcitLeapFX} from '../src/boss/TarcitLeapFX.js';

function setup(z){
 const state={hp:1100,max:1200,phase2:true,holyAuraActive:true,damageMultiplier:2};
 const target={x:600,y:360},hunter=createHunter(state,target,z>2.6?()=>0:Math.random);
 const p={x:600,y:360+20*z,hp:300},players=[p];
 const run=t=>hunter.update(t,players);
 run(0);run(500);
 return {state,target,hunter,p,players,run,f:state.fight};
}
test('Weighted distance pool, family exclusion, cooldown, finish gate and reset',()=>{
 const d=new TarcitCombatDirector();
 const choices=(range,now,phase=true)=>{
  const pool=new Set();
  for(let i=0;i<200;i++)pool.add(d.pick(range,now,phase,()=>i/200));
  return pool;
 };
 assert.deepEqual(choices(2,0),new Set(['grab','combo','melee','charge','blade','cleave','meteor']));
 assert.deepEqual(choices(20,0),new Set(['charge','cleave','blade','meteor','leap']));
 assert.deepEqual(choices(10,0,false),new Set(['charge','cleave','blade']));
 assert.ok(choices(13,0).has('lunge'));assert.ok(!choices(13.01,0).has('lunge'));
 d.record('lunge',0,true);
 assert.equal(d.pick(5,10000,true),null);
 d.finish(2000,true);assert.equal(d.pick(5,2194,true),null);
 assert.ok(!choices(2,9000).has('grab'));
 d.record('blade',2200,true);d.finish(4600,true);
 assert.ok(!choices(5,5000).has('lunge'));assert.ok(choices(5,5700).has('lunge'));
 assert.deepEqual(d.history,['blade','grab',null]);
 d.reset();assert.ok(choices(5,0).has('lunge'));
 d.dispose();
});
test('Divine leap: visible and authoritative trajectories match, one hit per wave, no retarget',()=>{
 const {f,p,players,run,state,target}=setup(20);
 const e=f.divine,pose={};
 assert.equal(e.type,'leap');assert.equal(state.hp,1100);
 const jumper={x:600,y:760,hp:300,jumpAt:2000};
 const flank={x:800,y:746,hp:300};
 const dodge={...jumper,jumpAt:0,effect:{kind:'dodge',start:1850,until:2350}};
 players.push(jumper,flank,dodge);
 run(1500);divinePose(e,1500,pose);
 assert.ok(target.lift>8);assert.equal(pose.z,f.z);assert.equal(pose.y,35+target.lift);
 run(2149);assert.equal(p.hp,300);
 run(2150);assert.equal(p.hp,254);assert.equal(target.lift,0);
 assert.equal(f.z,e.ez);assert.equal(jumper.hp,300);assert.equal(dodge.hp,300);
 run(2950);assert.equal(flank.hp,270);assert.equal(p.hp,254);
 run(3150);assert.equal(f.divine,undefined);assert.equal(target.lift,undefined);
 players.length=1;run(3350);assert.equal(f.divine.type,'lunge');
});
test('Lunge: captured player is released on slam, dodge, death and cancellation',()=>{
 for(const variant of ['slam','death','cancel','dodge']){
  const {state,f,p,run,hunter}=setup(5);
  assert.equal(f.divine.type,'lunge');
  if(variant==='dodge')p.effect={kind:'dash',start:850,until:1450};
  run(900);run(1300);
  if(variant==='dodge'){assert.ok(!p.grab);run(1800);assert.equal(p.hp,300);continue}
  assert.ok(p.grab);
  if(variant==='death'){state.isDead=true;run(1400)}
  if(variant==='cancel')hunter.cancel();
  if(variant==='slam'){run(2030);assert.equal(p.hp,264);assert.ok(p.stunnedUntil>2030)}
  assert.ok(!p.grab);
 }
});
test('Divine FX: wave and debris reuse, hide and dispose',()=>{
 const scene=new Scene(),fx=new TarcitLeapFX(scene),e=setup(12).f.divine;
 const a=fx.fire.instanceMatrix,b=fx.rocks.instanceMatrix;
 for(let i=0;i<=160;i++)fx.update(e,e.start+i*1000/60);
 assert.equal(fx.root.visible,false);assert.equal(fx.fire.instanceMatrix,a);
 assert.equal(fx.rocks.instanceMatrix,b);assert.ok(a.array.every(Number.isFinite)&&b.array.every(Number.isFinite));
 fx.update(e,e.start+leap.landing*1000+500);assert.ok(Math.abs(fx.ground.material.uniforms.front.value-9)<1e-6);
 fx.update(null,0);assert.ok(!fx.root.visible);fx.dispose();assert.equal(scene.children.length,0);
});

test('Phase 2: two independent sword strikes, close slam and repeat meteor without rehealing',t=>{
 const rng=t.mock.method(Math,'random',()=>.35);
 let a=setup(1.7);
 assert.equal(a.f.divine.type,'combo');
 a.run(980);assert.equal(a.p.hp,280);
 a.run(1800);assert.equal(a.p.hp,252);
 rng.mock.mockImplementation(()=>.55);
 a=setup(1.8);assert.equal(a.f.divine.type,'grab');
 a.run(1060);assert.ok(a.p.grab);
 a.run(1800);assert.equal(a.p.hp,256);assert.ok(!a.p.grab);
 rng.mock.mockImplementation(()=>.99);
 a=setup(1.8);assert.ok(a.f.meteor);
 assert.equal(a.state.hp,1100);assert.equal(a.state.damageMultiplier,2);
 a.run(8200);assert.equal(a.f.meteor,undefined);assert.equal(a.state.hp,1100);
});

test('Director: no repeated family, no overlapping casts, shorter phase two rest',()=>{
 for(const phase of [false,true]){
  const d=new TarcitCombatDirector();
  let previous=null,seed=491;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  for(let i=0;i<300;i++){
   const t=i*3500,r=[2,9,22][i%3];
   const id=d.pick(r,t,phase,random);
   assert.ok(id);
   const key=id==='lunge'?'grab':id;
   assert.notEqual(key,previous);previous=key;
   d.record(id,t,phase);
   assert.equal(d.pick(r,t+2000,phase,random),null);
   d.finish(t+2000,phase);
   assert.equal(d.nextAt,t+2000+(phase?195:260));
  }
  d.dispose();
 }
});
