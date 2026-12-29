import assert from 'node:assert/strict';
import test from 'node:test';
import {Scene} from 'three';
import {Effects} from '../src/valley/effects.js';
import {segmentHit} from '../src/vfx/ArcherPowerShotVFX.js';
import {parpaliScale,parpaliAim,trace} from '../src/valley/ballistics.js';
import {nearestIsoEnemy} from '../src/valley/controls.js';
import {AtlasMarkers} from '../src/valley/atlas-markers.js';

for(const elite of [false,true])test('Halys targeting, shield, projectile cleanup and atlas '+elite,()=>{
 const mob={id:'halys_scout_01',kind:'halys',x:360,y:360,hp:100,elite,angle:0};
 const me={x:320,y:360,hp:100,ranged:true};
 const k=parpaliScale(mob);
 assert.equal(k,elite?.45:.25);
 assert.equal(nearestIsoEnemy({me,mobs:[mob]}),mob.id);
 const effects=new Effects(new Scene());
 for(const skill of [false,true]){
  const shot={fromX:300,fromY:360,fromH:parpaliAim(mob),x:420,y:360,h:parpaliAim(mob),release:0,until:100,skill};
  effects.fly([shot],10,[mob],0);
  assert.equal(effects.pool[0].visible,true);
  effects.fly([shot],90,[mob],0);
  assert.equal(effects.pool[0].visible,false);
  assert.equal(mob.hp,100);
 }
 effects.dispose();
 for(const yaw of [0,1,Math.PI/2]){
  mob.angle=yaw;
  const p=(x,y,z)=>({x:-12+k*(Math.cos(yaw)*x+Math.sin(yaw)*z),y:k*y,z:k*(Math.cos(yaw)*z-Math.sin(yaw)*x)});
  for(const [x,z] of [[.93,-.5],[-.76,-1.1],[1.27,.24]]){
   const a=p(x,8,z),b=p(x,-8,z),hit=trace(a,b,mob);
   assert.ok(hit&&hit.t>0&&hit.t<.5);
   assert.equal(segmentHit(a,b,[mob],new Map()),hit.t);
  }
  assert.equal(trace(p(1.85,1,-4),p(1.85,1,4),mob),null);
 }
 const markers=new AtlasMarkers();
 markers.begin(me,1);markers.consider(mob);markers.consider({...mob,id:'far',x:900});
 assert.equal(markers.count,1);
 mob.hp=0;markers.removeFallen([mob.id]);
 assert.equal(markers.count,0);assert.equal(nearestIsoEnemy({me,mobs:[mob]}),null);
});
