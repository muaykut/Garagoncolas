import test from 'node:test';
import assert from 'node:assert/strict';
import {Object3D,Vector3} from 'three';
import {attackPose,gripTarget,weaponPose} from '../src/boss/tarcit-poses.js';
import {footTarget,strideLength} from '../src/boss/tarcit-gait.js';

test('Tarcit: fixed hands, diagonal upward guard',()=>{
 const m={},sword=new Object3D(),right=new Vector3(),left=new Vector3();
 let time=0;
 for(const phase of ['Idle_Guard','Walking_With_Sword','windup','slash','recover','chargePrep','chargeRun','chargeRecover','cleavePrep','cleaveSwing','bladePrep','bladeDrop']){
  for(let i=0;i<=60;i++){
   attackPose(phase,i/60,m,time+=1/60);
   weaponPose(m,sword);
   gripTarget(right,sword,-1);gripTarget(left,sword,1);
   assert.ok(Math.abs(right.distanceTo(left)-.27)<1e-6);
   if(phase==='Idle_Guard'||phase==='Walking_With_Sword')
    assert.ok(Math.abs(Math.asin((right.y-left.y)/.27)-Math.PI/4)<.045);
  }
 }
});
test('Tarcit: both heels stay planted during support and lift in passing',()=>{
 for(const s of [-1,1]){
  const m={},heel=new Vector3(),foot=new Object3D();
  for(let i=0;i<=90;i++){
   const d=(i/120+(s>0?.5:0))*strideLength;
   attackPose('chase',d,m,i/60);
   heel.set(0,0,0);footTarget(m,s,heel,foot);
   if(i<=60){
    assert.ok(Math.abs(heel.z+i/120*strideLength-.6)<1e-6);
    assert.ok(heel.y<1e-6);
   }
   if(i===90)assert.ok(heel.y>.24);
  }
  attackPose('windup',0,m,1.51);
  attackPose('windup',.4,m,1.63);
  assert.equal(m.run,0);
 }
});