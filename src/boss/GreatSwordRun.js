import {Euler,Quaternion,Vector3,MathUtils} from 'three';
import {sampleRun,RUN_STRIDE} from './run-data.js';

const up=new Vector3(0,1,0);
export class GreatSwordRun {
 data=new Float32Array(30);
 axis=new Vector3();
 pos=new Vector3();
 rot=new Quaternion();
 angles=new Euler();
 constructor(){this.reset()}
 reset(){this.weight=this.from=this.at=this.distance=0;this.active=false;this.time=-Infinity}
 dispose(){this.reset()}
 update(phase,distance,time){
  const active=phase==='chase';
  if(!active&&phase!=='ready'&&phase!=='strafe'&&!phase?.endsWith('Prep')&&phase!=='windup'){
   this.reset();return;
  }
  if(time<this.time||time-this.time>.25){
   this.reset();this.active=active;this.from=this.weight=active?1:0;
  }
  if(active!==this.active){this.from=this.weight;this.at=time;this.active=active}
  this.time=time;
  this.weight=MathUtils.lerp(this.from,active?1:0,MathUtils.smoothstep(time-this.at,0,active ? .14 : .115));
  if(active)this.distance=distance;
  if(this.weight)sampleRun(this.distance/RUN_STRIDE,this.data);
 }
 rotate(node,index){
  const a=this.data;
  this.angles.set(a[index],a[index+1],a[index+2],'XYZ');
  node.quaternion.slerp(this.rot.setFromEuler(this.angles),this.weight);
 }
 torso(chest,head){
  if(!this.weight)return;
  chest.position.lerp(this.pos.fromArray(this.data),this.weight);
  this.rotate(chest,6);this.rotate(head,9);
 }
 weapon(sword){
  if(!this.weight)return;
  const a=this.data;
  this.pos.fromArray(a,24);
  this.axis.fromArray(a,27).sub(this.pos).normalize();
  sword.position.lerp(this.pos.addScaledVector(this.axis,.141),this.weight);
  sword.quaternion.slerp(this.rot.setFromUnitVectors(up,this.axis),this.weight);
 }
 leg(side,hip,end,foot){
  if(!this.weight)return;
  const a=this.data,i=side<0?12:18;
  this.pos.fromArray(a);this.pos.x+=side*.209*Math.cos(a[4]);this.pos.z-=side*.209*Math.sin(a[4]);
  hip.lerp(this.pos,this.weight);
  end.lerp(this.pos.fromArray(a,i),this.weight);
  this.rotate(foot,i+3);
 }
}
