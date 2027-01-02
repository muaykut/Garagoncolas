import {meteor,impactAt,meteorPose} from '../shared/tarcit-meteor.js';
import {bossAim,wave} from '../shared/tarcit.js';
import {constrain,elevation} from '../src/valley/path.js';

export class MeteorStrike {
 pose={};
 targets=Array.from({length:meteor.count},()=>({x:0,y:35,z:0}));
 contact=new Set();
 distances=new Map();
 scratch={};
 reset(){
  this.contact.clear();this.distances.clear();
  this.index=0;this.front=-1;
 }
 start(f,now,players){
  this.reset();
  const targets=this.targets;
  const e=f.meteor={start:now,x:f.x,z:f.z,y:elevation(f.x,f.z),angle:f.angle,targets};
  f.moving=f.strafe=false;f.attack=null;
  // Four fixed player marks interleaved with eight flanking strikes.
  // Freeze the marks before their warnings. No retargeting during a fall.
  let cursor=0,x=f.x,z=f.z;
  for(let i=0;i<targets.length;i++){
   const lane=i%3;
   if(!lane)for(let n=0;n<players.length;n++){
    const p=players[cursor++%players.length];
    if(p.hp<=0||Math.hypot(p.x-600,p.y-360)>wave.limit*20)continue;
    x=(p.x-600)/20;z=(p.y-360)/20;break;
   }
   const angle=f.angle+i*2.39996323;
   const r=lane===2?13:lane===1?7:i===0||players.length>1?0:5+i;
   let tx=x+Math.sin(angle)*r,tz=z+Math.cos(angle)*r;
   if(Math.hypot(tx,tz)>54){tx=x-Math.sin(angle)*r;tz=z-Math.cos(angle)*r}
   const scale=Math.min(1,54/Math.max(1,Math.hypot(tx,tz)));
   const q=constrain(600,360,600+20*tx*scale,360+20*tz*scale,this.scratch);
   const mark=targets[i];
   mark.x=(q.x-600)/20;mark.z=(q.y-360)/20;
   mark.y=elevation(mark.x,mark.z);
  }
  return e;
 }
 update(f,target,now,players,hurt){
  const e=f.meteor,age=Math.max(0,(now-e.start)*.001);
  const pose=meteorPose(e,age,this.pose);
  f.x=pose.x;f.z=pose.z;
  target.x=600+20*f.x;target.y=360+20*f.z;target.h=pose.y+bossAim;
  target.lift=f.lift=pose.y-elevation(f.x,f.z);
  const heading=Math.atan2(-e.x,-e.z);
  if(e.x*e.x+e.z*e.z>.01){
   const d=heading-e.angle,u=Math.min(1,age/meteor.rise);
   target.angle=f.angle=e.angle+Math.atan2(Math.sin(d),Math.cos(d))*u*u*(3-2*u);
  }
  while(this.index<meteor.count&&age>=impactAt(this.index)){
   const t=e.targets[this.index],at=e.start+1000*impactAt(this.index++);
   for(const p of players){
    if(Math.hypot((p.x-600)/20-t.x,(p.y-360)/20-t.z)<=meteor.radius)
     hurt(p,at,14,1.65,t.x,t.z);
   }
  }
  if(age<meteor.landing)return false;
  const front=(Math.min(age,meteor.end)-meteor.landing)*meteor.waveSpeed;
  for(const p of players){
   if(p.hp<=0||this.contact.has(p))continue;
   const r=Math.hypot(p.x-600,p.y-360)/20;
   const prior=this.distances.get(p)??r;
   this.distances.set(p,r);
   const center=this.front<0&&r<=meteor.centerRadius;
   if(!center&&(Math.min(r,prior)>front+meteor.waveWidth||
      Math.max(r,prior)<this.front-meteor.waveWidth))continue;
   this.contact.add(p);
   if(p.jumpAt>0&&now>=p.jumpAt&&now-p.jumpAt<760)continue;
   hurt(p,now,center?24:16,center?4:2.5,0,0);
  }
  this.front=front;
  if(age<meteor.end)return false;
  this.reset();delete f.meteor;delete f.lift;delete target.lift;
  return true;
 }
}
