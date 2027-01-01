import {attachEyelids} from './TarcitEyelids.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import {Vector3,Sphere} from 'three';

// The inverse binds are stored in the GLB in its own metres. Parent its
// palette to the existing IK controls rather than animating a second rig.
export function fit(body,controls){
 const bones=body.skeleton.bones;
 if(bones.length!==15||!body.geometry.attributes.skinWeight)throw Error('Invalid Tarcit skin');
 const down=new Vector3(0,-1,0),axis=new Vector3();
 const offsets=bones.map(b=>b.position.clone());
 for(let i=0;i<bones.length;i++){
  const b=bones[i],j=controls[i];
  j.add(b);b.position.set(0,0,0);b.quaternion.identity();
  const slot=(i-3)%6;
  if(i<3){
   b.scale.setScalar([1.68,1.59,1.7][i]);
   if(i===2)b.position.set(0,-.16,-.015);
  }else if(slot===2||slot===5){
   b.scale.setScalar(slot===2?1.42:1.52);
   if(slot===2)b.quaternion.setFromUnitVectors(axis.subVectors(offsets[i],offsets[i-1]).normalize(),down);
   if(slot===5)b.position.y=.026;
  }else{
   axis.subVectors(offsets[i+1],offsets[i]);
   const scale=(slot<2?.52:.792)/axis.length();
   b.quaternion.setFromUnitVectors(axis.normalize(),down);
   b.scale.setScalar(slot<2?1.65:1.68);
   // Apply length along the aligned segment, keeping the armor width.
   b.updateMatrix();
   const k=scale/b.scale.y;
   for(const row of [1,5,9])b.matrix.elements[row]*=k;
   b.matrixAutoUpdate=false;
  }
 }
 body.boundingSphere=new Sphere(new Vector3(0,1.55,0),3.5);
}

export function mountKnight({root,chest,head,cape,sword,limbs,fallback}){
 const lids=root.userData.tarcitLids={value:0};
 let disposed=false,asset=null,legacy=null;
 const decoder=new DRACOLoader().setDecoderPath('/assets/models/tarcit/draco/').setWorkerLimit(1);
 const loader=new GLTFLoader().setDRACOLoader(decoder);
 function free(obj){
  const resources=new Set();
  obj.traverse(m=>{
   if(m.geometry)resources.add(m.geometry);
   if(m.skeleton)resources.add(m.skeleton);
   if(m.material){
    resources.add(m.material);
    for(const v of Object.values(m.material))if(v?.isTexture)resources.add(v);
   }
  });
  for(const r of resources){r.dispose();if(r.isTexture)r.image?.close?.()}
 }
 const ready=loader.loadAsync('/assets/models/tarcit/Tarcit.glb').then(({scene})=>{
  if(disposed){free(scene);return}
  const body=scene.getObjectByName('Tarcit'),weapon=scene.getObjectByName('Greatsword');
  if(!body?.isSkinnedMesh||!weapon?.isMesh){free(scene);throw Error('Missing Tarcit mesh')}
  fit(body,[chest,head,cape,...limbs.flatMap(l=>[l.upper,l.arm,l.hand,l.thigh,l.calf,l.foot])]);
  attachEyelids(body.material,lids);
  root.add(body);sword.add(weapon);
  weapon.position.set(0,0,0);weapon.quaternion.identity();weapon.scale.setScalar(2.35);
  for(const m of [body,weapon]){
   m.castShadow=m.receiveShadow=true;
   for(const v of Object.values(m.material))if(v?.isTexture)v.anisotropy=4;
  }
  asset={body,weapon};
  root.userData.model='Tarcit.glb';
 }).catch(error=>{
  if(!disposed){
   console.warn('Tarcit GLB fallback',error);
   legacy=fallback();
  }
 }).finally(()=>decoder.dispose());
 return {ready,pose(intensity){
  if(!asset)return;
  // The gauntlet mesh includes the wrist. Keep the wrist in line with
  // the forearm while the palm centres stay on the two IK grip targets.
  for(const l of limbs)if(l?.hand&&l.arm)l.hand.quaternion.copy(l.arm.quaternion);
  asset.weapon.material.emissiveIntensity=intensity;
 },dispose(){
  disposed=true;
  if(asset){free(root);asset=null}
  legacy?.();legacy=null;
 }};
}