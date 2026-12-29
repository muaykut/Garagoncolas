import {test} from 'node:test';
import assert from 'node:assert/strict';
import {trace,parpaliScale,movingStart,showHitboxes} from '../src/valley/ballistics.js';
import {segmentHit} from '../src/vfx/ArcherPowerShotVFX.js';
import {Effects} from '../src/valley/effects.js';
import {Scene} from 'three';

for(const elite of [false,true])for(const angle of [0,Math.PI/2,-.83]){
 test('Parpali swept contact '+elite+' yaw '+angle,()=>{
  assert.equal(showHitboxes,false);
  const m={x:360,y:360,kind:'parpali',elite,angle,hp:100,id:'test'};
  const k=parpaliScale(m),s=Math.sin(angle),c=Math.cos(angle);
  const at=(x,y,z)=>({x:-12+k*(x*c+z*s),y:y*k,z:k*(z*c-x*s)});
  const result={};
  for(const [x,z] of [[1.36,-1.33],[-1.36,-1.33],[1.19,.31],[-1.19,-.49],[0,0]]){
   const a=at(x,15,z),b=at(x,-15,z);
   assert.equal(trace(a,b,m,result),result);
   assert.ok(result.t>0&&result.t<.5);
   assert.equal(trace(a,at(x,3,z),m,result),null);
  }
  for(const x of [-1.82,1.82])assert.equal(trace(at(x,1,-10),at(x,1,10),m,result),null);
  assert.equal(trace(at(1.4,1.8,.8),at(1.4,1.8,3),m,result),null);
  const start=at(0,1.1,-16),end=at(0,1.1,16);
  const t=trace(start,end,m,result).t;
  assert.ok(t>0&&t<.5);
  assert.equal(segmentHit(start,end,[m],new Map()),t);
  assert.equal(m.hp,100);
  const prev={x:350,y:360},scratch={};
  assert.equal(movingStart(start,m,prev,scratch),scratch);
  assert.equal(scratch.x,start.x+.5);
 });
}
test('Normal and powerful arrow meshes disappear on contact without client damage',()=>{
 const effects=new Effects(new Scene()),target={kind:'parpali',hp:100,x:360,y:360};
 for(const skill of [false,true]){
  const shot={fromX:300,fromY:360,fromH:.275,x:420,y:360,h:.275,release:0,until:100,skill};
  effects.fly([shot],10,[target],0);
  assert.equal(effects.pool[0].visible,true);
  effects.fly([shot],85,[target],0);
  assert.equal(effects.pool[0].visible,false);
  effects.fly([shot],95,[target],0);
  assert.equal(effects.pool[0].visible,false);
  assert.equal(target.hp,100);
 }
 effects.dispose();
});
