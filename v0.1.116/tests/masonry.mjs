import assert from 'node:assert/strict';
import {BufferGeometry,BufferAttribute} from 'three';
import {terrain} from '../src/valley/world-geometry.js';
import {meshArrays} from '../src/realm/mesh-arrays.js';
import {projectCity} from '../src/valley/masonry.js';

const data=meshArrays(terrain(20,20,true,null,[],false),true);
const g=new BufferGeometry();
for(const [k,v] of Object.entries(data))g.setAttribute(k,new BufferAttribute(v,3));
const before=data.position.slice();
projectCity(g);
assert.deepEqual(data.position,before);
assert.equal(g.index.count,before.length/3);
assert.equal(new Set(g.index.array).size,g.index.count);
assert.equal(g.groups.length,7);
for(const group of g.groups){
 assert.ok(group.count>0);
 for(let i=group.start;i<group.start+group.count;i+=3){
  const a=g.index.getX(i);
  assert.equal(g.index.getX(i+1),a+1);
  assert.equal(g.index.getX(i+2),a+2);
  const type=data.surfaceUV[a*3+2];
  assert.equal(group.materialIndex,type<14?0:type-13);
 }
}
assert.ok(g.attributes.uv.array.every(Number.isFinite));
console.log('Town surface groups, positions, UVs and triangle winding passed');
g.dispose();