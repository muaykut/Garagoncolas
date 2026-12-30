import * as T from 'three';

export function photoSet(name){
 const path='/assets/masonry/'+name+'_';
 return {map:path+'Diffuse.jpg',normalMap:path+'nor_gl.jpg',roughnessMap:path+'arm.jpg',
  aoMap:path+'arm.jpg',bumpMap:path+'Displacement.jpg'};
}

// Scene-local ownership. The packed ARM image is shared by roughness and AO.
export function pbrPool(renderer){
 const textures=new Map(),materials=new Map(),owned=new Set(),jobs=[];
 const loader=new T.TextureLoader(),limit=Math.min(8,renderer.capabilities.getMaxAnisotropy());
 let closed=false;
 function configure(t,color){
  t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=limit;
  t.colorSpace=color?T.SRGBColorSpace:T.NoColorSpace;t.needsUpdate=true;
  owned.add(t);return t;
 }
 function load(url,color){
  if(!url)return null;
  const key=(color?'rgb:':'data:')+url;
  if(!textures.has(key))textures.set(key,loader.loadAsync(url).then(t=>{
   if(closed){t.dispose();return null}
   return configure(t,color);
  }).catch(()=>null));
  return textures.get(key);
 }
 function material(name,urls,profile,backup,shader){
  if(closed)throw Error('Disposed surface pool');
  if(materials.has(name))return materials.get(name);
  const {scale,ao,env,...settings}=profile;
  const mat=new T.MeshStandardMaterial({name,vertexColors:true,roughness:1,metalness:0,
   aoMapIntensity:ao,envMapIntensity:env,...settings});
  mat.normalScale.setScalar(scale);mat.bumpScale=.014;
  mat.onBeforeCompile=s=>{
   shader?.(s);
   // StandardMaterial prioritises normalMap over bumpMap. Read the height
   // separately for relief shading without moving vertices or collision planes.
   s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
    #include <map_fragment>
    float reliefHeight=.5;
    #ifdef USE_BUMPMAP
     reliefHeight=texture2D(bumpMap,vBumpMapUv).r;
     diffuseColor.rgb*=mix(.79,1.09,smoothstep(.1,.79,reliefHeight));
    #endif
   `);
  };
  mat.customProgramCacheKey=()=>name;
  materials.set(name,mat);owned.add(mat);
  const keys=['map','normalMap','roughnessMap','aoMap','bumpMap'];
  jobs.push(Promise.all(keys.map(k=>load(urls[k],k==='map'))).then(images=>{
   if(closed)return;
   let generated;
   const fallback=new Map();
   keys.forEach((key,i)=>{
    if(images[i]){mat[key]=images[i];return}
    generated??=backup();
    const ref=key==='aoMap'?'roughnessMap':key;
    if(!fallback.has(ref)){
     const source=generated[ref]||generated.map;
     const canvas=document.createElement('canvas');canvas.width=canvas.height=1024;
     const ctx=canvas.getContext('2d');
     if(source.data)ctx.putImageData(source,0,0);
     else ctx.drawImage(source.image,0,0,1024,1024);
     if(key==='bumpMap'){
      const h=ctx.getImageData(0,0,1024,1024);
      for(let j=0;j<h.data.length;j+=4)h.data[j]=h.data[j+1]=h.data[j+2]=h.data[j+1];
      ctx.putImageData(h,0,0);
     }
     fallback.set(ref,configure(new T.CanvasTexture(canvas),key==='map'));
    }
    mat[key]=fallback.get(ref);
   });
   if(generated)for(const item of Object.values(generated))item.dispose?.();
   mat.needsUpdate=true;
  }));
  return mat;
 }
 return {material,owns:x=>owned.has(x),ready:()=>Promise.all(jobs),dispose(){
  closed=true;for(const x of owned)x.dispose();owned.clear();textures.clear();materials.clear();jobs.length=0;
 }};
}