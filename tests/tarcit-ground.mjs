import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {prepareGround,placeGround,groundY} from '../src/boss/TarcitGround.js';
import {TarcitMeteorFX} from '../src/boss/TarcitMeteorFX.js';
import {meteor} from '../shared/tarcit-meteor.js';

test('Tarcit ground follows mosaic, stepped throne and south stairs without changing depth globally',()=>{
  assert.equal(groundY(0,0),35.012);
  assert.equal(groundY(47,0),35);
  assert.equal(groundY(0,-39),35.25);
  assert.equal(groundY(0,-46),37.475);
  assert.ok(groundY(0,57)>33 && groundY(0,57)<34);
  const mesh=prepareGround(new T.Mesh(new T.PlaneGeometry(2,2,24,24).rotateX(-Math.PI/2),new T.MeshBasicMaterial()));
  assert.ok(mesh.material.polygonOffset && mesh.material.depthTest && !mesh.material.depthWrite && mesh.renderOrder>0);
  const pos=mesh.geometry.attributes.position,v=new T.Vector3();
  for(const z of [-41,57]){
    placeGround(mesh,.14,z,2,3,.57);
    mesh.updateMatrixWorld();
    for(let i=0;i<pos.count;i++){
      v.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld);
      assert.ok(Math.abs(v.y-groundY(v.x,v.z)-.065)<1e-5);
    }
    const version=pos.version;
    placeGround(mesh,.14,z,2,3,.57);
    assert.equal(pos.version,version);
  }
  mesh.geometry.dispose();mesh.material.dispose();
});
test('Tarcit meteor ground buffers stay bounded and release on dispose',()=>{
  const scene=new T.Scene(),fx=new TarcitMeteorFX(scene);
  const e={start:0,x:0,y:35,z:0,angle:0,targets:Array.from({length:meteor.count},()=>({x:0,y:35,z:-39}))};
  let released=0;
  for(const m of [fx.front,fx.marks])m.geometry.addEventListener('dispose',()=>released++);
  for(const fps of [30,60,144]){
    for(let i=0;i<meteor.end*fps;i++){
      fx.update(e,i*1000/fps);
      for(const m of [fx.front,fx.marks])assert.ok(m.geometry.instanceCount<=m.geometry.attributes.originSize.data.count);
    }
    assert.ok(fx.front.visible);
  }
  fx.dispose();assert.equal(released,2);assert.equal(scene.children.length,0);
});
