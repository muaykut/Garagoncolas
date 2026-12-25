import {landHeight,terrainHeight} from './world-geometry.js';
export const multiplier={head:2,heart:1.5,body:1};
export const floor=(x,y)=>landHeight(x/20-30,y/20-18);
// Coordinates use metres, X and Z on the ground and Y up.
export function volumes(m){
 const x=m.x/20-30,z=m.y/20-18;
 if(m.kind==='lamb'){
  const h=terrainHeight(x,z),graze=m.state==='Graze',a=m.angle||0;
  const part=(id,f,y,w,r,d)=>[id,x+Math.sin(a)*f,h+y,z+Math.cos(a)*f,w,r,d];
  return [part('head',graze?.62:.5,graze?.25:.84,.22,.22,.22),
   part('heart',.19,.59,.135,.13,.135),part('body',.16,.56,.34,.35,.34),part('body',-.17,.56,.34,.35,.34)];
 }
 const h=landHeight(x,z);
 return [['head',x,h+1.96,z,.34,.34,.34],['heart',x,h+1.46,z,.19,.155,.285],
  ['body',x,h+1.32,z,.52,.47,.34],['body',x,h+.92,z,.38,.31,.31],
  ...[-1,1].map(s=>['body',x+s*.22,h+.47,z,.18,.56,.2])];
}
// Earliest entry on a finite segment. A vital area can lie inside the torso.
export function trace(a,b,m){
 let best=null;
 for(const [zone,x,y,z,w,h,d] of volumes(m)){
  const ox=(a.x-x)/w,oy=(a.y-y)/h,oz=(a.z-z)/d;
  const dx=(b.x-a.x)/w,dy=(b.y-a.y)/h,dz=(b.z-a.z)/d;
  const A=dx*dx+dy*dy+dz*dz,B=ox*dx+oy*dy+oz*dz,C=ox*ox+oy*oy+oz*oz-1;
  const disc=B*B-A*C;if(A<1e-12||disc<0)continue;
  const t=Math.max(0,(-B-Math.sqrt(disc))/A);
  if(t>1||(-B+Math.sqrt(disc))/A<0)continue;
  if(zone!=='body')return {zone,t};
  if(!best||t<best.t)best={zone,t};
 }
 return best;
}
export function point(s,t){
 return {x:(s.fromX+(s.x-s.fromX)*t)/20-30,y:s.fromH+(s.h-s.fromH)*t,z:(s.fromY+(s.y-s.fromY)*t)/20-18};
}
