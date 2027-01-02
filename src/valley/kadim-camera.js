import {Vector3} from 'three';
import {townCollision,landHeight} from './world-geometry.js';
import {trees} from './life-config.js';

// Dither only fragments between lens and avatar. Shared instanced foliage stays batched.
export function lens(scene){
 const hero={value:new Vector3()},axis=new Vector3(),end=new Vector3(),seen=new Set();
 function mask(mat){
  if(Array.isArray(mat))return mat.forEach(mask);
  if(!mat?.isMeshStandardMaterial||seen.has(mat))return;
  seen.add(mat);
  const compile=mat.onBeforeCompile,key=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>key+'-hero';
  mat.onBeforeCompile=function(shader,renderer){
   compile.call(this,shader,renderer);
   shader.uniforms.kadimHero=hero;
   shader.fragmentShader='uniform vec3 kadimHero;\n'+shader.fragmentShader.replace('void main() {',`void main() {
    if(kadimHero.z>vViewPosition.z+.17){
     vec2 d=(vViewPosition.xy*kadimHero.z/max(.01,vViewPosition.z)-kadimHero.xy)/vec2(.82,1.4);
     if(dot(d,d)<1. && mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y),3.)<2.) discard;
    }`);
  };
  mat.needsUpdate=true;
 }
 const {forest,terrain}=scene.environment;
 [scene.city.materials,terrain,forest.bark,forest.fir,forest.leaf].forEach(mask);
 for(const n of scene.mines.nodes)n.obj.traverse(o=>mask(o.material));
 let retreat=0;
 return (cam,x,y,z,dt,cut)=>{
  hero.value.set(0,0,0);
  if(x==null){retreat=0;return}
  end.copy(cam.position);
  cam.getWorldDirection(axis);
  const mx=end.x*20+600,mz=end.z*20+360;
  const near=[];
  for(const t of trees)if(Math.abs(t.x-mx)<50&&Math.abs(t.y-mz)<50&&!cut?.includes(t.id)){
   const a=t.x/20-30,b=t.y/20-18;
   near.push([a,b,landHeight(a,b)+4,.32]);
  }
  for(const {pines,rocks} of scene.chunks.values()){
   for(const p of pines||[])if(Math.abs(p.x-end.x)<2&&Math.abs(p.z-end.z)<2)
    near.push([p.x,p.z,p.y+p.height*.72,.14+p.height*.027]);
   for(let i=0;i<rocks?.length;i+=4)if(Math.abs(rocks[i]-end.x)<2&&Math.abs(rocks[i+2]-end.z)<2)
    near.push([rocks[i],rocks[i+2],rocks[i+1]+rocks[i+3],rocks[i+3]+.1]);
  }
  for(const n of scene.mines.nodes){
   const p=n.obj.position;
   if(!n.spent&&Math.abs(p.x-end.x)<2&&Math.abs(p.z-end.z)<2)near.push([p.x,p.z,p.y+1.3,1.1]);
  }
  const blocked=r=>{
   const a=end.x+axis.x*r,b=end.z+axis.z*r,h=end.y+axis.y*r;
   return (h<landHeight(a,b)+5&&townCollision.blocked(a*20+600,b*20+360))||
    near.some(([u,v,top,radius])=>h<top&&(a-u)**2+(b-v)**2<radius**2);
  };
  const limit=Math.max(0,end.distanceTo(hero.value.set(x,y+1.5,z))-.78);
  retreat=Math.min(limit,retreat*Math.exp(-dt*9));
  while(retreat<limit&&blocked(retreat))retreat=Math.min(limit,retreat+.06);
  cam.position.addScaledVector(axis,retreat);cam.updateMatrixWorld();
  hero.value.set(x,y+1,z).applyMatrix4(cam.matrixWorldInverse).negate();
 };
}
