import {constrain,elevation} from '../valley/path.js';
import {drive} from './TarcitMotion.js';

export const grab=Object.freeze({maxGrabEngageRange:13,grabCatchRadius:3.2,prep:.22,pin:.4,lift:.8,slam:.2,recover:.48,radius:5.4});
const X=p=>(p.x-600)/20,Z=p=>(p.y-360)/20;
const evade=(p,now)=>(p.effect?.kind==='dodge'||p.effect?.kind==='dash')&&now<p.effect.until||
 p.jumpAt>0&&now>=p.jumpAt&&now-p.jumpAt<760;
export const reachFraction=(e,t)=>drive((Math.min(t,e.stopAt??t)-grab.prep)/(e.catchAt-grab.prep));

export class TarcitGrab {
 point={};
 reset(){
  if(this.held)delete this.held.grab;
  this.held=this.focus=null;this.fromX=this.fromY=0;this.front=-1;
 }
 dispose(){this.reset()}
 start(e,p){
  this.reset();this.focus=p;
  const travel=Math.hypot(e.ex-e.x,e.ez-e.z);
  e.catchAt=grab.pin+Math.max(0,travel-3.7)*.034;
  e.pinned=false;
  e.impact=(e.type==='grab'?1.3:1.4)+(e.catchAt-grab.pin);
  e.px=e.ex+1.3*Math.sin(e.angle);e.pz=e.ez+1.3*Math.cos(e.angle);
 }
 miss(e,t){
  this.reset();e.pinned=false;e.missed=true;e.stopAt=t;
 }
 track(e,t,players,now){
  if(e.missed||e.struck)return;
  const p=this.focus;
  if(!p||!players.includes(p)||p.hp<=0||evade(p,now)||t>=e.impact+grab.recover)
   return this.miss(e,t);
  const d=Math.hypot(X(p)-e.px,Z(p)-e.pz);
  if(t<e.catchAt){
   // Follow small sidesteps early, then commit to the indicated line.
   if(t<grab.prep&&d<1.15&&Math.hypot(X(p)-e.x,Z(p)-e.z)<=grab.maxGrabEngageRange){
    const x=X(p)-e.x,z=Z(p)-e.z,r=Math.hypot(x,z);
    const a=Math.atan2(x,z),stop=Math.max(0,r-1.3);
    const u=e.x+Math.sin(a)*stop,v=e.z+Math.cos(a)*stop;
    const q=constrain(600+20*e.x,360+20*e.z,600+20*u,360+20*v,this.point);
    if(Math.hypot(X(q)-u,Z(q)-v)<.01&&Math.hypot(u-e.ex,v-e.ez)<1.2){
     e.angle=a;e.ex=u;e.ez=v;e.ey=elevation(u,v);
     e.px=u+1.3*Math.sin(a);e.pz=v+1.3*Math.cos(a);
    }
   }
   return;
  }
  // Test the actual dash endpoint before moving a player. Never acquire late.
  const dist=Math.hypot(X(p)-e.ex,Z(p)-e.ez);
  if(dist>grab.grabCatchRadius||d>1.15||this.held&&!p.grab||
     !this.held&&t>e.catchAt+.16)return this.miss(e,t);
  if(!this.held){
   e.pinned=true;this.held=p;
   this.fromX=p.x;this.fromY=p.y;
   p.grab={start:e.start+1000*e.catchAt,angle:e.angle+Math.PI,impact:e.impact-e.catchAt+grab.pin};
   p.effect=null;p.jumpAt=0;p.crouch=false;
  }
  const u=drive((t-e.catchAt)/.18);
  const x=this.fromX+(600+20*e.px-this.fromX)*u,y=this.fromY+(360+20*e.pz-this.fromY)*u;
  constrain(p.x,p.y,x,y,p);
  if(Math.hypot(p.x-x,p.y-y)>3)this.miss(e,t);
 }
 resolve(e,t,players,hurt,now){
  if(e.missed)return t-e.stopAt>=grab.recover;
  if(t<e.impact)return false;
  if(!e.struck){
   e.pinned=false;e.struck=true;
   const p=this.held;
   this.reset();
   this.down(p,now,hurt,e,e.type==='lunge'?18:22,2.4);
  }
  const radius=grab.radius*Math.min(1,(t-e.impact)/grab.recover);
  for(const p of players){
   if(p.hp<=0||evade(p,now))continue;
   const d=Math.hypot(X(p)-e.px,Z(p)-e.pz);
   if(d<=radius+.25&&d>this.front)this.down(p,now,hurt,e,8,1.35);
  }
  this.front=radius+.25;
  return t>=e.impact+grab.recover;
 }
 down(p,now,hurt,e,damage,push){
  const hp=p.hp;
  hurt(p,now,damage,push,e.px,e.pz,730);
  if(p.hp<hp&&p.hp>0)p.effect={kind:'knockdown',start:now,until:now+730};
 }
}
