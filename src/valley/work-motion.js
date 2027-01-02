import * as T from 'three';
import {gripAt,solveChain} from './grip.js';
import {logging,config} from './life-config.js';
import {terrainHeight} from './world-geometry.js';

const V=T.Vector3,Q=T.Quaternion;
const ramp=T.MathUtils.smoothstep,lerp=T.MathUtils.lerp;
const vertical=new V(0,1,0);
const horizontal=new Q(.5,.5,.5,.5);
const support=new Q().setFromAxisAngle(vertical,-.81);

// One reusable burst per avatar. The tool edge is the emitter, not the character origin.
function burst(scene){
 const count=9,geo=new T.BufferGeometry(),xyz=new T.BufferAttribute(new Float32Array(3*count),3);
 geo.setAttribute('position',xyz);
 const points=new T.Points(geo,new T.PointsMaterial({size:.027,color:0xecc183,transparent:true,depthWrite:false}));
 points.visible=false;points.frustumCulled=false;scene.add(points);
 let age=1,wood=false;
 return {
  hit(tool,chop,mining){
   wood=chop;age=0;
   points.position.set(0,chop?.57:.393,chop?.24:0);
   tool.localToWorld(points.position);
   points.material.color.setHex(mining?0xffda71:chop?0xecc183:0xbba487);
   points.material.size=mining?.046:chop?.028:.014;
  },
  update(dt){
   age+=dt;points.visible=age<.34;
   if(!points.visible)return;
   points.material.opacity=1-ramp(age,.08,.34);
   const spread=age*(wood?1.14:.41);
   for(let i=0;i<count;i++)xyz.setXYZ(i,spread*Math.cos(2.4*i),spread*(.51+.14*i)-4.9*age*age,spread*Math.sin(2.4*i));
   xyz.needsUpdate=true;
  },
  dispose(){scene.remove(points);geo.dispose();points.material.dispose()}
 };
}

import {workCurve} from './kadim-motion.js';
export function workMotion(model,scene){
 const root=model.obj,rig=Object.fromEntries(model.bones.map(b=>[b.name,b]));
 const fx=burst(scene),offset=new V(),goal=new V(),rotation=new Q(),elbow=new V(),angle=new T.Euler();
 let weight=0,elapsed=0,chop=false,lastStrike=-1,active=false;
 function update(job,dt,lag,knife,bow){
  fx.update(dt);
  const fresh=job&&(!active||chop!==!!job.chopping);
  if(fresh){elapsed=0;lastStrike=-1;chop=!!job.chopping}
  active=!!job;
  const duration=job?.duration??(chop?logging.duration:config.gatherDuration*1000);
  if(job){
   elapsed+=dt*1000;
   if(Number.isFinite(job.progress)){
    const target=job.progress*duration+Math.min(130,lag);
    elapsed=fresh?target:Math.max(elapsed-dt*1000,lerp(elapsed,target,1-Math.exp(-dt*16)));
   }
   weight=Math.min(1,weight+dt/(chop?.18:.31));
  }else weight=Math.max(0,weight-dt/(chop?.19:.29));
  if(!weight){if(model.axe)model.axe.visible=false;return}
  const w=ramp(weight,0,1);
  if(model.axe)model.axe.visible=chop&&w>.14;
  if(knife)knife.visible=!chop&&w>.14;
  if(bow)bow.visible=w<=.14;
  if(job){
   const distance=Math.hypot(job.x/20-30-root.position.x,job.y/20-18-root.position.z);
   offset.set(0,0,T.MathUtils.clamp(distance-(chop?1.19:.85),-1.13,1.65)).applyQuaternion(root.quaternion);
  }
  // Only the rendered pose steps into reach. Server and camera positions stay unchanged.
  const base=terrainHeight(root.position.x,root.position.z);
  root.position.addScaledVector(offset,w);
  root.position.y+=terrainHeight(root.position.x,root.position.z)-base;
  const cycles=Math.max(0,elapsed-(chop?130:300))/(job?.mining?600:chop?760:520);
  const phase=cycles%1;
  const [yawCurve,lean]=chop?workCurve(job?.mining,cycles):[0,0];
  const diagonal=Math.floor(cycles)%2?-1:1;
  const strike=Math.floor(cycles-(chop?.52:.54));
  const swing=ramp(phase,.24,.52)+.18*ramp(phase,.56,.69)-1.18*ramp(phase,.69,1);
  const breath=Math.sin(elapsed*.0042);
  const twist=chop?.45*yawCurve+.55*(-.52+.78*swing):-.09+.105*Math.sin(phase*6.283);
  const hip=rig.Hips;
  hip.position.y-=w*(chop?.049+.028*swing:.492-.006*breath);
  hip.position.x+=w*(chop?-.07+.105*swing:.04);
  hip.rotation.y+=w*.22*twist;
  rig.Spine.rotation.x+=w*(chop?.07:.43+.016*breath);
  rig.Spine.rotation.y+=w*.38*twist;
  rig.Chest.rotation.y+=w*.4*twist;
  rig.Chest.rotation.x+=w*(chop?.035*swing+.19*lean:.24+.032*Math.sin(phase*6.283));
  rig.Neck.rotation.y-=w*.54*twist;
  rig.Head.rotation.x+=w*(chop?.21:.16);
  for(const side of ['L','R']){
   const left=side==='L',sign=left?1:-1;
   const back=!left&&!chop;
   goal.set(sign*.19,back?.174:.11,chop?sign*.163:left?.37:-.31);
   root.localToWorld(goal);
   rotation.setFromEuler(angle.set(back?1.13:0,root.rotation.y+sign*.12,0,'YXZ'));
   elbow.set(sign*.18,back?-.95:0,1).applyQuaternion(root.quaternion);
   solveChain(rig[side+'_Thigh'],rig[side+'_Shin'],rig[side+'_Foot'],goal,elbow,rotation,w);
  }
  if(chop&&model.axe){
   // Local +Y runs along the haft, +Z is the cutting edge. Both stay in the horizontal plane.
   const yaw=-1.33+1.01*swing+.14*ramp(phase,.56,.68)*(1-ramp(phase,.69,1));
   rotation.setFromAxisAngle(vertical,yaw).multiply(horizontal);
   goal.set(lerp(-.12,-.297+.297*swing,w),lerp(.97,1.12-.038*swing,w),.314+.101*swing);
   if(!job?.mining){
    const lift=diagonal*.22*(1-swing);
    rotation.premultiply(new Q().setFromAxisAngle(new V(1,0,0),-lift));
    goal.y+=lift*.32;
   }
   if(job?.mining){
    rotation.setFromAxisAngle(new V(1,0,0),.24+1.6*swing);
    goal.set(-.04,1.46-.45*swing,.16+.24*swing);
   }
   gripAt(root,'R',goal,rotation,elbow.set(-1,-.52,-.46),job?1:w);
   goal.set(0,-.206,0);root.worldToLocal(model.axe.localToWorld(goal));
   gripAt(root,'L',goal,rotation.multiply(support),elbow.set(1,-.54,-.55),job?1:w);
  }else{
   const cut=ramp(phase,.19,.54)-ramp(phase,.62,.98);
   const up=ramp(phase,.58,.78)*(1-ramp(phase,.8,1));
   goal.set(-.11+.13*cut,.367+.053*up+.011*breath,.69-.145*cut);
   rotation.setFromEuler(angle.set(2.15+.13*cut,-.13+.22*cut,.09,'YXZ'));
   gripAt(root,'R',goal,rotation,elbow.set(-1,-.2,-.7),w);
   goal.set(.23,.29+.009*breath,.68);
   gripAt(root,'L',goal,rotation.setFromEuler(angle.set(1.05,0,-.4)),elbow.set(1,-.3,-.4),w);
  }
  model.locomotion.hands.R(.08+.89*w);
  model.locomotion.hands.L(chop?.97:.09);
  if(job&&strike>lastStrike){
   lastStrike=strike;
   const tool=chop?model.axe:knife;
   if(tool&&w>.82&&phase<(chop?.68:.74))fx.hit(tool,chop,job.mining);
  }
 }
 return {update,dispose:fx.dispose};
}