import {constrain} from '../valley/path.js';

// Bevelled oriented box, local metres. +X runs from crown to boots.
// The raised corner on +Z encloses the embedded blade at (0.97,1.05).
const outline=[[-1.53,-.36],[-1.03,-.73],[1.65,-.62],[1.96,-.34],
 [1.96,.54],[1.12,1.16],[.84,1.16],[-1.08,.78],[-1.53,.45]];
const scale=20,skin=.32,epsilon=.0001;
const faces=outline.map(([x,z],i)=>{
 const [u,v]=outline[(i+1)%outline.length],len=Math.hypot(u-x,v-z);
 const a=(v-z)/len,b=(x-u)/len;
 return {a,b,d:scale*(a*x+b*z+skin)};
});

export class TarcitCorpseCollider {
 constructor(){
  this.planes=faces.map(()=>({x:0,y:0,d:0}));
  this.tmp={x:0,y:0};
  this.reset();
 }
 enableCorpseCollider(bossRoot,finalTransform){
  const pose=finalTransform??bossRoot;
  const p=pose?.position??pose;
  const angle=pose?.angle??pose?.rotation?.y??bossRoot?.rotation?.y??0;
  if(!Number.isFinite(p?.x)||!Number.isFinite(p?.z)||!Number.isFinite(angle)){
   this.reset();return;
  }
  const c=Math.cos(angle),s=Math.sin(angle);
  this.cx=600+p.x*scale;this.cy=360+p.z*scale;
  for(let i=0;i<faces.length;i++){
   const {a,b,d}=faces[i],f=this.planes[i];
   f.x=c*a+s*b;f.y=c*b-s*a;
   f.d=d+f.x*this.cx+f.y*this.cy;
  }
  this.active=true;this.event=pose.at;
 }
 sync(state){
  const event=state?.isDead&&state.death;
  if(!event){if(this.active)this.reset();return}
  if(!this.active||event.at!==this.event)this.enableCorpseCollider(null,event);
 }
 contains(x,y){
  if(!this.active)return false;
  for(const f of this.planes)if(x*f.x+y*f.y>=f.d-1e-7)return false;
  return true;
 }
 // A fatal hit can place a stationary player inside the new obstacle.
 // Choose the nearest exit that is also legal against the gallery or throne.
 eject(x,y,out){
  let best=Infinity;
  for(const f of this.planes){
   const gap=f.d-x*f.x-y*f.y+epsilon;
   if(gap>=best)continue;
   const q=constrain(x,y,x+gap*f.x,y+gap*f.y,this.tmp);
   if(this.contains(q.x,q.y))continue;
   const distance=Math.hypot(q.x-x,q.y-y);
   if(distance<best){out.x=q.x;out.y=q.y;best=distance}
  }
 }
 // Clip a swept player centre against the expanded half spaces. Remove
 // only the inward component of travel remaining after first contact.
 sweep(x,y,nx,ny,out){
  const dx=nx-x,dy=ny-y;
  let enter=0,exit=1,hit=null;
  for(const f of this.planes){
   const h=x*f.x+y*f.y-f.d,v=dx*f.x+dy*f.y;
   if(h>=0&&h+v>=0)return;
   if(v<0&&h>=-1e-7){
    const t=Math.max(0,-h/v);
    if(t>=enter){enter=t;hit=f}
   }else if(v>0)exit=Math.min(exit,-h/v);
   if(enter>=exit)return;
  }
  if(!hit)return;
  const push=epsilon-(1-enter)*(dx*hit.x+dy*hit.y);
  constrain(x,y,nx+hit.x*push,ny+hit.y*push,out);
  if(this.contains(out.x,out.y)){out.x=x;out.y=y}
 }
 // Same network coordinates and output aliasing as valley/path.constrain.
 resolve(px,py,nx,ny,out={}){
  if(!this.active||Math.min(px,nx)>this.cx+60||Math.max(px,nx)<this.cx-60||
   Math.min(py,ny)>this.cy+60||Math.max(py,ny)<this.cy-60)
   return constrain(px,py,nx,ny,out);
  const count=Math.max(1,Math.ceil(Math.hypot(nx-px,ny-py)/3));
  const dx=(nx-px)/count,dy=(ny-py)/count;
  out.x=px;out.y=py;
  if(this.contains(px,py))this.eject(px,py,out);
  for(let i=0;i<count;i++){
   const x=out.x,y=out.y;
   constrain(x,y,x+dx,y+dy,out);
   this.sweep(x,y,out.x,out.y,out);
  }
  return out;
 }
 // Velocity is in network units per second; dt=0 also resolves overlap.
 update(dt,playerCollider){
  if(!this.active||!playerCollider)return playerCollider;
  const {x,y,vx=0,vy=0}=playerCollider;
  return this.resolve(x,y,x+vx*dt,y+vy*dt,playerCollider);
 }
 reset(){this.active=false;this.event=null;this.cx=this.cy=0}
 dispose(){this.reset()} // No scene, player or event references are retained.
}
