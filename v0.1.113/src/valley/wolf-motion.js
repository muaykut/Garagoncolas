import {AnimationMixer,MathUtils} from 'three';
import {animateHero} from './rig.js';
import {terrainHeight} from './world-geometry.js';

// Keep game actions separate from the in-place clips so aiming cannot move the camera.
export function wolfMotion(root,bones){
 const mixer=new AnimationMixer(root);
 const actions=Object.fromEntries(root.animations.map(clip=>[clip.name,mixer.clipAction(clip)]));
 const {idle,walk,run}=actions;
 if(!idle||!walk||!run)throw new Error('Wolfmark hareket klipleri eksik');
 const cache=bones.map(b=>b.quaternion.clone());
 const rig=Object.fromEntries(bones.map(b=>[b.name,b]));
 const legs=['L_','R_'].map((s,i)=>({side:i?-1:1,thigh:rig[s+'Thigh'],shin:rig[s+'Shin'],foot:rig[s+'Foot']}));
 const upper=Math.hypot(.415,.026),lower=Math.hypot(.395,.084);
 function plant(){
  const yaw=root.rotation.y,c=Math.cos(yaw),s=Math.sin(yaw);
  for(const {thigh,shin,foot,side} of legs){
   const a=Math.atan2(.026,.415)-thigh.rotation.x;
   const b=-Math.atan2(.084,.395)-thigh.rotation.x-shin.rotation.x;
   const forward=upper*Math.sin(a)+lower*Math.sin(b);
   const down=upper*Math.cos(a)+lower*Math.cos(b);
   const x=root.position.x+.17*side*c+forward*s,z=root.position.z-.17*side*s+forward*c;
   const delta=terrainHeight(x,z)-root.position.y;
   if(Math.abs(delta)<.0005)continue;
   const vertical=down-delta;
   const bend=Math.acos(MathUtils.clamp((vertical*vertical+forward*forward-upper*upper-lower*lower)/(2*upper*lower),-1,1));
   const angle=Math.atan2(forward,vertical)+Math.atan2(lower*Math.sin(bend),upper+lower*Math.cos(bend));
   const pitch=thigh.rotation.x+shin.rotation.x+foot.rotation.x;
   thigh.rotation.x=Math.atan2(.026,.415)-angle;
   shin.rotation.x=bend-Math.atan2(.026,.415)-Math.atan2(.084,.395);
   foot.rotation.x=pitch-thigh.rotation.x-shin.rotation.x;
  }
 }
 let current=idle.play(),facing=null;
 const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
 const stride=new Map([[walk,1.4],[run,2.8]]);
 function step(q,pose,dt,now,sprinting,initialYaw){
  if(facing===null)facing=q.walk?q.angle:initialYaw;
  const directed=pose.directed||q.walk;
  if(directed)facing+=wrap(q.angle-facing)*(1-Math.exp(-dt*(pose.directed?26:15)));
  root.rotation.set(0,facing,0);
  const speed=q.travel/dt;
  const moving=speed>(current===idle?.21:.085)&&!pose.work&&!pose.fishing&&!pose.dodge;
  const next=!moving?idle:sprinting&&!pose.crouch&&!pose.block?run:walk;
  if(next!==current){
   const phase=current===idle?0:current.time/current.getClip().duration;
   next.reset().setEffectiveWeight(1).play();
   if(next!==idle)next.time=phase*next.getClip().duration;
   next.crossFadeFrom(current,.2,false);
   current=next;
  }
  for(const [action,length] of stride){
   action.timeScale=MathUtils.clamp(speed,0,7)*action.getClip().duration/length;
  }
  // Restore mixer output before applying the next frame of hand IK or combat.
  bones.forEach((b,i)=>b.quaternion.copy(cache[i]));
  mixer.update(dt);
  bones.forEach((b,i)=>cache[i].copy(b.quaternion));
  pose.phase=current===idle?0:Math.PI*2*current.time/current.getClip().duration;
  if(pose.attack||pose.work||pose.fishing||pose.react||pose.block||pose.blade||pose.dodge||pose.jump||pose.crouch){
   animateHero(bones,pose,now);
   bones.forEach((b,i)=>{
    const legs=/Thigh|Shin|Foot/.test(b.name);
    if(legs&&!pose.jump&&!pose.dodge)b.quaternion.copy(cache[i]);
   });
  }
  if(!pose.jump&&!pose.dodge)plant();
 }
 return {step,get state(){return current.getClip().name},dispose(){mixer.stopAllAction();mixer.uncacheRoot(root)}};
}
