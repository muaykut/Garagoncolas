import test from 'node:test';
import assert from 'node:assert/strict';
import {InstancedMesh,Matrix4} from 'three';
import {FramePacer,writeInstance,flushInstances} from '../src/valley/frame-budget.js';

test('Frame pacing tracks the budget across display refresh rates',()=>{
 for(const hz of [60,75,120,144,165,240]){
  for(const rate of [1,24,60]){
   const timer=new FramePacer();
   let frames=0;
   for(let i=0;i<hz*10;i++)if(timer.due(i*1000/hz,rate))frames++;
   assert.ok(Math.abs(frames-rate*10)<=1,[hz,rate,frames].join('/'));
  }
 }
});
test('A stall, tab switch or menu change does not cause catch-up bursts',()=>{
 const timer=new FramePacer();
 assert.ok(timer.due(0,1));
 assert.ok(timer.due(20,60));
 assert.ok(timer.due(3500,60));
 assert.equal(timer.delta,.1);
 assert.equal(timer.due(3501,60),false);
 timer.reset();
 assert.ok(timer.due(5000,60));
 assert.ok(timer.delta<.017);
});
test('Stationary and removed instances skip uploads, packed slots track changes',()=>{
 const mesh=new InstancedMesh(undefined,undefined,2);
 const m=new Matrix4().makeTranslation(.1,.2,.3);
 writeInstance(mesh,0,m);
 writeInstance(mesh,1,m.makeTranslation(2,3,4));
 flushInstances(mesh);
 assert.equal(mesh.instanceMatrix.version,1);
 mesh.count=1;
 writeInstance(mesh,0,m.makeTranslation(.1,.2,.3));
 flushInstances(mesh);
 assert.equal(mesh.instanceMatrix.version,1);
 writeInstance(mesh,0,m.makeTranslation(2,3,4));
 flushInstances(mesh);
 assert.equal(mesh.instanceMatrix.version,2);
 mesh.count=0;
 flushInstances(mesh);
 assert.equal(mesh.visible,false);
 assert.equal(mesh.instanceMatrix.version,2);
});
import {fpsLimit} from '../src/valley/frame-settings.js';

test('FPS field handles empty, unlimited, invalid, fractional and bounded values',()=>{
 for(const [raw,value] of [['',0],['0',0],['-2',15],['1',15],['15',15],['91.6',92],['invalid',88],['1001',1000]]){
  assert.equal(fpsLimit(raw,88),value);
 }
});

test('Independent deadlines and unlimited pacing include rates above 60',()=>{
 for(const rate of [0,15,30,59,60,83,120,144,240,500,1000]){
  const clock=new FramePacer();
  let count=0;
  for(let t=0;t<10000;t++)if(clock.due(t,rate))count++;
  assert.ok(Math.abs(count-(rate||1000)*10)<=1,rate+' FPS yielded '+count);
  clock.reset();
  assert.equal(clock.due(30000,rate),true);
  assert.equal(clock.delta,0);
 }
});

test('At a 15 FPS cap, ordinary frame intervals retain simulation time',()=>{
 const clock=new FramePacer();
 let seconds=0;
 for(let i=0;i<=750;i++)if(clock.due(i*1000/75,15))seconds+=clock.delta;
 assert.ok(Math.abs(seconds-10)<.001);
});
