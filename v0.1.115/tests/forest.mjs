import assert from 'node:assert/strict';
import {MeshStandardMaterial} from 'three';
import {ground} from '../src/valley/forest.js';
import {terrainHeight} from '../src/valley/world-geometry.js';

const mat=new MeshStandardMaterial();
const a=ground(1,1,mat).geometry,b=ground(2,1,mat).geometry;
const stride=a.parameters.widthSegments+1;
let max=0;
for(let i=0;i<a.attributes.position.count;i++){
 const p=a.attributes.position;
 const diff=Math.abs(p.getY(i)-terrainHeight(p.getX(i),p.getZ(i)));
 max=Math.max(max,diff);
 if(i%stride===stride-1){
  for(const attr of ['position','normal','color','uv']){
   const x=a.attributes[attr],y=b.attributes[attr];
   for(let j=0;j<x.itemSize;j++)assert.equal(x.getComponent(i,j),y.getComponent(i-stride+1,j));
  }
 }
}
assert(max>.003&&max<=.02251);
console.log('Ground tile continuity and visual displacement passed',max);
a.dispose();b.dispose();mat.dispose();
