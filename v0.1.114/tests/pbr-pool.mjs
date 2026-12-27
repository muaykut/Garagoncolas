import assert from 'node:assert/strict';
import * as T from 'three';
import {pbrPool,photoSet} from '../src/valley/pbr-pool.js';

const original=T.TextureLoader.prototype.loadAsync;
let loads=0,releases=0;
T.TextureLoader.prototype.loadAsync=async()=>{
 loads++;
 const t=new T.Texture();
 t.addEventListener('dispose',()=>releases++);
 return t;
};
try{
 const pool=pbrPool({capabilities:{getMaxAnisotropy:()=>16}});
 const create=name=>pool.material(name,photoSet('stony_dirt_path'),{scale:.85,env:.74,ao:.86});
 const a=create('soil'),b=create('second');
 assert.equal(a,create('soil'));
 await pool.ready();
 assert.equal(loads,4);
 assert.equal(a.aoMap,a.roughnessMap);
 assert.equal(a.map,b.map);
 assert.equal(a.map.colorSpace,T.SRGBColorSpace);
 for(const t of [a.normalMap,a.aoMap,a.roughnessMap,a.bumpMap]){
  assert.equal(t.colorSpace,T.NoColorSpace);
  assert.equal(t.wrapS,T.RepeatWrapping);
  assert.equal(t.anisotropy,8);
 }
 pool.dispose();pool.dispose();
 assert.equal(releases,4);
}finally{T.TextureLoader.prototype.loadAsync=original}
