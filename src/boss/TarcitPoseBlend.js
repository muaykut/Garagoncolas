import {ease} from './TarcitMotion.js';

// Cross-fade procedural channels BEFORE solving the arms, keeping the hands on
// one rigid hilt. Do not filter the impact itself or the existing aerial poses.
const channels=['yaw','lean','dip','pelvis','sway','cloak','arm','turn','lift','charge'];
const travel=p=>p==='chase'||p==='strafe'||p==='ready';
const prepare=p=>p==='windup'||p==='chargePrep'||p==='cleavePrep'||p==='bladePrep';
export class TarcitPoseBlend {
 constructor(){
  this.from=new Float64Array(channels.length);
  this.last=new Float64Array(channels.length);
  this.reset();
 }
 reset(){this.phase=null;this.start=this.duration=this.time=0;this.from.fill(0);this.last.fill(0)}
 dispose(){this.reset()}
 sample(m,phase,time){
  if(time<this.time||time-this.time>.24)this.phase=null;
  if(this.phase!==phase){
   this.duration=0;
   if(this.phase&&(travel(phase)||prepare(phase))){
    this.from.set(this.last);this.start=time;
    this.duration=prepare(phase)?.085:.115;
   }
   this.phase=phase;
  }
  this.time=time;
  const w=this.duration?ease((time-this.start)/this.duration):1;
  for(let i=0;i<channels.length;i++){
   const key=channels[i];
   if(w<1)m[key]=this.from[i]+w*(m[key]-this.from[i]);
   this.last[i]=m[key];
  }
 }
}
