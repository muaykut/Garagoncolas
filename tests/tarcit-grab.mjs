import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Object3D} from 'three';
import {createHunter} from '../server/tarcit-ai.mjs';
import {TarcitGrabFX} from '../src/boss/TarcitGrabFX.js';

function setup(z=5){
 const state={hp:900,max:1200,phase2:true,holyAuraActive:true,damageMultiplier:2};
 const hunter=createHunter(state,{x:600,y:360},()=>z>7?.3:0);
 const p={x:600,y:360+20*z,hp:300},players=[p],run=t=>hunter.update(t,players);
 run(0);run(500);return {hunter,players,p,run,e:state.fight.divine};
}
test('Jaw tracks, pins at 400ms, hits once at 1400ms and sweeps both sides',()=>{
 const {players,p,run,e}=setup();
 p.x+=8;run(700);assert.ok(e.px>0);
 run(899);assert.ok(!p.grab);run(900);assert.ok(p.grab);
 const a={x:p.x-60,y:p.y,hp:100},b={x:p.x+60,y:p.y,hp:100};
 players.push(a,b);
 run(1899);assert.equal(p.hp,300);
 run(1900);assert.equal(p.hp,264);assert.ok(!p.grab);
 assert.equal(p.effect.kind,'knockdown');assert.equal(a.hp,100);
 run(2180);run(2370);assert.equal(a.hp,84);assert.equal(b.hp,84);assert.equal(p.hp,264);
});
test('Jaw releases on roll, disconnect, timeout or cancel without delayed damage',()=>{
 for(const mode of ['roll','offline','timeout','cancel']){
  const {p,hunter,players,run,e}=setup();
  run(950);assert.ok(p.grab);
  if(mode==='roll')p.effect={kind:'dodge',start:980,until:1530};
  if(mode==='offline')players.length=0;
  if(mode==='cancel')hunter.cancel();
  else run(mode==='timeout'?2600:1050);
  assert.ok(!p.grab);assert.equal(p.hp,300);assert.ok(!e.struck);
 }
});
test('Jaw FX require a confirmed slam, adapt to floor and detach',()=>{
 const scene=new Scene(),arm=new Object3D(),fx=new TarcitGrabFX(scene);
 const {e}=setup();
 fx.update(e,850,arm);assert.ok(fx.lane.visible&&!fx.spirit.root.visible);
 e.pinned=true;fx.update(e,1030,arm);assert.ok(!fx.lane.visible&&fx.spirit.root.visible);
 fx.update(e,1910,arm);assert.ok(!fx.wave.visible);
 e.struck=true;fx.update(e,1970,arm);
 assert.ok(fx.wave.visible&&fx.wave.position.y>35&&fx.rocks.visible);
 fx.update(null,2000,arm);assert.ok(!fx.root.visible);
 fx.dispose();assert.equal(scene.children.length,0);
});

test('Long dash travels before pin and rejects side escape or missed contact window',()=>{
 for(const mode of ['hit','side','late','evade']){
  const {run,p,e}=setup(13);
  assert.equal(e.type,'lunge');
  run(900);assert.ok(!p.grab);assert.equal(p.y,620);
  if(mode==='side')p.x+=50;
  if(mode==='evade')p.effect={kind:'dodge',start:901,until:1600};
  const contact=500+Math.ceil(e.catchAt*1000);
  run(contact+(mode==='late'?210:0));
  if(mode==='hit'){
   assert.ok(p.grab);assert.ok(Math.hypot(e.ex,e.ez-13)<=3.2);
  }else{
   assert.ok(e.missed&&!p.grab);run(2350);assert.equal(p.hp,300);assert.ok(!e.struck);
  }
 }
});
