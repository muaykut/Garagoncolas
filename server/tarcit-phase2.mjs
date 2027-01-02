import {chainTravel} from '../src/boss/TarcitMotion.js';
import {grab,leap,leapPose,combo,reachFraction} from '../shared/tarcit-phase2.js';
import {bossAim} from '../shared/tarcit.js';
import {constrain,elevation} from '../src/valley/path.js';

const X=p=>(p.x-600)/20,Z=p=>(p.y-360)/20;
const airborne=(p,now)=>p.jumpAt>0&&now>=p.jumpAt&&now-p.jumpAt<760;
import {TarcitGrab} from '../src/boss/TarcitGrab.js';
export class PhaseTwo {
 jaw=new TarcitGrab();pose={};point={};distances=new Map();contacts=new Set();
 constructor(){this.reset()}
 reset(){
  this.jaw.reset();this.contacts.clear();this.distances.clear();
 }
 dispose(){this.reset();this.jaw.dispose()}
 start(type,f,now,d,player){
  if((type==='grab'||type==='lunge')&&d>grab.maxGrabEngageRange)return false;
  const x=f.x,z=f.z,angle=f.angle;
  const e=f.divine={type,start:now,x,z,y:elevation(x,z),angle,ex:x,ez:z};
  f.moving=f.strafe=false;f.attack=null;
  this.contacts.clear();this.distances.clear();this.front=-1;this.swings=0;
  const jump=type==='leap';
  if(type==='combo'){
   const reach=Math.min(.68,Math.max(0,d-1.25));
   const q=constrain(600+20*x,360+20*z,600+20*(x+reach*Math.sin(angle)),360+20*(z+reach*Math.cos(angle)),this.point);
   e.ex=X(q);e.ez=Z(q);e.ey=elevation(e.ex,e.ez);return;
  }
  // Stop short of the player's centre. A lunge cannot cross solid masonry.
  const run=Math.max(0,d-(jump?.7:1.3)),sx=Math.sin(angle),sz=Math.cos(angle);
  const steps=jump?1:Math.max(1,Math.ceil(run/.22));
  for(let i=1;i<=steps;i++){
   const u=x+sx*run*i/steps,v=z+sz*run*i/steps;
   const q=constrain(600+20*e.ex,360+20*e.ez,600+20*u,360+20*v,this.point);
   if(!jump&&Math.hypot(X(q)-u,Z(q)-v)>.01)break;
   e.ex=X(q);e.ez=Z(q);
  }
  e.ey=elevation(e.ex,e.ez);
  if(!jump)this.jaw.start(e,player);
 }
 stepCombo(f,target,e,t){
  const u=chainTravel(t);
  f.x=e.x+(e.ex-e.x)*u;f.z=e.z+(e.ez-e.z)*u;
  target.x=600+20*f.x;target.y=360+20*f.z;target.h=elevation(f.x,f.z)+bossAim;
 }
 update(f,target,now,players,hurt,hit){
  const e=f.divine,t=(now-e.start)*.001;
  let done=false;
  if(e.type==='combo'){
   while(this.swings<2&&t>=(this.swings?combo.second:combo.hit)){
    this.stepCombo(f,target,e,this.swings?combo.second:combo.hit);
    hit.clear();this.swings++;
    for(const p of players){
     const dx=X(p)-f.x,dz=Z(p)-f.z;
     if(dx*dx+dz*dz<=9&&dx*Math.sin(f.angle)+dz*Math.cos(f.angle)>=0)
      hurt(p,now,this.swings===1?10:14,this.swings===1?.12:1.4,f.x,f.z);
    }
   }
   this.stepCombo(f,target,e,t);done=t>=combo.end;
  }else{
   const jump=e.type==='leap',pose=this.pose;
   if(jump)leapPose(e,t,pose);
   else{
    this.jaw.track(e,t,players,now);f.angle=target.angle=e.angle;
    const u=reachFraction(e,t);
    pose.x=e.x+u*(e.ex-e.x);pose.z=e.z+u*(e.ez-e.z);pose.y=elevation(pose.x,pose.z);
   }
   f.x=pose.x;f.z=pose.z;target.x=600+20*f.x;target.y=360+20*f.z;
   target.h=pose.y+bossAim;
   if(jump){
    f.lift=target.lift=pose.y-elevation(f.x,f.z);
    if(t>=leap.landing)this.wave(e,t,players,hurt,now);
    done=t>=leap.end;
   }else done=this.jaw.resolve(e,t,players,hurt,now);
  }
  if(done){
   this.jaw.reset();this.contacts.clear();this.distances.clear();
   delete f.divine;delete f.lift;delete target.lift;
  }
  return done;
 }
 wave(e,t,players,hurt,now){
  const r=(Math.min(t,leap.end)-leap.landing)*leap.speed;
  for(const p of players){
   if(p.hp<=0||this.contacts.has(p))continue;
   const d=Math.hypot(X(p)-e.ex,Z(p)-e.ez),prev=this.distances.get(p)??d;
   this.distances.set(p,d);
   const center=this.front<0&&d<=leap.radius;
   if(!center&&(Math.min(prev,d)>r+leap.width||Math.max(prev,d)<this.front-leap.width))continue;
   this.contacts.add(p);
   if(!airborne(p,now))hurt(p,now,center?23:15,center?3.6:2,e.ex,e.ez);
  }
  this.front=r;
 }
}
