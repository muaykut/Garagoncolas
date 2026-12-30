import test from 'node:test';
import assert from 'node:assert/strict';
import {Group} from 'three';
import {createEncounter} from '../server/tarcit.mjs';
import {TarcitDeathSequence} from '../src/boss/TarcitDeathSequence.js';

function rig(){
 const root=new Group();
 function joint(parent,name){const o=new Group();o.name=name;parent.add(o);return o}
 const spine=joint(root,'Spine');joint(spine,'Head');joint(spine,'Mantle');
 for(let i=0;i<2;i++)for(const n of ['Upper arm','Vambrace','Gauntlet','Cuisses','Greaves','Sabatons'])joint(root,n);
 const sword=joint(root,'Runic greatsword');
 joint(sword,'Greatsword').material={emissiveIntensity:2};
 return {root,sword};
}

test('Death cancels combat, buffs and a pending wave, reset starts clean',()=>{
 const b=createEncounter(),p={x:1000,y:360,hp:100};
 b.update(1000,[p]);
 b.state.damageMultiplier=2;
 assert.ok(b.strike(5800,{x:0,y:36.62,z:4},{x:0,y:36.62,z:-4},1200));
 assert.equal(b.state.isDead,true);
 assert.equal(b.state.death.at,5800);
 assert.equal(b.state.damageMultiplier,undefined);
 assert.equal(b.aim(5900),null);
 assert.equal(b.strike(5900,null,null,1),false);
 b.update(6700,[p]);b.update(15000,[p]);
 assert.equal(p.hp,100);assert.equal(b.state.fight,undefined);
 b.reset();assert.equal(b.state.isDead,undefined);assert.equal(b.state.death,undefined);
});

test('Fall clamps, the spirit ascends once and all local effects are freed',()=>{
 const d=new TarcitDeathSequence(),king=rig(),event={at:5000,x:2,z:3,angle:.5};
 const n=king.root.children.length;
 d.startDeath({king,event});
 const group=d.group;
 let freed=0;
 group.traverse(o=>o.geometry?.addEventListener('dispose',()=>freed++));
 d.update(2.4);
 assert.equal(d.spirit.root.visible,false);
 const sword=king.sword.position.clone();
 d.startDeath({king,event});assert.equal(d.time,2.4);
 d.update(1.6);
 assert.ok(d.action.clampWhenFinished&&d.action.paused);
 const hip=king.root.getObjectByName('Spine').position.clone();
 assert.ok(hip.y<.4);
 d.update(1.3);assert.ok(d.spirit.root.visible);
 assert.equal(king.sword.children[0].material.emissiveIntensity,0);
 const y=d.spirit.root.position.y;
 d.update(1);assert.ok(d.spirit.root.position.y>y);
 d.update(10);d.update(20);
 assert.equal(freed,3);assert.equal(king.root.children.length,n);
 assert.ok(hip.equals(king.root.getObjectByName('Spine').position));
 assert.ok(sword.equals(king.sword.position));
 d.reset();assert.equal(king.sword.children[0].material.emissiveIntensity,2);
 d.startDeath({king,event});d.update(.3);d.dispose();d.dispose();
 assert.equal(king.root.children.length,n);
});