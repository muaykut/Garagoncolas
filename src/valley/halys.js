import {ParpaliPool} from './parpali.js';
import {bodyMaps} from './parpali-texture.js';
import {halysBoxes} from './ballistics.js';
import {halysGeometry} from './halys-geometry.js';
import {halysMaps} from './halys-texture.js';

const profile={
 geometry:halysGeometry,boxes:halysBoxes,
 finish([body,shell,eyes],elite){
  body.metalness=elite?.18:.09;
  body.vertexColors=true;
  body.color.set(elite?0xa88c94:0xffffff);
  shell.metalness=elite?.30:.12;
  shell.vertexColors=false;
  shell.emissive.set(0x000000);
  shell.normalScale.setScalar(.94);
  eyes.vertexColors=false;
  eyes.color.set(elite?0x922b13:0x682f1a);
  eyes.emissive.set(elite?0xff450b:0xc04210);
  eyes.emissiveIntensity=elite?.31:.105;
  eyes.roughness=.47;
 }
};
// Produce full detail off the simulation thread. Every instance of a
// variant uses the same texture objects, including during the first upload.
export function createHalysPool(scene,anisotropy=4){
 const jobs=new Set();
 function shell(elite){
  if(typeof Worker==='undefined')return halysMaps(anisotropy,elite);
  let worker;
  try{worker=new Worker(new URL('./halys-worker.js',import.meta.url),{type:'module'})}
  catch{return halysMaps(anisotropy,elite)}
  const maps=halysMaps(anisotropy,elite,256);
  const finish=images=>{
   if(!jobs.delete(worker))return;
   worker.terminate();
   const textures=[maps.map,maps.normalMap,maps.aoMap];
   for(let i=0;i<textures.length;i++){
    const texture=textures[i];
    texture.dispose();texture.image=images[i];texture.needsUpdate=true;
   }
  };
  jobs.add(worker);
  worker.onmessage=e=>finish(e.data);
  worker.onerror=()=>{
   if(!jobs.has(worker))return;
   const full=halysMaps(anisotropy,elite);
   finish([full.map.image,full.normalMap.image,full.aoMap.image]);
  };
  worker.postMessage(elite);
  return maps;
 }
 const body=bodyMaps(anisotropy);
 const pool=new ParpaliPool(scene,anisotropy,shell(false),body,()=>({wing:shell(true),body}),profile);
 const release=pool.dispose.bind(pool);
 pool.dispose=()=>{
  for(const worker of jobs)worker.terminate();
  jobs.clear();release();
 };
 return pool;
}
