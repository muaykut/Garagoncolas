import {photoSet} from './pbr-pool.js';
import * as T from 'three';

const sets={cottage:'stone_wall_05',wall:'defense_wall',yard:'cobblestone_floor_03',slate:'roof_slates_02'};
const kinds=['wall','yard','slate','timber','straw','cottage'];
const frac=x=>x-Math.floor(x);
const hash=(x,y)=>frac(Math.sin(x*127.1+y*311.7)*43758.5453);

// Seamless offline maps. R is occlusion, G is roughness, B is metalness.
function paint(kind,size){
 const canvas=()=>{
  const c=document.createElement('canvas');c.width=c.height=size;
  return c.getContext('2d');
 };
 const albedo=canvas(),normal=canvas(),arm=canvas();
 const a=albedo.createImageData(size,size),n=normal.createImageData(size,size),r=arm.createImageData(size,size);
 const heights=new Float32Array(size*size);
 const straw=kind==='straw',wood=kind==='timber',tile=kind==='slate';
 const base={cottage:[144,137,119],wall:[121,119,111],yard:[110,105,94],slate:[82,88,92],timber:[98,77,58],straw:[153,132,97]}[kind];
 for(let y=0,i=0;y<size;y++)for(let x=0;x<size;x++,i++){
  const u=x/size,v=y/size,p=i*4;
  const grain=hash(x,y)-.5,warp=Math.sin(6.2831853*v)*.005+Math.cos(25.13274*v)*.0015;
  let h,ao,value;
  if(wood||straw){
   const s=u+warp*(straw?.28:1)+.001*Math.sin(37.699*v+Math.sin(31.416*u));
   const fiber=hash(Math.floor(frac(s)*(wood?216:460)),0);
   const bundle=hash(Math.floor(frac(u)*28),2);
   const band=frac(5*v+.23*bundle+.21*fiber+.14*Math.cos(12.566*u)+.066*Math.sin(50.265*u+6.283*v));
   const ring=Math.sin(6.2831853*(s*53+Math.sin(50.265*s)*.81+fiber*.12));
   const lip=straw?Math.exp(-band*7):0;
   const split=wood&&fiber<.08?.48:0;
   ao=1-.51*lip-split;
   h=10*fiber+4*ring-21*lip-19*split+grain*3;
   value=ao*(.55+.45*fiber+.23*bundle+.21*grain+(wood?.13*ring:.07*band));
  }else{
   const rows=tile?11:14,cols=tile?9:8;
   const V=v*rows+.047*Math.sin(u*31.416)+grain*.046;
   const row=Math.floor(V),U=u*cols+.5*(row&1)+.12*Math.sin(row*17)+grain*.035;
   const d=Math.min(frac(V),1-frac(V),frac(U),1-frac(U));
   const edge=T.MathUtils.smoothstep(d,.015,.095);
   ao=.52+.48*edge;
   h=edge*(tile?14+frac(V)*14:23)+grain*7;
   value=ao*(.74+.46*hash(Math.floor(U),row)+.24*grain);
  }
  heights[i]=h;
  a.data[p]=base[0]*value;a.data[p+1]=base[1]*value;a.data[p+2]=base[2]*value;
  r.data[p]=255*ao;r.data[p+1]=220+grain*22;
  a.data[p+3]=r.data[p+3]=255;
 }
 const z=(x,y)=>heights[(x&(size-1))+(y&(size-1))*size];
 for(let y=0,i=0;y<size;y++)for(let x=0;x<size;x++,i+=4){
  const dx=z(x-1,y)-z(x+1,y),dy=z(x,y+1)-z(x,y-1),dz=22;
  const k=127/Math.hypot(dx,dy,dz);
  n.data[i]=128+k*dx;n.data[i+1]=128+k*dy;n.data[i+2]=128+k*dz;n.data[i+3]=255;
 }
 albedo.putImageData(a,0,0);normal.putImageData(n,0,0);arm.putImageData(r,0,0);
 return [albedo,normal,arm].map(ctx=>new T.CanvasTexture(ctx.canvas));
}

function weather(shader,kind,anchor){
 shader.uniforms.cityAnchor=anchor;
 shader.vertexShader='varying vec3 site;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsite=position;');
 shader.fragmentShader=`
 varying vec3 site;
 uniform vec2 cityAnchor;
 float grit(vec2 p){
  vec3 h=fract(p.xyx*.1031);
  h+=dot(h,h.yzx+33.33);
  return fract((h.x+h.y)*h.z);
 }
 float cityNoise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(grit(i),grit(i+vec2(1,0)),f.x),mix(grit(i+vec2(0,1)),grit(i+1.),f.x),f.y);
 }
 `+shader.fragmentShader.replace('#include <map_fragment>',`
 #include <map_fragment>
 float water=0.;
 float humid=0.;
 #ifdef USE_MAP
  float region=cityNoise(site.xz*.37+site.y*.21);
  float silt=cityNoise(site.xz*2.7+site.y*1.3);
  diffuseColor.rgb*=.81+.27*region+.10*silt;
  #ifdef CITY_YARD
   float basin=.55*region+.32*cityNoise(site.xz*1.39)+.13*silt;
   float mud=smoothstep(.42,.7,basin+.08*(1.-texture2D(aoMap,vAoMapUv).r));
   water=smoothstep(.685,.746,basin+.04*(1.-texture2D(aoMap,vAoMapUv).r));
   humid=clamp(mud+.14,0.,1.);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.072,.056,.041)*(.65+.64*silt),mud*.76);
   diffuseColor.rgb*=1.-humid*.28;
   vec2 offset=site.xz-cityAnchor;
   diffuseColor.rgb*=1.-.54*exp(-dot(offset,offset)*3.9);
  #else
   vec2 stream=vec2(site.x*.84+site.z*.59,site.y);
   float streaks=.68*cityNoise(stream*vec2(7.2,.64))+.32*cityNoise(stream*vec2(25.,1.75));
   float foot=1.-smoothstep(.08,1.21,site.y+.43*(silt-.5));
   humid=clamp(.78*foot+.57*smoothstep(.47,.84,streaks),0.,1.);
   diffuseColor.rgb*=1.-.41*humid;
   #if defined(CITY_WALL) || defined(CITY_COTTAGE)
    diffuseColor.rgb*=vec3(1.13,1.04,.92);
    float moss=smoothstep(.61,.81,streaks*.52+silt*.24+region*.24+foot*.23);
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.47,.64,.29),moss*.91);
   #endif
  #endif
 #endif
 `).replace('#include <roughnessmap_fragment>',`
 #include <roughnessmap_fragment>
 #ifdef CITY_YARD
  roughnessFactor=mix(clamp(roughnessFactor,.85,.98)-.18*humid,.43,water);
 #else
  roughnessFactor=clamp(roughnessFactor-.04*humid,.85,.98);
 #endif
 `).replace('#include <normal_fragment_maps>',`
 vec3 flatSurface=normal;
 #include <normal_fragment_maps>
 normal=normalize(mix(normal,flatSurface,.87*water));
 `);
}

export function masonry(pool,environment){
 const materials=kinds.map(kind=>pool.material(kind,sets[kind]?photoSet(sets[kind]):{},{
  side:T.DoubleSide,defines:{['CITY_'+kind.toUpperCase()]:1},
  ao:kind==='wall'?.93:.86,env:kind==='yard'?.76:.68,
  scale:kind==='yard'?.75:kind==='wall'?1.06:.82
 },()=>{
  const [map,normalMap,roughnessMap]=paint(kind,1024);
  return {map,normalMap,roughnessMap};
 },s=>weather(s,kind,environment.anchor)));
 return {materials:[environment.terrain,...materials],ready:pool.ready()};
}

// Preserve triangles and winding. Only regroup indices and project material UVs.
export function projectCity(g){
 const {position:p,color,surfaceUV}=g.attributes;
 const batches=Array.from({length:7},()=>[]);
 const uv=new T.BufferAttribute(new Float32Array(p.count*2),2);
 const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),n=new T.Vector3();
 for(let i=0;i<p.count;i+=3){
  const code=surfaceUV.getZ(i);
  const slot=code>=14&&code<=19?code-13:0;
  batches[slot].push(i,i+1,i+2);
  if(!slot)continue;
  a.fromBufferAttribute(p,i);b.fromBufferAttribute(p,i+1).sub(a);c.fromBufferAttribute(p,i+2).sub(a);
  n.crossVectors(b,c).normalize();
  const horizontal=Math.abs(n.y)>.98,roof=slot===3||slot===5;
  const wide=Math.max(Math.abs(b.x),Math.abs(b.z),Math.abs(c.x),Math.abs(c.z))>Math.max(Math.abs(b.y),Math.abs(c.y))*1.6;
  const span=[1,7.4,3.45,2.05,1.35,2.05,2.14][slot];
  for(let j=i;j<i+3;j++){
   const x=p.getX(j),y=p.getY(j),z=p.getZ(j);
   let u=Math.abs(n.x)>Math.abs(n.z)?z:x,v=y;
   if(horizontal){u=x;v=-z}
   else if(roof)v=y/Math.max(.36,Math.hypot(n.x,n.z));
   else if(slot===4&&wide)[u,v]=[v,u];
   uv.setXY(j,u/span,v/span);
   const value=color.getX(j);
   const tint=slot===1?value<.025?.075:.98+value*2.17:slot===4?.48+value*1.66:slot===2?.84:slot===3?.45:slot===5?.74:1.36;
   color.setXYZ(j,tint,tint,tint);
  }
 }
 g.setAttribute('uv',uv);g.setIndex(batches.flat());g.clearGroups();
 let start=0;
 batches.forEach((batch,index)=>{
  if(batch.length)g.addGroup(start,batch.length,index);
  start+=batch.length;
 });
}
