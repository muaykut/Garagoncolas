import * as T from 'three';
import map from '../../shared/settlement.json';
import {pos} from './world-geometry.js';

export function harvestModels(scene){
 const rock=new T.DodecahedronGeometry(1),branch=new T.CylinderGeometry(.65,1,1,7),leaf=new T.OctahedronGeometry();
 const materials=new Map();
 return map.nodes.map(node=>{
  const root=new T.Group();root.position.set(...pos(node.x,node.y));scene.add(root);
  function part(shape,color,x,y,z,w,h,d){
   if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.84}));
   const m=new T.Mesh(shape,materials.get(color));m.position.set(x,y,z);m.scale.set(w,h,d);
   m.castShadow=m.receiveShadow=true;root.add(m);return m;
  }
  if(node.item==='green_wood'){
   for(let i=0;i<3;i++)part(branch,0x755239,0,.15+(i===2?.23:0),i===2?0:i*.3-.15,.17,1.4,.17).rotation.z=1.57;
  }else if(['herb','hemp_fiber'].includes(node.item)){
   for(let i=0;i<7;i++){
    const a=i*2.4,x=Math.cos(a)*.22,z=Math.sin(a)*.22;
    part(leaf,0x688b42,x,.25,z,.13,.4,.11).rotation.z=-x*3;
    part(rock,node.item==='herb'?0xdeb955:0xae91bb,x*1.7,.61,z*1.7,.08,.14,.08);
   }
  }else if(node.item==='fish'){
   part(branch,0x815535,0,.63,0,.05,1.5,.05).rotation.z=.35;
   part(rock,0xde6030,-.22,1.35,0,.09,.13,.09);
  }else{
   part(rock,0x585a55,0,.16,0,.66,.5,.54);
   for(let i=0;i<5;i++)part(leaf,node.item==='iron_ore'?0xba7143:0xacc2c8,Math.sin(i*2)*.36,.48,Math.cos(i*2)*.28,.14,.27,.12).rotation.z=Math.sin(i)*.7;
  }
  return {node,root};
 });
}
