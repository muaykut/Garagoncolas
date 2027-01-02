import {turnToward} from './TarcitMotion.js';
import {wave} from '../../shared/tarcit.js';
import {constrain} from '../valley/path.js';

const X=p=>(p.x-600)/20, Z=p=>(p.y-360)/20;
const valid=p=>p.hp>0&&Math.hypot(X(p),Z(p))<=wave.limit;
const separation=.65+.4; // Kangal and player cylinder radii, in metres.
const durations={spawn:.65,flank:0,bite:.45,pounce:.46,roar:.85,recover:.8,dead:.8};

function project(body,x,z,out={}){
 const scale=wave.limit/Math.max(wave.limit,Math.hypot(x,z));
 const point=constrain(600+body.x*20,360+body.z*20,600+20*x*scale,360+20*z*scale,out);
 out.x=X(point);out.z=Z(point);return out;
}

export class TarcitKangalMiniboss {
 body=null;
 scratch={};

 spawn({state,f,now}){
  if(this.body||f.kangal||state.isDead||(!state.phase2&&state.hp>state.max*.5)||state.hp<=0||!(state.max>0))return false;
  this.state=state;
  this.f=f;
  this.now=now;
  this.attacks=0;this.bearing=f.angle??0;this.vx=this.vz=0;
  const angle=f.angle??0,max=state.max*.25;
  const {x,z}=project(f,f.x+2*Math.cos(angle),f.z-2*Math.sin(angle));
  this.body=f.kangal={start:now,x,z,angle,hp:max,max,deadAt:0,ex:x,ez:z};
  this.enter('spawn');
  state.damageMultiplier=2;
  state.holyAuraActive=true;
  return true;
 }

 enter(phase){
  const b=this.body;
  if(phase!=='flank')this.vx=this.vz=0;
  b.phase=phase;
  b.duration=durations[phase];
  b.phaseTime=0;
 }

 applyDamageToKangal(amount,now=this.now){
  const b=this.body;
  if(!b||b.hp<=0||!Number.isFinite(amount)||amount<=0)return 0;
  const damage=Math.min(amount,b.hp);
  b.hp-=damage;
  if(!b.hp){
   b.deadAt=now;
   this.enter('dead');
  }
  return damage;
 }

 separate(players){
  const b=this.body;
  for(const p of players){
   if(!valid(p))continue;
   const dx=X(p)-b.x,dz=Z(p)-b.z,d=Math.hypot(dx,dz);
   if(d>=separation)continue;
   const ux=d?dx/d:Math.sin(b.angle),uz=d?dz/d:Math.cos(b.angle);
   constrain(p.x,p.y,600+20*(b.x+ux*separation),360+20*(b.z+uz*separation),p);
   // At a wall, let the dog yield whatever space the player could not.
   if(Math.hypot(X(p)-b.x,Z(p)-b.z)<separation-.001)
    Object.assign(b,project(b,X(p)-ux*separation,Z(p)-uz*separation));
  }
 }

 flank(dt,players,f){
  const b=this.body;
  let target,d=Infinity;
  for(const p of players){
   if(!valid(p))continue;
   const r=Math.hypot(X(p)-b.x,Z(p)-b.z);
   if(r<d){target=p;d=r}
  }
  if(!target)return;
  const x=X(target),z=Z(target);
  b.angle=turnToward(b.angle,Math.atan2(x-b.x,z-b.z),dt,16,9);
  // Reach a lateral lane before committing. Do not jump straight through
  // the knight when both opponents are pursuing the same archer.
  if(Math.hypot(x-f.x,z-f.z)>.5)
   this.bearing=turnToward(this.bearing,Math.atan2(x-f.x,z-f.z),dt,7,4);
  const flank=this.bearing+(this.attacks%2?-1:1)*1.76;
  const dx=x+3.05*Math.sin(flank)-b.x,dz=z+3.05*Math.cos(flank)-b.z;
  const offset=Math.hypot(dx,dz);
  const clear=offset<1.15||b.phaseTime>2.45;

  if(clear&&d<=3.35&&(this.attacks%3===2||this.attacks%3===0&&f.attack?.type==='charge')){
   b.ex=b.x;b.ez=b.z;
   this.enter('roar');
  }else if(clear&&d<=6&&b.phaseTime>=.4){
   const end=project(b,x-1.55*Math.sin(b.angle),z-1.55*Math.cos(b.angle));
   b.ex=end.x;b.ez=end.z;
   this.enter('bite');
  }else{
   // Circle the player instead of cutting across them on side changes.
   let vx=dx,vz=dz;
   if(d<3.6&&offset>2.8){
    const side=dx*(z-b.z)-dz*(x-b.x)<0?-1:1;
    vx=side*(z-b.z)+(b.x-x)*.28;
    vz=-side*(x-b.x)+(b.z-z)*.28;
   }
   // Steer out of the knight's lane without changing the committed bite or pounce.
   const rx=b.x-f.x,rz=b.z-f.z,gap=Math.hypot(rx,rz);
   if(gap<3.2&&gap>.001&&!(f.lift>2)){
    const pressure=(3.2-gap)/3.2,side=this.attacks%2?-1:1;
    const strength=pressure*(Math.hypot(vx,vz)+2)/gap;
    vx+=strength*(rx-.78*side*rz);vz+=strength*(rz+.78*side*rx);
   }
   const k=Math.min(5,6.4/Math.max(.001,Math.hypot(vx,vz))),blend=1-Math.exp(-12*dt);
   this.vx+=(k*vx-this.vx)*blend;this.vz+=(k*vz-this.vz)*blend;
   const point=project(b,b.x+dt*this.vx,b.z+dt*this.vz,this.scratch);
   b.x=point.x;b.z=point.z;
  }
 }

 strike(players,now){
  const b=this.body,roar=b.phase==='roar',amount=roar?12:16;
  for(const p of players){
   if(!valid(p))continue;
   if((p.effect?.kind==='dash'||p.effect?.kind==='dodge')&&now<p.effect.until)continue;
   const dx=X(p)-b.x,dz=Z(p)-b.z;
   if(Math.hypot(dx,dz)>(roar?3.6:1.9))continue;
   if(!roar&&dx*Math.sin(b.angle)+dz*Math.cos(b.angle)<0)continue;
   p.hp=Math.max(0,p.hp-amount);
   p.damageEvent={id:now,start:now,amount};
  }
  this.attacks++;
  this.enter('recover');
 }

 update(dt,{now,players,f=this.f}){
  const b=this.body;
  if(!b)return;
  if(this.state.isDead||this.state.hp<=0)return this.onTarcitDeath();
  this.now=now;
  if(!b.hp){
   b.phaseTime=Math.max(0,Math.min(b.duration,(now-b.deadAt)/1000));
   return;
  }
  this.separate(players);
  // Short movement steps prevent passing through players during the leap.
  let remaining=Math.min(2,dt);
  while(remaining>0){
   const step=Math.min(remaining,.025,b.duration?b.duration-b.phaseTime:Infinity);
   remaining-=step;
   if(b.phase==='pounce'){
    const t=step/(b.duration-b.phaseTime);
    Object.assign(b,project(b,b.x+(b.ex-b.x)*t,b.z+(b.ez-b.z)*t));
   }
   b.phaseTime+=step;
   if(b.phase==='flank')this.flank(step,players,f);
   this.separate(players);
   if(!b.duration||b.phaseTime<b.duration-1e-8)continue;
   if(b.phase==='bite')this.enter('pounce');
   else if(b.phase==='pounce'||b.phase==='roar')this.strike(players,now);
   else this.enter('flank');
  }
 }

 onTarcitDeath(){this.reset()}
 reset(){
  if(this.f&&this.f.kangal===this.body)delete this.f.kangal;
  if(this.state){
   delete this.state.damageMultiplier;
   delete this.state.holyAuraActive;
  }
  this.vx=this.vz=this.bearing=0;this.body=this.f=this.state=null;
 }
 dispose(){this.reset()}
}

