import {strideLength,sideStride} from './tarcit-gait.js';
// Server and client share these curves. All durations are in seconds.
export const clamp01=x=>Math.min(1,Math.max(0,x));
export function ease(t){t=clamp01(t);return t*t*(3-2*t)}
export function angleDelta(a,b){return Math.atan2(Math.sin(b-a),Math.cos(b-a))}
export function turnToward(a,b,dt,rate,limit){
 const step=angleDelta(a,b)*(1-Math.exp(-rate*dt));
 return a+Math.max(-limit*dt,Math.min(limit*dt,step));
}
// Integrate a trapezoidal speed envelope with rounded acceleration and braking.
export function drive(t){
 const a=.19,b=.31,v=1/(1-(a+b)*.5);
 t=clamp01(t);
 if(t<a){const u=t/a;return v*a*u*u*u*(1-.5*u)}
 if(t>1-b){const u=(1-t)/b;return 1-v*b*u*u*u*(1-.5*u)}
 return v*(t-a*.5);
}
const holds=[.80,1.02,.69,.91],quick=[.62,.82,.57,.73];
export const windup=(index,empowered)=>(empowered?quick:holds)[index%4];
export const meleeContact=.18;
export const chain=Object.freeze({windup:.33,cut:.26,hit:.46,second:1.24,end:1.56});
export function chainPose(t,out){
 if(t<chain.windup){out.phase='windup';out.t=t/chain.windup}
 else if(t<chain.windup+chain.cut){out.phase='slash';out.t=(t-chain.windup)/chain.cut}
 else{
  out.phase='returnCut';
  const from=chain.windup+chain.cut;
  out.t=t<chain.second?.5*(t-from)/(chain.second-from):.5+.5*clamp01((t-chain.second)/(chain.end-chain.second));
 }
}
export function meleeTravel(t){return drive((t-.07)/.28)}
export function chainTravel(t){return .55*drive((t-.32)/.31)+.45*drive((t-1.08)/.32)}

export class TarcitMotion {
 constructor(){this.reset()}
 reset(){this.swing=0;this.speed=0;this.side=false}
 dispose(){this.reset()}
 stop(f){
  this.speed=0;this.side=false;
  if(f){f.speed=0;f.moving=f.strafe=false}
 }
 face(f,target,dx,dz,dt,fast){
  if(dx*dx+dz*dz<1e-8)return true;
  const desired=Math.atan2(dx,dz);
  const yaw=turnToward(f.angle,desired,dt,fast?15:12,fast?8:6);
  // A circling target must not hold the boss in a perpetual turning state.
  const locked=Math.abs(angleDelta(yaw,desired))<Math.max(.045,Math.min(.19,dt*3.6));
  target.angle=f.angle=locked?desired:yaw;
  return locked;
 }
 advance(f,dx,dz,d,dt,fast,braking,position){
  const side=f.attack?.type==='cleave'&&d>.2&&d<=2.05;
  const distance=side?Infinity:Math.max(0,d-1.9);
  const max=side?1.15:fast?4.85:4.3;
  const aligned=Math.max(0,(dx*Math.sin(f.angle)+dz*Math.cos(f.angle))/(d||1));
  const desired=braking?0:Math.min(max*aligned,Math.sqrt(2*16*distance));
  const old=this.side===side?this.speed:0;
  this.side=side;
  const rate=desired<old?15:fast?10:8;
  this.speed=old+(desired-old)*(1-Math.exp(-rate*dt));
  if(this.speed<.025)this.speed=0;
  const step=Math.min(distance,(old+this.speed)*.5*dt),x=f.x,z=f.z;
  if(side){
   const a=step/d,c=Math.cos(a),s=Math.sin(a);
   position(x+dz*s+dx*(1-c),z-dx*s+dz*(1-c));
  }else if(step>0){
   position(x+step*Math.sin(f.angle),z+step*Math.cos(f.angle));
  }
  const travel=Math.hypot(f.x-x,f.z-z);
  f.walk+=travel;f.strafe=side;f.moving=travel>.0001;
  f.speed=f.moving?Math.min(this.speed,travel/Math.max(dt,.001)):0;
  if(!f.moving&&dt>0)this.speed=0;
 }
}

// Keep the rendered stride in phase with the displayed root between snapshots.
export class TarcitPlayback {
 constructor(){this.reset()}
 reset(){this.previous=false;this.walk=this.yaw=this.x=this.z=this.time=0;this.side=false}
 dispose(){this.reset()}
 sample(f,pose,time,lag){
  const dt=time-this.time;
  const fresh=!this.previous||dt<0||dt>.25;
  this.yaw=fresh?f.angle:turnToward(this.yaw,f.angle,dt,22,11);
  if(Math.abs(angleDelta(this.yaw,f.angle))<.002)this.yaw=f.angle;
  if(f.moving){
   const d=(f.speed||0)*lag,heading=f.angle+(f.strafe?Math.PI/2:0);
   pose.x+=Math.sin(heading)*d;pose.z+=Math.cos(heading)*d;
   const stride=f.strafe?sideStride:strideLength;
   if(!fresh&&this.side===f.strafe){
    const step=Math.hypot(pose.x-this.x,pose.z-this.z);
    if(step<1.5)this.walk+=step/stride;
   }
   pose.phase=f.strafe?'strafe':'chase';pose.t=this.walk*stride;
  }
  this.x=pose.x;this.z=pose.z;this.side=f.strafe;this.previous=true;this.time=time;
 }
}
