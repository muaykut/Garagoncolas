import assert from 'node:assert/strict';
import * as T from 'three';
import {ParpaliPool} from '../src/valley/parpali.js';
import {readFileSync} from 'node:fs';
const defs=JSON.parse(readFileSync(new URL('../shared/enemies.json',import.meta.url)));
assert.deepEqual(defs.map(m=>[m.spawn.x,m.spawn.z]),[[-38,29],[-26,42],[-12,49],[2,43],[14,49],[28,36],[40,53],[-43,58]]);
for(const [i,m] of defs.entries()){
 assert.equal(m.name,'Parpali');assert.equal(m.id,'parpali_scout_0'+(i+1));
 assert.deepEqual([m.level,m.maxHp,m.attack,m.armor,m.respawnMs],
  i<2||i===7?[3,100,8,1,18000]:i<5?[4,115,9,2,20000]:[5,135,11,3,24000]);
}
const scene=new T.Scene(),pool=new ParpaliPool(scene,1,{normalMap:new T.Texture()},{},()=>({body:{},wing:{}}));
const r=pool.acquire(),q={insect:r,src:{swingStart:1000},a:0,b:0,h:0,seed:0,angle:0};
assert.equal(r.legs.length,6);assert.equal(r.wings.length,2);
assert.ok(pool.near.index.count>pool.far.index.count);
for(const g of [pool.near,pool.far]){
 assert.equal(g.groups.length,3);
 for(const n of g.attributes.skinIndex.array)assert.ok(n<r.bones.length);
}
function draw(t,d=0){
 pool.begin(t);r.mesh.visible=false;pool.draw(q,d,t,t);pool.end();
 scene.updateMatrixWorld(true);
 return r.needle.localToWorld(new T.Vector3(0,-.59,.63)).z;
}
const idle=draw(900),peak=draw(1350);
assert.ok(peak>idle+.7*.25);assert.ok(draw(1700)<peak);
q.walk=true;draw(2000);assert.ok(r.legs[0].hip.rotation.y*r.legs[1].hip.rotation.y<0);
q.walk=false;draw(2100,160000);assert.equal(pool.batches[1].count,1);

assert.deepEqual(r.mesh.scale.toArray(),[.25,.25,.25]);
const size=new T.Vector3(),original=new T.Vector3();
r.mesh.boundingBox.clone().applyMatrix4(r.mesh.matrixWorld).getSize(size);
r.mesh.geometry.boundingBox.getSize(original);
assert.ok(size.distanceTo(original.multiplyScalar(.25))<1e-6);

pool.release(r,true);
assert.equal(pool.batches[1].count,0);assert.equal(pool.batches[1].visible,false);
assert.equal(r.mesh.parent,null);assert.equal(pool.free.length,0);
const near=pool.acquire();assert.notEqual(near,r);
pool.begin();pool.draw({...q,insect:near},0,3000,3000);pool.end();
assert.equal(near.mesh.visible,true);
pool.release(near,true);assert.equal(near.mesh.parent,null);assert.equal(near.mesh.visible,false);
assert.equal(pool.free.length,0);
const elite={kind:'parpali',elite:true,swingStart:0};
const a=pool.acquire(elite),b=pool.acquire(elite);
assert.equal(a.mesh.material,b.mesh.material);
assert.notEqual(a.mesh.material,pool.materials);
assert.deepEqual(a.mesh.scale.toArray(),[.25*1.8,.25*1.8,.25*1.8]);
pool.begin();
for(const insect of [a,b])pool.draw({...q,src:elite,insect},160000,4000,4000);
pool.end();
const group=pool.batches[3];
assert.equal(group.count,2);assert.equal(pool.batches[1].count,0);
pool.release(a,true);
assert.equal(group.count,1);assert.equal(group.slots[0],b);
assert.equal(b.slot,0);assert.equal(pool.free.length,0);
pool.release(b,false);
const reused=pool.acquire({kind:'parpali',elite:false});
assert.equal(reused,b);assert.equal(reused.mesh.material,pool.materials);
assert.equal(reused.mesh.scale.x,.25);
pool.release(reused,true);pool.dispose();assert.equal(scene.children.length,0);
