import test from 'node:test';
import assert from 'node:assert/strict';
import {Object3D,Vector3} from 'three';
import {GreatSwordRun} from '../src/boss/GreatSwordRun.js';
import {RUN_STRIDE,sampleRun} from '../src/boss/run-data.js';

test('Great Sword Run: loop, both wrists and limb reach',()=>{
 const clip=new GreatSwordRun(),sword=new Object3D(),chest=new Object3D(),head=new Object3D();
 const hip=new Vector3(),ankle=new Vector3(),foot=new Object3D(),wrist=new Vector3(),shoulder=new Vector3(),expected=new Vector3();
 assert.deepEqual(sampleRun(0),sampleRun(1));
 for(let i=0;i<600;i++){
  clip.update('chase',RUN_STRIDE*i/600,i/600);
  clip.torso(chest,head);clip.weapon(sword);
  for(const s of [-1,1]){
   clip.leg(s,hip,ankle,foot);
   assert.ok(hip.distanceTo(ankle)<=1.5841);
   shoulder.set(.449*s,.651,0).applyQuaternion(chest.quaternion).add(chest.position);
   wrist.set(0,s<0?-.141:.129,0).applyQuaternion(sword.quaternion).add(sword.position);
   assert.ok(wrist.distanceTo(shoulder)<1.04);
   assert.ok(wrist.distanceTo(expected.fromArray(clip.data,s<0?24:27))<.001);
  }
 }
 clip.update('windup',0,1);
 clip.update('windup',.25,1.14);
 assert.equal(clip.weight,0);
 clip.update('chase',1,1.2);
 clip.update('chase',2,1.4);
 assert.equal(clip.weight,1);
 clip.update('grabReach',.5,1.41);
 assert.equal(clip.weight,0);
 clip.dispose();
});
