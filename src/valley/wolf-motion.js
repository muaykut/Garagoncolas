import {sample,turnController} from './kadim-motion.js';
import * as T from 'three';
import {animateHero} from './rig.js';
import {terrainHeight} from './world-geometry.js';
import {articulate,solveChain} from './grip.js';

const V=T.Vector3,Q=T.Quaternion;
const smooth=T.MathUtils.smoothstep;
const mix=T.MathUtils.lerp;

// The mixer owns the base pose. IK, weight transfer and aiming are applied once,
// in that order, and never fed back into the next mixer sample.
export function wolfMotion(root,bones){
 const hands=articulate(root),rotate=turnController();
 const mixer=new T.AnimationMixer(root);
 const actions=Object.fromEntries(root.animations.map(c=>[c.name,mixer.clipAction(c)]));
 const {idle,walk,run}=actions;
 if(!idle||!walk||!run)throw new Error('Wolfmark hareket klipleri eksik');
 const cache=bones.map(b=>b.quaternion.clone());
 const rig=Object.fromEntries(bones.map(b=>[b.name,b]));
 const legs=['L_','R_'].map((s,i)=>({side:i?-1:1,thigh:rig[s+'Thigh'],shin:rig[s+'Shin'],foot:rig[s+'Foot'],anchor:null,planted:new V()}));
 let current=idle.play(),facing=null,phase=0,turn=0;
 const baseHip=rig.Hips.position.clone();
 const hip=rig.Hips;
 const footPoint=new V(),difference=new V(),pole=new V(),footRotation=new Q(),footEuler=new T.Euler();
 const strides=[walk,run],sides=['L','R'];

 function plant(leg,amount,running,deltaYaw,reach){
  const {thigh,shin,foot,side}=leg;
  const a=Math.atan2(.026,.415)-thigh.rotation.x;
  const b=-Math.atan2(.084,.395)-thigh.rotation.x-shin.rotation.x;
  let forward=Math.hypot(.415,.026)*Math.sin(a)+Math.hypot(.395,.084)*Math.sin(b);
  const down=Math.hypot(.415,.026)*Math.cos(a)+Math.hypot(.395,.084)*Math.cos(b);
  const yaw=root.rotation.y;
  const cycle=(phase+(side<0?.5:0))%1,stance=mix(.51,.29,running);
  const support=cycle<stance&&amount>.8;
  // Carry Mixamo swing timing through the flight phase, keeping planted feet anchored.
  if(cycle>stance){
   const flight=(cycle-stance)/(1-stance);
   forward=mix(forward,reach,.35*amount*Math.sin(Math.PI*flight)**2);
  }
  const lift=Math.max(0,baseHip.y-down-.11);
  const pitch=thigh.rotation.x+shin.rotation.x+foot.rotation.x;
  const target=root.localToWorld(footPoint.set(side*mix(.17,.101,amount),0,forward));
  if(!support||Math.abs(deltaYaw)>.14)leg.anchor=null;
  if(support){
   if(!leg.anchor)leg.anchor=leg.planted.copy(target);
   const offset=difference.copy(leg.anchor).sub(target);
   offset.y=0;
   if(offset.length()>.125)leg.anchor.copy(target);
   else target.addScaledVector(offset,1-smooth(cycle,stance-.046,stance));
  }
  const floor=terrainHeight(target.x,target.z);
  target.y=floor+.11+lift;
  const s=Math.sin(yaw),c=Math.cos(yaw);
  const gradient=(terrainHeight(target.x+s*.12,target.z+c*.12)-terrainHeight(target.x-s*.12,target.z-c*.12))/.24;
  const slope=T.MathUtils.clamp(Math.atan(gradient),-.32,.32)*(1-smooth(lift,0,.09));
  const rotation=footRotation.setFromEuler(footEuler.set(pitch-slope,yaw+side*.05*(1-amount),0,'YXZ'));
  solveChain(thigh,shin,foot,target,pole.set(s+.045*side*c,0,c-.045*side*s),rotation);
 }

 function step(q,pose,dt,now,sprinting,initialYaw){
  const speed=q.travel/dt;
  const moving=speed>(current===idle?.24:.105)&&!pose.work&&!pose.gathering&&!pose.fishing&&!pose.dodge;
  const direction=moving&&!pose.directed?(q.travelAngle??q.angle):q.angle;
  if(facing===null)facing=moving?direction:initialYaw;
  const change=rotate(facing,moving||pose.directed?direction:null,dt,pose.directed);
  facing+=change;
  turn=mix(turn,T.MathUtils.clamp(change/dt,-4,4),1-Math.exp(-dt*10));
  root.rotation.set(0,facing,0);
  const next=!moving?idle:sprinting&&!pose.crouch&&!pose.block?run:walk;
  if(next!==current){
   const other=[idle,walk,run].find(a=>a!==next&&a!==current);
   other.stop();
   next.reset().setEffectiveWeight(1).play();
   next.crossFadeFrom(current,.2,false);
   current=next;
  }
  const runWeight=run.isRunning()?run.getEffectiveWeight():0;
  const length=mix(1.4,2.8,runWeight);
  const advance=moving?Math.min(q.travel,dt*7)/length:0;
  for(const action of strides){
   const duration=action.getClip().duration;
   action.time=phase*duration;
   action.timeScale=advance*duration/dt;
  }
  phase=(phase+advance)%1;
  for(let i=0;i<bones.length;i++)bones[i].quaternion.copy(cache[i]);
  hip.position.copy(baseHip);
  mixer.update(dt);
  baseHip.copy(hip.position);
  for(let i=0;i<bones.length;i++)cache[i].copy(bones[i].quaternion);
  const weight=a=>a.isRunning()?a.getEffectiveWeight():0;
  const amount=Math.min(1,weight(walk)+weight(run)),running=weight(run);
  pose.phase=phase*Math.PI*2;pose.weight=amount;
  const swing=Math.cos(pose.phase)*amount,shift=Math.sin(pose.phase)*amount;
  const rest=sample('Breathing Idle',now/9917),pace=sample('Standard Walk',phase),dash=sample('Sprint',phase);
  const curve=i=>mix(rest[i],mix(pace[i],dash[i],running),amount);
  hip.position.x+=.022*shift;
  rig.Spine.rotation.x+=curve(1)*.25;
  hip.rotation.set(0,-.065*swing,.033*shift);
  rig.Spine.rotation.y=.106*swing;
  rig.Chest.rotation.y=.065*swing+.28*curve(0);
  rig.Chest.rotation.z=-.029*shift-.017*turn;
  rig.Neck.rotation.y=-.059*swing+.04*turn;
  rig.Head.rotation.y=-.044*swing+.049*turn;
  for(const side of sides){
   const sign=side==='L'?1:-1;
   const arm=rig[side+'_UpperArm'],elbow=rig[side+'_Forearm'];
   arm.rotation.x=mix(arm.rotation.x,.065+sign*swing*(.365+.228*running),amount);
   const idx=sign===1?2:5;
   arm.rotation.x=mix(arm.rotation.x,curve(idx),.45);
   arm.rotation.z=-sign*(.104+.053*running);
   elbow.rotation.x=mix(elbow.rotation.x,-.29-.65*running+.115*sign*swing,amount);
   elbow.rotation.x=mix(elbow.rotation.x,curve(idx+1),.45);
  }
  if(pose.attack||pose.work||pose.react||pose.block||pose.blade||pose.dodge||pose.jump||pose.crouch){
   animateHero(bones,pose,now);
   bones.forEach((b,i)=>{
    if(/Thigh|Shin|Foot/.test(b.name)&&!pose.jump&&!pose.dodge)b.quaternion.copy(cache[i]);
   });
  }
  if(!pose.jump&&!pose.dodge)for(const leg of legs)plant(leg,amount,running,change,curve(leg.side>0?4:7)*.01);
  else for(const leg of legs)leg.anchor=null;
 }
 return {step,hands,get state(){return current.getClip().name},dispose(){mixer.stopAllAction();mixer.uncacheRoot(root)}};
}