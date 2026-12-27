import * as T from 'three';

// Quantize in the shadow camera's orthonormal basis, including oblique sunlight.
export function shadowTracker(sun){
 const offset=new T.Vector3(-31,18,-17);
 const back=offset.clone().normalize();
 const right=new T.Vector3().crossVectors(sun.shadow.camera.up,back).normalize();
 const up=new T.Vector3().crossVectors(back,right);
 const {camera,mapSize}=sun.shadow;
 const dx=(camera.right-camera.left)/mapSize.x,dy=(camera.top-camera.bottom)/mapSize.y;
 const target=sun.target.position;
 return (x,y,z)=>{
  target.set(x,y,z);
  const u=target.dot(right),v=target.dot(up);
  target.addScaledVector(right,Math.round(u/dx)*dx-u);
  target.addScaledVector(up,Math.round(v/dy)*dy-v);
  sun.position.copy(target).add(offset);
 };
}

const treated=new WeakSet(),filtered=new WeakSet();
export function stabilizeCharacter(mesh,renderer){
 for(const mat of Array.isArray(mesh.material)?mesh.material:[mesh.material]){
  if(!mat?.isMeshStandardMaterial||treated.has(mat))continue;
  treated.add(mat);
  for(const tex of [mat.normalMap,mat.roughnessMap]){
   if(!tex||filtered.has(tex))continue;
   filtered.add(tex);
   tex.colorSpace=T.NoColorSpace;tex.generateMipmaps=true;
   tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
   tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());tex.needsUpdate=true;
  }
  // With scene.environment Three r170 overwrites the per-material intensity.
  // Attenuate only indirect specular, leaving diffuse sky fill unchanged.
  mat.envMapIntensity=.48;
  if(mat.normalMap)mat.normalScale.multiplyScalar(.74);
  const compile=mat.onBeforeCompile,cacheKey=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>cacheKey+'-stable-character';
  mat.onBeforeCompile=function(shader,context){
   compile.call(this,shader,context);
   shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',
    '#include <lights_fragment_end>\n reflectedLight.indirectSpecular*=.67;').replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    vec3 dxN=dFdx(normal),dyN=dFdy(normal);
    float variance=min(.16,.28*(dot(dxN,dxN)+dot(dyN,dyN)));
    float floorR=mix(.72,.53,metalnessFactor);
    roughnessFactor=min(1.,sqrt(max(floorR*floorR,roughnessFactor*roughnessFactor)+variance));
   `);
  };
  mat.needsUpdate=true;
 }
}