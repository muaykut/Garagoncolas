import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3,Quaternion} from 'three';
import {TarcitWeaponDraw} from '../src/boss/TarcitWeaponDraw.js';
import {gripTarget} from '../src/boss/tarcit-poses.js';

function rig(){
 const root=new Group(),chest=new Group(),sword=new Group();
 root.position.set(-4,37,-47);root.rotation.y=.65;
 chest.name='Spine';chest.position.set(0,1.74,.1);chest.rotation.x=.1;
 root.add(chest,sword);
 const draw=new TarcitWeaponDraw(root,sword);
 function pose(phase,t){
  sword.position.set(-.045,2.06,.63);
  sword.rotation.set(-2.34,.98,0,'YXZ');
  draw.sample(phase,t);
 }
 return {root,chest,sword,draw,pose};
}
test('Seated blade follows spine while hands retain original local targets',()=>{
 const {chest,sword,draw,pose}=rig(),hand=new Vector3(),expected=new Vector3();
 const authored=new Group();
 authored.position.set(-.045,2.06,.63);authored.rotation.set(-2.34,.98,0,'YXZ');
 pose('seated',0);
 assert.equal(sword.parent.parent,chest);
 const old=sword.getWorldPosition(new Vector3());
 chest.position.y+=.12;pose('seated',0);
 assert.ok(Math.abs(sword.getWorldPosition(new Vector3()).y-old.y-.12)<1e-6);
 for(const s of [-1,1]){
  draw.grip(hand,s);gripTarget(expected,authored,s);
  assert.ok(hand.distanceTo(expected)<1e-7);
 }
});
test('Continuous draw, grip contact, seek, skipped intro and repeat reset',()=>{
 const {root,sword,draw,pose}=rig();
 const pos=new Vector3(),q=new Quaternion(),prev=new Vector3(),rot=new Quaternion();
 const hand=new Vector3(),grip=new Vector3();
 for(let i=0;i<=600;i++){
  const t=i/600;
  pose('rise',t);
  sword.getWorldPosition(pos);sword.getWorldQuaternion(q);
  if(i){assert.ok(pos.distanceTo(prev)<.02);assert.ok(q.angleTo(rot)<.06)}
  if(t>=.56){
   draw.grip(hand,-1);root.localToWorld(hand);
   sword.localToWorld(grip.set(0,-.141,0));
   assert.ok(hand.distanceTo(grip)<1e-6);
  }
  prev.copy(pos);rot.copy(q);
 }
 for(const phase of ['draw','leap','ready','grabReach','meteorRise','slash']){
  pose(phase,.5);assert.equal(sword.parent,draw.hand);
  assert.deepEqual(sword.position.toArray(),[-.045,2.06,.63]);
  assert.equal(draw.drawn,true);
  for(const s of [-1,1]){
   draw.grip(hand,s);gripTarget(grip,sword,s);
   assert.ok(hand.distanceTo(grip)<1e-7);
  }
  draw.reset();assert.equal(sword.parent,draw.back);assert.equal(draw.drawn,false);
 }
 pose('rise',.78);pose('seated',0);assert.equal(sword.parent,draw.back);
 draw.dispose();draw.dispose();
 assert.equal(root.getObjectByName('backSocket'),undefined);
 assert.equal(root.getObjectByName('handSocket'),undefined);
 assert.equal(draw.sword,null);
});
test('Unnamed and absent spine anchors fall back to the rig or root',()=>{
 for(const withSpine of [false,true]){
  const root=new Group(),sword=new Group(),spine=new Group();
  if(withSpine){root.add(spine);root.userData.spine=spine}
  const draw=new TarcitWeaponDraw(root,sword);
  assert.equal(sword.parent.parent,withSpine?spine:root);
  draw.sample('rise',.75);assert.ok(sword.position.toArray().every(Number.isFinite));
  draw.dispose();
 }
});
