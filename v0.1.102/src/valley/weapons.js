import * as T from 'three';

// Mount equipment at the animated grip. The reference staff has its own skin.
export function wear(root,weapon,offhand){
 const key=[weapon,offhand].join(':');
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
  if(!item||name==='L_Hand'&&staff)continue;
  const g=new T.Group();g.name='grip';hand.add(g);
  g.position.set(0,-.05,.055);g.rotation.x=.51;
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
   add(new T.TorusGeometry(.54,.035,6,32,Math.PI),wood).rotation.z=-Math.PI/2;
   g.position.x-=.54;box(.009,1.08,.009,gold,0);
  }else if(item.endsWith('_musket')){
   box(.1,.61,.12,wood,-.09);box(.06,.94,.065,steel,.53);g.rotation.x=1.34;
  }else if(/hammer|axe|hatchet|spear/.test(item)){
   const spear=item.endsWith('spear'),size=spear?1.8:item.endsWith('hammer')?1.15:.66;
   box(.06,size,.06,wood,size*.22);
   if(spear)add(new T.ConeGeometry(.1,.4,6),steel,1.38);
   else box(size*.45,.22,.16,steel,size*.68);
  }else{
   const size=item.endsWith('dagger')?.32:.88;
   box(.055,.29,.055,wood,0);box(.32,.045,.06,gold,.13);
   add(new T.ConeGeometry(.085,size,4),steel,.14+size/2);
  }
 }
}
