import assert from 'node:assert/strict';
import * as T from 'three';
import {pineVisibility} from '../src/valley/scenery-batches.js';
const batch=()=>new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),2);
const near=batch(),far=batch(),visibility=pineVisibility(near,far);
const view=new T.PerspectiveCamera(55,1,.1,100),frustum=new T.Frustum(),sun=new T.Vector3(100,0,0);
const rebuild=z=>visibility.rebuild(new Map([[0,{obj:{visible:true},pines:[{x:0,y:0,z,height:1,yaw:0}]}]]),1);
function update(){
 view.updateMatrixWorld();
 frustum.setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse));
 visibility.update(view,frustum,sun);
}
rebuild(-50);update();assert.equal(far.count,1);
const version=far.instanceMatrix.version;
update();assert.equal(far.instanceMatrix.version,version);
rebuild(-41);update();assert.equal(near.count,1);
view.rotation.y=Math.PI;update();assert.equal(near.count,0);
sun.set(0,0,-41);update();assert.equal(near.count,1);
for(const b of [near,far]){b.geometry.dispose();b.material.dispose();b.dispose()}