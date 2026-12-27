import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AnimationMixer,Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {wolfLevels} from '../src/valley/wolf-levels.js';
import {articulate} from '../src/valley/grip.js';
import {wear} from '../src/valley/weapons.js';

globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:2048,height:2048});
const dir=new URL('../public/assets/models/',import.meta.url);
const manifest=JSON.parse(readFileSync(new URL('manifest.json',dir)));
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
async function load(name){
 const b=readFileSync(new URL(name,dir));
 return loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'');
}
const base=await load('wolfmark.glb'),lod=await load(manifest['hero:local'].file);
const levels=wolfLevels(lod.scene);
const bodies=['Wolfmark','Wolfmark_LOD1','Wolfmark_LOD2'].map(n=>lod.scene.getObjectByName(n));
const source=base.scene.getObjectByName('Wolfmark').geometry.attributes;
const key=(a,i)=>a.position.getX(i)+','+a.position.getY(i)+','+a.position.getZ(i);
const wanted=new Map();
for(const [level,mesh] of bodies.entries()){
 const {attributes:a,index}=mesh.geometry;
 assert.equal(index.count,[100000,30000,8000][level]*3);
 for(const i of index.array)assert.ok(i<a.position.count);
 for(let i=0;i<a.position.count;i++){
  const k=key(a,i);
  if(!wanted.has(k))wanted.set(k,[]);
  wanted.get(k).push([a,i]);
 }
}
for(let i=0;i<source.position.count;i++){
 const k=key(source,i),items=wanted.get(k);
 if(!items)continue;
 for(let j=items.length-1;j>=0;j--){
  const [a,v]=items[j];
  if(['uv','normal','skinWeight','skinIndex'].every(name=>{
   for(let c=0;c<a[name].itemSize;c++)if(a[name].getComponent(v,c)!==source[name].getComponent(i,c))return false;
   return true;
  }))items.splice(j,1);
 }
 if(!items.length)wanted.delete(k);
}
assert.equal(wanted.size,0,'LOD vertex attributes differ from source');
for(const [distance,expected] of [[5,0],[8.2,0],[12,1],[8.2,1],[24,2],[19.5,2],[12,1],[5,0]]){
 assert.equal(levels(distance),expected);
 assert.deepEqual(bodies.map(m=>m.visible),[0,1,2].map(i=>i===expected));
}
for(const model of [base,lod]){
 const hands=articulate(model.scene);
 hands.L(.96);hands.R(.06);
 wear(model.scene,'ranger_bow','ranger_dagger');
 model.mixer=new AnimationMixer(model.scene);
 model.parts=[];
 model.scene.traverse(o=>{if(o.isBone||o.name==='grip')model.parts.push(o)});
 assert.equal(model.parts.length,31);
}
for(const body of bodies){
 assert.equal(body.skeleton,bodies[0].skeleton);
 const {skinWeight:w,skinIndex:s}=body.geometry.attributes;
 const fingers=new Set();
 for(let i=0;i<w.count;i++){
  let total=0;
  for(let j=0;j<4;j++){
   const bone=s.getComponent(i,j),weight=w.getComponent(i,j);
   assert.ok(bone<29&&weight>=0);
   if(bone>=19&&weight>0)fingers.add(bone);
   total+=weight;
  }
  assert.ok(Math.abs(total-1)<.005);
 }
 assert.equal(fingers.size,10);
}
for(const name of ['idle','walk','run']){
 for(const m of [base,lod]){
  m.mixer.stopAllAction();
  m.clip=m.animations.find(c=>c.name===name);
  m.mixer.clipAction(m.clip).play();
 }
 for(let i=0;i<60;i++){
  levels([5,12,24][i%3]);
  for(const m of [base,lod]){
   m.mixer.setTime(m.clip.duration*i/60);
   m.scene.updateMatrixWorld(true);
  }
  for(let j=0;j<base.parts.length;j++){
   assert.deepEqual(base.parts[j].matrixWorld.elements,lod.parts[j].matrixWorld.elements);
  }
  for(const mesh of bodies){
   for(const bone of [4,8,15,19,24]){
    const vertex=mesh.userData.samples??={};
    if(vertex[bone]===undefined){
     const {skinIndex:s,skinWeight:w}=mesh.geometry.attributes;
     for(let v=0;v<s.count;v++)if((s.getX(v)===bone&&w.getX(v)>.4)||(s.getY(v)===bone&&w.getY(v)>.4)){vertex[bone]=v;break}
    }
    assert.ok(Number.isInteger(vertex[bone]));
    assert.ok(mesh.getVertexPosition(vertex[bone],new Vector3()).toArray().every(Number.isFinite));
   }
  }
 }
 console.log(name,'60 poses, both grips and three LODs OK');
}
