import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {animateHero} from '../valley/rig.js';
import {wear} from '../valley/weapons.js';
import {dress} from '../valley/art-direction.js';

export function coastalHero(avatar,atlas){
 const bones=new Map(),fallback=[...avatar.children];
 let root=null;
 new GLTFLoader().load('/assets/models/warden.glb',model=>{
   root=model.scene;
   root.traverse(o=>{
     if(o.isBone)bones.set(o.name,o);
     if(!o.isMesh)return;
     o.frustumCulled=false;
     dress(o,atlas);
     if(o.name.startsWith('Staff'))o.geometry.translate(-.23,0,0);
   });
   for(const part of fallback)part.visible=false;
   avatar.add(root);
 });
 return {
   grip:()=>bones.get('L_Hand'),
   update(gear,walk,attack,dodge,time){
     if(!root)return;
     wear(root,gear.weapon,gear.offhand);
     animateHero(bones,{walk,attack,dodge,phase:time*.012},time);
   }
 };
}
