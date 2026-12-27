// All levels share Wolfmark's rig. Only switch body visibility, never restart a clip.
export function wolfLevels(root){
 const levels=['Wolfmark','Wolfmark_LOD1','Wolfmark_LOD2'].map(name=>root.getObjectByName(name));
 if(!levels[1]&&!levels[2])return null;
 if(!levels.every(m=>m?.isSkinnedMesh))throw Error('Wolfmark LOD eksik');
 let active=-1;
 function update(distance){
  // Separate enter/exit distances prevent rapid changes around a threshold.
  const near=active===0?8.5:8,far=active===2?19:20;
  const next=distance<near?0:distance<far?1:2;
  if(active!==next){
   levels.forEach((mesh,i)=>mesh.visible=i===next);
   active=next;
  }
  return active;
 }
 update(0);
 return update;
}
