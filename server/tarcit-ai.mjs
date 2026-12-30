import {TarcitRepulse} from '../src/boss/TarcitRepulse.js';
import {TarcitKangalMiniboss} from '../src/boss/TarcitKangalMiniboss.js';
import {phases,phaseDuration,fallTime,speed,crescentHit,segmentDistance} from '../shared/tarcit-special.js';
import {wave,bossAim} from '../shared/tarcit.js';
import {constrain,elevation} from '../src/valley/path.js';

const X=p=>(p.x-600)/20,Z=p=>(p.y-360)/20;
const valid=p=>p.hp>0&&Math.hypot(X(p),Z(p))<=wave.limit;
const cycle=['charge','cleave','blade'];
const guarded=(p,now)=>(p.effect?.kind==='dash'||p.effect?.kind==='dodge')&&now<p.effect.until;

export function createHunter(state,target){
 let focus=null,f,last,serial=0,next=0,delay=0,melee=false,phaseIndex=0,fallen=0;
 const repulse=new TarcitRepulse();
 const spirit=new TarcitKangalMiniboss();
 const hit=new Set(),point={};
 function cancel(){
  repulse.reset();
  if(state.isDead)spirit.onTarcitDeath();else spirit.reset();
  delete state.damageMultiplier;delete state.holyAuraActive;
  focus=null;phaseIndex=fallen=0;
  delete state.fight;f=null;last=null;next=delay=0;melee=false;hit.clear();
  target.x=600;target.y=360;target.h=35+bossAim;target.angle=0;
 }
 function position(x,z){
  constrain(target.x,target.y,600+x*20,360+z*20,target);
  f.x=X(target);f.z=Z(target);target.h=elevation(f.x,f.z)+bossAim;
 }
 function begin(type,p,dist){
  focus=p;
  const x=f.x,z=f.z,angle=f.angle,dx=Math.sin(angle),dz=Math.cos(angle);
  const a=f.attack={id:++serial,type,x,z,angle,ex:x,ez:z,targets:[],phaseTime:0,phase:'prep',duration:0};
  if(type==='charge'){
   // Stop before solid masonry rather than projecting the dash through it.
   const length=Math.min(42,dist<8?dist+2.3:dist-1.65);
   for(let i=1;i<=Math.ceil(length*4);i++){
    const d=Math.min(length,i/4),nx=x+d*dx,nz=z+d*dz;
    constrain(600+a.ex*20,360+a.ez*20,600+nx*20,360+nz*20,point);
    if(Math.hypot(X(point)-nx,Z(point)-nz)>.02)break;
    a.ex=nx;a.ez=nz;
   }
  }else if(type==='cleave'){
   const b=x*dx+z*dz;
   const reach=Math.max(2,Math.sqrt(Math.max(0,b*b+58*58-x*x-z*z))-b);
   a.ex=x+reach*dx;a.ez=z+reach*dz;
  }else if(type==='blade'){
   for(let i=0;i<9;i++){
    const theta=angle+i*Math.PI/4,r=i===0?0:i%2?4.9:7;
    constrain(p.x,p.y,p.x+20*r*Math.sin(theta),p.y+20*r*Math.cos(theta),point);
    a.targets.push({x:X(point),z:Z(point)});
   }
  }
  hit.clear();fallen=phaseIndex=0;a.duration=phaseDuration(a,0);
  f.moving=false;f.strafe=false;
 }
 function hurt(p,now,damage,push,x,z,stun=0){
  if(hit.has(p)||!valid(p))return;
  hit.add(p);
  if(guarded(p,now))return;
  const dx=X(p)-x,dz=Z(p)-z,d=Math.hypot(dx,dz);
  damage*=state.damageMultiplier??1;
  p.hp=Math.max(0,p.hp-damage);p.damageEvent={id:now,start:now,amount:damage};
  if(stun)p.stunnedUntil=now+stun;
  constrain(p.x,p.y,p.x+20*push*(d?dx/d:Math.sin(f.angle)),p.y+20*push*(d?dz/d:Math.cos(f.angle)),p);
 }
 function cast(a,from,to,players,now){
  const dx=Math.sin(a.angle),dz=Math.cos(a.angle);
  if(a.type==='charge'){
   const ox=f.x,oz=f.z,t=to/a.duration;
   position(a.x+(a.ex-a.x)*t,a.z+(a.ez-a.z)*t);
   for(const p of players){
    if(segmentDistance(X(p),Z(p),ox,oz,f.x,f.z)<=1.5)hurt(p,now,28,3,a.x,a.z);
    else if(to>=a.duration&&Math.hypot(X(p)-f.x,Z(p)-f.z)<=3.4)hurt(p,now,28,3,f.x,f.z);
   }
  }else if(a.type==='blade'){
   while(fallen<a.targets.length&&to>=fallTime(fallen)){
    const q=a.targets[fallen++];
    for(const p of players)if(Math.hypot(X(p)-q.x,Z(p)-q.z)<=2.25)hurt(p,now,26,1.6,q.x,q.z,450);
   }
  }else for(const p of players){
   const x=X(p)-a.x,z=Z(p)-a.z,forward=x*dx+z*dz;
   if(a.type==='cleave'){
    if(crescentHit(x*dz-z*dx,forward,from*speed,to*speed))hurt(p,now,24,1,a.x,a.z);
   }else if(from<.18&&to>=.18&&Math.hypot(x,z)<=2.8&&forward>=0)hurt(p,now,17,.65,a.x,a.z);
  }
 }
 function initialize(now){
  if(!f){
   f=state.fight={x:0,z:0,angle:0,walk:0,moving:false,stamp:now,attack:null};
   last=now;delay=.42;
  }
 }
 function summon(now){
  if(state.isDead||!(state.hp>0&&state.hp<=state.max*.5)||state.holyAuraActive||repulse.active)return;
  initialize(now);
  focus=null;fallen=phaseIndex=0;hit.clear();delay=0;melee=false;
  repulse.start(f,now);
 }
 function update(now,players,openingWave=false){
  if(!state.hp||state.isDead)return cancel();
  initialize(now);
  summon(now);
  let dt=Math.max(0,(now-last)/1000);last=f.stamp=now;
  if(f.repulse){
   if(repulse.update(now,players)){
    delete f.repulse;repulse.reset();
    spirit.spawn({state,f,now});
   }
   return;
  }
  if(f.kangal)spirit.update(dt,{now,players,f});
  if(openingWave)return;
  const moveDt=Math.min(.15,dt);
  const a=f.attack;
  if(a){
   while(dt>0){
    const from=a.phaseTime,step=Math.min(dt,a.duration-from);
    a.phaseTime+=step;dt-=step;
    if(a.phase==='cast')cast(a,from,a.phaseTime,players,now);
    if(a.phaseTime<a.duration-1e-8)break;
    if(++phaseIndex===phases.length){
     f.attack=null;delay=0;melee=a.type!=='melee';break;
    }
    a.phase=phases[phaseIndex];a.phaseTime=0;a.duration=a.type==='melee'&&phaseIndex>=2
     ? (phaseIndex===2 ? .22 : .14) : phaseDuration(a,phaseIndex);
   }
   // A launched crescent owns its hit list until the far wall. Its caster
   // is free to pursue during travel, impact and the VFX fade-out.
   if(f.attack){
    if(a.type==='melee'||a.phase==='prep')return;
    if(a.phase==='cast'&&(a.type!=='cleave'||a.phaseTime<.68))return;
    if(a.type==='charge'&&a.phase==='impact'&&a.phaseTime<.30)return;
   }
  }
  let p=null,d=Infinity;
  // Follow through toward the original target until the projectile clears.
  // Reacquire immediately if they leave the arena or disconnect.
  if(f.attack&&focus&&players.includes(focus)&&valid(focus)){
   p=focus;d=Math.hypot(X(p)-f.x,Z(p)-f.z);
  }else for(const q of players)if(valid(q)){
   const r=Math.hypot(X(q)-f.x,Z(q)-f.z);
   if(r<d){p=q;d=r}
  }
  if(!p){f.moving=false;return}
  const dx=X(p)-f.x,dz=Z(p)-f.z;
  if(d>.001)target.angle=f.angle=Math.atan2(dx,dz);
  if(!f.attack){
   delay-=dt;
   if(melee&&d<=2.35)return begin('melee',p,d);
   if(delay<=0)return begin(cycle[next++%3],p,d);
  }
  // Keep the guard mobile while a detached projectile crosses the arena.
  // The projectile retains its launch angle and collision coordinates.
  f.strafe=false;
  if(f.attack?.type==='cleave'&&d>.2&&d<=1.96){
   const angle=1.15*moveDt/d,c=Math.cos(angle),s=Math.sin(angle);
   const x=f.x,z=f.z;
   position(x+dz*s+dx*(1-c),z-dx*s+dz*(1-c));
   const actual=Math.hypot(f.x-x,f.z-z);
   f.strafe=f.moving=actual>.001;f.walk+=actual;
   target.angle=f.angle=Math.atan2(X(p)-f.x,Z(p)-f.z);
   return;
  }
  const step=Math.min(Math.max(0,d-1.9),4.3*moveDt);
  f.moving=step>.001;
  if(f.moving){
   position(f.x+step*dx/d,f.z+step*dz/d);f.walk+=step;
  }
 }
 return {update,cancel,summon,spirit,repulse};
}
