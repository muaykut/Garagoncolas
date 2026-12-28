import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {AnimationMixer} from 'three';

const models=new URL('../public/assets/models/',import.meta.url);
function read(name){
 const file=readFileSync(new URL(name,models));
 const end=20+file.readUInt32LE(12);
 const doc=JSON.parse(file.subarray(20,end));
 return {file,doc,bin:file.subarray(end+8)};
}
const original=read('wolfmark.glb');
const packed=read('wolfmark.meshopt.glb');
assert.ok(packed.file.length<original.file.length);
await MeshoptDecoder.ready;
const ext='EXT_meshopt_compression';
assert.ok(packed.doc.extensionsRequired.includes(ext));
for(const key of ['accessors','meshes','nodes','skins','animations','materials','textures','images']){
 assert.deepEqual(packed.doc[key],original.doc[key],key);
}
for(const [i,v] of original.doc.bufferViews.entries()){
 const view=packed.doc.bufferViews[i],stream=view.extensions?.[ext];
 const range=stream||view;
 const bytes=packed.bin.subarray(range.byteOffset,range.byteOffset+range.byteLength);
 const decoded=stream?await MeshoptDecoder.decodeGltfBufferAsync(stream.count,stream.byteStride,bytes,stream.mode,stream.filter):bytes;
 assert.ok(original.bin.subarray(v.byteOffset,v.byteOffset+v.byteLength).equals(decoded),'bufferView '+i);
}

// Browser screenshots check textures. Here the actual Three.js mixer samples each clip.
globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:2048,height:2048});
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
async function load({file}){
 const {scene,animations}=await loader.parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.length),'');
 const bones=[];
 scene.traverse(o=>{if(o.isBone)bones.push(o)});
 assert.equal(bones.length,19);
 return {scene,bones,animations,mixer:new AnimationMixer(scene)};
}
const pair=await Promise.all([load(original),load(packed)]);
for(const name of ['idle','walk','run']){
 const poses=pair.map(({scene,bones,animations,mixer})=>{
  mixer.stopAllAction();
  const clip=animations.find(c=>c.name===name);
  mixer.clipAction(clip).reset().play();
  return frame=>{
   mixer.setTime(clip.duration*frame/60);
   scene.updateMatrixWorld(true);
   return bones.flatMap(b=>b.matrixWorld.elements);
  };
 });
 const first=poses[0](0);
 let moving=false;
 for(let i=0;i<60;i++){
  const a=poses[0](i),b=poses[1](i);
  assert.deepEqual(a,b,name+' frame '+i);
  assert.ok(b.every(Number.isFinite));
  moving ||= a.some((v,j)=>Math.abs(v-first[j])>1e-5);
 }
 assert.ok(moving,name+' static');
 console.log(name,'60 poses matched');
}
