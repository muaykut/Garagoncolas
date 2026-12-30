import {Raycaster,Vector2,Vector3} from 'three';
import {terrainHeight,landHeight} from './world-geometry.js';
import {trace} from './ballistics.js';
export const limitPitch=p=>Math.max(-Math.PI/3,Math.min(1.16,p));
const surface=(x,z)=>Math.max(terrainHeight(x,z),landHeight(x,z));
export function shoulder(camera,x,z,yaw,pitch,zoom,crouch){
 const s=Math.sin(yaw),c=Math.cos(yaw),h=surface(x,z)+(crouch?1.19:1.51);
 const sideX=x+c*.59,sideZ=z-s*.59;
 // Retract the arm along the view axis so the crosshair stays on the same line.
 const horizontal=Math.cos(pitch),vertical=Math.sin(pitch);
 const distance=5.55*zoom;
 let r=0,clearance=h-surface(sideX,sideZ)-.42;
 while(r<distance){
  const next=Math.min(distance,r+.16);
  const gap=h+vertical*next-surface(sideX+s*horizontal*next,sideZ+c*horizontal*next)-.42;
  if(gap<0){
   r+=Math.max(0,(next-r)*clearance/(clearance-gap)-.004);
   break;
  }
  r=next;clearance=gap;
 }
 camera.position.set(sideX+s*horizontal*r,h+vertical*r,sideZ+c*horizontal*r);
 camera.rotation.set(-pitch,yaw,0,'YXZ');
 camera.updateMatrixWorld();
}
const sightHit={};
const ray=new Raycaster(),uv=new Vector2();
const nearPoint=new Vector3(),farPoint=new Vector3(),eye=new Vector3(),sample=new Vector3();
export function sight(camera,u,v,actors,player){
 ray.setFromCamera(uv.set(u,v),camera);
 const {origin,direction}=ray.ray;
 const start=nearPoint.copy(origin),far=ray.ray.at(90,farPoint);
 if(player){
  const pivot=eye.set(player.x/20-30,landHeight(player.x/20-30,player.y/20-18)+(player.crouch?1.19:1.51),player.y/20-18);
  ray.ray.at(Math.max(0,pivot.sub(origin).dot(direction)),start);
 }
 let nearest=1,hitId;
 for(const r of actors){
  if(r.src.hp<=0)continue;
  const hit=trace(start,far,r.src,sightHit,r.x,r.y,r.angle);
  if(hit&&hit.t<nearest){nearest=hit.t;hitId=r.src.id}
 }
 const distance=start.distanceTo(far),p=sample.copy(start);
 let length=Math.min(distance,nearest*distance+.054);
 for(let t=.1;t<length;t+=.1){
  p.copy(start).addScaledVector(direction,t);
  if(p.y<=terrainHeight(p.x,p.z)){length=t;hitId=undefined;break}
 }
 p.copy(start).addScaledVector(direction,length);
 return {x:(p.x+30)*20,y:(p.z+18)*20,h:p.y,hitId};
}
export function bladeTarget(mobs,p,preferred,yaw,strong){
 let best,score=Infinity;
 for(const m of mobs){
  const dx=m.x-p.x,dy=m.y-p.y,d=Math.hypot(dx,dy);
  if(m.hp<=0||d>(strong?60:46))continue;
  const dot=(dx*Math.sin(yaw)+dy*Math.cos(yaw))/(d||1);
  if(dot<.5)continue;
  if(m.id===preferred)return m;
  const cost=d+85*(1-dot);
  if(cost<score){score=cost;best=m}
 }
 return best;
}
