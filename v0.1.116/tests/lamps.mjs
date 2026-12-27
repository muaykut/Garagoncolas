import assert from 'node:assert/strict';
import {predictPosition} from '../src/valley/world-geometry.js';

for(const [cx,cy] of [[440,420],[280,440]]){
 for(const side of [-1,1])for(const offset of [-6,-4,-1,1,4,6]){
  const p={x:cx-15*side,y:cy+offset};
  for(let i=0;i<44;i++){
   predictPosition(p.x,p.y,side,0,p);
   assert.ok(Math.hypot(p.x-cx,p.y-cy)>=6.999);
  }
  assert.ok((p.x-cx)*side>7);
 }
 const p=predictPosition(cx-12,cy,20,0);
 assert.ok(p.x<=cx-7);
}
console.log('Lamppost clearance and head-on blocking passed');