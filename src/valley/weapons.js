import {mount} from './grip.js';
import {longbow} from './archery.js';
import * as T from 'three';

// Mount equipment at the animated grip. The reference staff has its own skin.
export function wear(root,weapon,offhand,level=0){
 const key=[weapon,offhand,level].join(':');
 if(root.userData.loadout===key)return;
 root.userData.loadout=key;
 const staff=['occultist_lifestaff','arcanist_firestaff'].includes(weapon);
 root.traverse(o=>{if(o.name.startsWith('Staff'))o.visible=staff});
 const steel=0x99aaa9,wood=0x684326,gold=0xc99a4a;
 for(const [name,item] of [['L_Hand',weapon],['R_Hand',offhand]]){
  const hand=root.getObjectByName(name);
  if(!hand)continue;
  const old=hand.getObjectByName('grip');
  if(old){hand.remove(old);old.traverse(o=>{if(o.isMesh){o.material.dispose();o.geometry.dispose()}})}
  if(!item||name==='L_Hand'&&staff&&root.getObjectByName('Staff'))continue;
  const g=new T.Group();g.name='grip';hand.add(g);
  const side=name==='L_Hand'?1:-1;
  mount(g,side>0?'L':'R');
  const add=(geo,color,y=0)=>{
   const m=new T.Mesh(geo,new T.MeshStandardMaterial({color,metalness:.42,roughness:.48}));
   m.castShadow=true;m.position.y=y;g.add(m);return m;
  };
  const box=(x,y,z,c,at)=>add(new T.BoxGeometry(x,y,z),c,at);
  if(item.endsWith('_shield')){
   add(new T.CylinderGeometry(.4,.38,.09,12),steel).rotation.z=Math.PI/2;
  }else if(/orb|focus/.test(item)){
   const orb=add(new T.IcosahedronGeometry(.125,1),0x61d9cb);orb.material.emissive.setHex(0x257e77);
  }else if(item.endsWith('_bow')){
   longbow(g);
  }else if(item.endsWith('_musket')){
   box(.1,.61,.12,wood,-.09);box(.06,.94,.065,steel,.53);
  }else if(/hammer|axe|hatchet|spear|staff/.test(item)){
   const spear=item.endsWith('spear')||staff,size=spear?1.8:item.endsWith('hammer')?1.15:.66;
   box(.06,size,.06,wood,size*.22);
   if(spear)add(new T.ConeGeometry(.1,.4,6),steel,size*.72+.2);
   else box(size*.45,.22,.16,steel,size*.68);
  }else{
   const size=item.endsWith('dagger')?.32:.88;
   add(new T.CylinderGeometry(.024,.026,.19,12),wood,.005);
   add(new T.CylinderGeometry(.032,.031,.022,12),gold,-.089);
   box(.205,.027,.046,gold,.099);
   add(new T.ConeGeometry(.058,size,4),steel,.11+size/2);
  }
  if(side>0&&level)g.traverse(o=>{
   if(o.material?.emissive){o.material.emissive.setHex(0x26efdc);o.material.emissiveIntensity=level*.095}
  });
 }
}
