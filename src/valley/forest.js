import {pastureMask,grassMaterial} from './meadow.js';
import {photoSet} from './pbr-pool.js';
import {fishing} from '../../shared/fishing.js';
import * as T from 'three';
import {terrainHeight,noise2,trailZ,smoothstep} from './world-geometry.js';
import {foliage,surface} from './surface-paint.js';

export function forest(renderer,time,anchor,pool){
 const anisotropy=renderer.capabilities.getMaxAnisotropy();
 function texture(source,srgb){
  let canvas=source;
  if(source.data){
   canvas=document.createElement('canvas');canvas.width=source.width;canvas.height=source.height;
   canvas.getContext('2d').putImageData(source,0,0);
  }
  const t=new T.CanvasTexture(canvas);
  t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=Math.min(4,anisotropy);
  t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;
  return t;
 }
 const field=pastureMask(),blades=grassMaterial(time,anisotropy);
 const meadow=pool.material('meadow',photoSet('sparse_grass'),{scale:.84,ao:.82,env:.68},()=>surface(false,1024));
 const soil=pool.material('soil',photoSet('stony_dirt_path'),{scale:.94,ao:.84,env:1.04},
  ()=>surface(false,1024),s=>{
  s.uniforms.hoofField={value:field.map};
  s.uniforms.pastures={value:field.centers};
  s.uniforms.grassMap={value:meadow.map};
  s.uniforms.grassNormal={value:meadow.normalMap};
  s.uniforms.grassArm={value:meadow.aoMap};
  s.uniforms.grassHeight={value:meadow.bumpMap};
  s.uniforms.anchor=anchor;s.uniforms.sea={value:fishing.seaLevel};
  s.vertexShader='varying vec3 place;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nplace=position;');
  s.fragmentShader='uniform vec2 pastures[3];uniform sampler2D hoofField;uniform sampler2D grassMap,grassNormal,grassArm,grassHeight; varying vec3 place; uniform vec2 anchor; uniform float sea;\n'+s.fragmentShader.replace('#include <map_fragment>',`
    #include <map_fragment>
    vec4 printData=vec4(0.,0.,.502,.502);
    vec2 localField=place.xz-pastures[0];
    for(int k=1;k<3;k++){
     vec2 deltaField=place.xz-pastures[k];
     if(dot(deltaField,deltaField)<dot(localField,localField))localField=deltaField;
    }
    vec4 stamp=texture2D(hoofField,localField/32.+.5);
    printData=mix(printData,stamp,1.-smoothstep(13.8,15.,length(localField)));
    float wear=clamp(printData.r+printData.g*.85,0.,1.);
    float water=0.,damp=0.,grassMix=0.; vec2 turf=vec2(0.);
    #ifdef USE_MAP
     vec2 q=place.xz;
     float broad=sin(q.x*.75+sin(q.y*1.13))*.19+cos(q.y*.91+sin(q.x*.77))*.17;
     vec2 rotated=mat2(.61,.79,-.79,.61)*vMapUv*.72;
     vec3 secondary=texture2D(map,rotated).rgb;
     diffuseColor.rgb=mix(diffuseColor.rgb,secondary,.14+.28*abs(broad));
     float shore=1.-smoothstep(.02,.54,place.y-sea);
     float bank=abs(q.y-(5.3+(q.x-.8)*.34+2.*sin((q.x-.8)*.08)));
     float track=(1.-smoothstep(.8,1.96,bank))*smoothstep(0.,1.,q.x)*(1.-smoothstep(204.,208.,q.x));
     float hollow=.52+broad*.64+.32*(.5-reliefHeight)+.13*sin(q.y*3.7+sin(q.x*4.3))+.08*cos(q.x*5.3-q.y);
     damp=clamp(.22+shore*.65+track*.27+hollow*.37,0.,1.);
     water=smoothstep(.56,.65,hollow+shore*.11)*max(track,shore);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.3,.6,.1))),.33)*1.68;
     #ifdef MEADOW
      turf=vMapUv*1.72;
      vec2 arm=texture2D(grassArm,turf).rg;
      float layer=texture2D(grassHeight,turf).r;
      grassMix=smoothstep(.12,.85,1.-max(track,shore)+broad*.44+.36*(layer-.5));
      grassMix*=1.-smoothstep(.1,.78,wear);
      vec3 meadowColor=texture2D(grassMap,turf).rgb*vec3(.87,1.16,.89)*(.88+arm.r*.24+broad*.46);
      diffuseColor.rgb=mix(diffuseColor.rgb,meadowColor,grassMix);
      damp*=1.-grassMix;
     #endif
     diffuseColor.rgb*=mix(vec3(1.08,1.06,1.02),vec3(.59,.61,.63),damp);
     diffuseColor.rgb*=1.-.21*water;
     diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.45,.397,.35),wear);
     diffuseColor.rgb*=1.-.36*printData.r;
    #endif
    vec2 delta=place.xz-anchor;
    diffuseColor.rgb*=1.-.51*exp(-dot(delta,delta)*3.9);
  `).replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   roughnessFactor=mix(clamp(roughnessFactor,.85,.98)-.24*damp,.255,water);
   roughnessFactor=mix(roughnessFactor,.66,wear);
  `).replace('#include <normal_fragment_maps>',`
   vec3 baseNormal=normal;
   #include <normal_fragment_maps>
   #if defined(MEADOW) && defined(USE_NORMALMAP_TANGENTSPACE)
    vec3 detailN=texture2D(grassNormal,turf).xyz*2.-1.;
    normal=normalize(mix(normal,normalize(tbn*detailN),grassMix));
   #endif
   normal=normalize(mix(normal,baseNormal,.96*water));
   vec2 lip=(printData.ba-vec2(.502))*wear;
   normal=normalize(normal+mat3(viewMatrix)*vec3(-lip.x,0.,-lip.y));
  `);
 });
 pool.ready().then(()=>{if(meadow.map&&soil.map){soil.defines.MEADOW=1;soil.needsUpdate=true}});
 const bark=pool.material('bark',photoSet('tree_bark_03'),{scale:1.05,ao:.88,env:.64,side:T.DoubleSide},
  ()=>surface(true,1024),s=>{
   s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=.62;').replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor,.85,.98);');
  });
 function canopy(pine){
  const m=new T.MeshStandardMaterial({map:texture(foliage(pine),true),alphaTest:pine?.31:.41,
   roughness:.96,side:T.DoubleSide,shadowSide:T.DoubleSide,transparent:false,vertexColors:true});
  m.onBeforeCompile=s=>{
   s.uniforms.breeze=time;
   s.vertexShader='uniform float breeze;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    vec4 site=vec4(position,1.);
    #ifdef USE_INSTANCING
     site=instanceMatrix*site;
    #endif
    vec3 p=(modelMatrix*site).xyz;
    transformed.x+=uv.y*.027*(sin(breeze*1.34+p.z*.81+p.x*.46)+.43*cos(p.x*2.1+breeze*2.1));
   `);
  };
  return m;
 }
 const fir=canopy(true),leaf=canopy(false);
 return {soil,bark,fir,leaf,field,blades,dispose(){
  field.map.dispose();
  for(const mat of [fir,leaf]){
   for(const t of [mat.map,mat.normalMap,mat.roughnessMap])t?.dispose();
   mat.dispose();
  }
 }};
}

// Render-only subdivision keeps physics, fishing and server coordinates unchanged.
export function ground(ix,iz,material){
 const n=64,g=new T.PlaneGeometry(24,24,n,n);
 const {position:p,uv,normal}=g.attributes,colors=new T.BufferAttribute(new Float32Array(p.count*3),3);
 function height(x,z){
  const base=terrainHeight(x,z);
  const weight=smoothstep(14.8,18,Math.hypot(x+12,z))*smoothstep(-.44,-.15,base);
  return base+weight*(.031*(noise2(x*1.12,z*1.12)-.5)+.014*(noise2(x*2.83,z*2.83)-.5));
 }
 const v=new T.Vector3();
 for(let i=0;i<p.count;i++){
  const x=ix*24-18+p.getX(i),z=iz*24-6-p.getY(i),h=height(x,z);
  p.setXYZ(i,x,h,z);uv.setXY(i,x/4.7,-z/4.7);
  v.set(height(x-.16,z)-height(x+.16,z),.64,height(x,z-.16)-height(x,z+.16)).normalize();
  normal.setXYZ(i,v.x,v.y,v.z);
  const patch=noise2(x*.28,z*.28)*.6+noise2(x*.87,z*.87)*.4;
  const d=Math.abs(z-trailZ(x));
  const path=(1-smoothstep(.87,1.97,d+patch-.5))*smoothstep(.1,1,x)*(1-smoothstep(204,208,x));
  const green=(1-path)*smoothstep(-.38,.04,h)*smoothstep(.2,.64,patch);
  const light=(.67+.51*noise2(x*.12,z*.12)+.24*patch)*(1-.33*path*Math.exp(-24*(d-.69)**2));
  colors.setXYZ(i,light*(1.08-.54*green),light*(1.04-.16*green),light*(.99-.56*green));
 }
 g.setAttribute('color',colors);
 // Match the original diagonal across every terrain cell.
 const indices=g.index.array;let offset=0;
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const a=j*(n+1)+i,b=a+n+1;
  indices[offset++]=a;indices[offset++]=b;indices[offset++]=b+1;
  indices[offset++]=a;indices[offset++]=b+1;indices[offset++]=a+1;
 }

 const mesh=new T.Mesh(g,material);mesh.receiveShadow=true;
 return mesh;
}

// Keep the original branch layout and batch bark and cutouts separately.
export function treeGroups(g,pine,fold=true){
 if(pine&&fold)foldBranches(g);
 const {position:p,uv,color,surfaceUV}=g.attributes;
 const wood=[],leaves=[];
 for(let i=0;i<p.count;i+=3){
  const card=pine?uv.getX(i)>=0:surfaceUV.getZ(i)===10;
  const list=card?leaves:wood;
  let start;
  for(let k=i;k<i+3;k++){
   list.push(k);
   if(card){
    const tone=.68+.31*uv.getY(k)+.12*Math.sin(p.getY(k)*4);
    color.setXYZ(k,tone,tone,tone*(pine?1:.85));
   }else if(pine){
    let angle=Math.atan2(p.getX(k),p.getZ(k))/(Math.PI*2);
    start??=angle;angle+=Math.round(start-angle);
    uv.setXY(k,angle,p.getY(k)*.66);
    color.setXYZ(k,.78,.76,.73);
   }else{
    const value=color.getX(k)>.32?1.33:.6;
    color.setXYZ(k,value,value*1.06,value*1.16);
   }
  }
 }
 g.setIndex(wood.concat(leaves));g.clearGroups();g.addGroup(0,wood.length,0);
 if(leaves.length)g.addGroup(wood.length,leaves.length,1);
 return g;
}
// Fold each pine spray about its stem. A shared ridge keeps side views full.
function foldBranches(g){
 const {position:p,uv}=g.attributes;
 const vertices=[],coords=[];
 for(let i=0;i<p.count;){
  if(uv.getX(i)<0){
   vertices.push(p.getX(i),p.getY(i),p.getZ(i));coords.push(-1,uv.getY(i));i++;continue;
  }
  const corners=[0,1,2,4].map(k=>new T.Vector3().fromBufferAttribute(p,i+k));
  for(const pair of [[0,2],[1,3]]){
   const mid=corners[pair[0]].clone().lerp(corners[pair[1]],.5);
   mid.y+=corners[pair[0]].distanceTo(corners[pair[1]])*.165;
   corners.push(mid);
  }
  for(const k of [0,1,4,1,5,4,4,5,2,5,3,2]){
   vertices.push(...corners[k].toArray());coords.push(k>=4?.5:k>=2?1:0,k%2?0:1);
  }
  i+=6;
 }
 g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(coords,2));
 g.setAttribute('color',new T.BufferAttribute(new Float32Array(vertices.length),3));
 g.deleteAttribute('normal');g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
}
