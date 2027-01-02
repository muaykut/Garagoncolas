import test from 'node:test';
import assert from 'node:assert/strict';
import {drive,chain,chainPose,angleDelta,windup,TarcitMotion,TarcitPlayback} from '../src/boss/TarcitMotion.js';
import {TarcitPoseBlend} from '../src/boss/TarcitPoseBlend.js';
import {attackPose,weaponPose} from '../src/boss/tarcit-poses.js';
import {Object3D} from 'three';
import {createHunter} from '../server/tarcit-ai.mjs';

test('Momentum: wrap-safe turn, acceleration, braking, real travel and reset',()=>{
 const motor=new TarcitMotion(),f={x:0,z:0,angle:Math.PI-.1,walk:0},aim={};
 motor.face(f,aim,-.1,-1,.025,false);
 assert.ok(Math.abs(angleDelta(f.angle,Math.PI-.1))<.1);
 f.angle=0;
 const place=(x,z)=>{f.x=x;f.z=z};
 const step=brake=>motor.advance(f,0,18,18,.05,false,brake,place);
 step(false);const first=f.speed;step(false);assert.ok(first>0&&first<f.speed);
 const high=f.speed;step(true);assert.ok(f.speed<high&&f.speed>0);
 for(let i=0;i<15;i++)step(true);
 assert.equal(f.speed,0);assert.equal(f.walk,f.z);
 motor.dispose();assert.equal(motor.speed,0);
});
test('Drive and playback use the same distance at different display frequencies',()=>{
 for(const hz of [30,60,144]){
  const clock=new TarcitPlayback(),pose={x:0,z:0},f={moving:true,strafe:false,speed:3,angle:0};
  let previous=0;
  for(let i=0;i<=hz;i++){
   const t=i/hz;
   assert.ok(drive(t)>=previous);previous=drive(t);
   pose.z=3*t;clock.sample(f,pose,t,0);
  }
  assert.ok(Math.abs(pose.t-3)<1e-7);clock.dispose();assert.equal(clock.walk,0);
 }
 assert.equal(drive(0),0);assert.equal(drive(1),1);
 assert.ok(drive(.05)<.05&&drive(.95)>.95);
});
test('The return cut continues the blade arc; both contacts cross the centreline',()=>{
 const m={},pose={},blade=new Object3D(),fade=new TarcitPoseBlend();
 function sample(t){
  chainPose(t,pose);attackPose(pose.phase,pose.t,m,t);fade.sample(m,pose.phase,t);weaponPose(m,blade);
  return blade.rotation.y;
 }
 assert.ok(Math.abs(sample(chain.hit))<1e-6);
 const a=sample(chain.windup+chain.cut-.001),b=sample(chain.windup+chain.cut+.001);
 assert.ok(Math.abs(a-b)<.001&&a>1);
 assert.ok(Math.abs(sample(chain.second))<1e-6);
 sample(chain.end);assert.equal(m.arm,0);
 fade.dispose();assert.equal(fade.phase,null);
 for(let i=0;i<4;i++)assert.ok(windup(i,true)<windup(i,false));
 assert.ok(windup(1,false)>windup(0,false));
});
test('A moving target cannot leave the hunter turning indefinitely',()=>{
 const state={hp:1200,max:1200},p={x:600,y:400,hp:200},hunter=createHunter(state,{x:600,y:360},()=>.55);
 for(let i=0;i<60&&!state.fight?.attack;i++){
  p.x=600+40*Math.sin(i*.12);p.y=360+40*Math.cos(i*.12);
  hunter.update(i*50,[p]);
 }
 assert.equal(state.fight.attack.type,'charge');hunter.dispose();assert.equal(state.fight,undefined);
});
