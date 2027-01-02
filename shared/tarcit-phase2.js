import {chainPose,chainTravel} from '../src/boss/TarcitMotion.js';
// Seconds and world metres. Both peers evaluate the same ground target.
export const leap=Object.freeze({windup:.5,landing:1.65,end:2.65,radius:4.5,speed:18,width:.65});
import {grab,reachFraction} from '../src/boss/TarcitGrab.js';
export {grab,reachFraction};
export {chain as combo} from '../src/boss/TarcitMotion.js';
const clamp=t=>Math.min(1,Math.max(0,t));
const smooth=t=>t*t*(3-2*t);
export function leapPose(e,age,out){
 const t=clamp((age-leap.windup)/(leap.landing-leap.windup));
 const u=smooth(t*t);
 out.x=e.x+(e.ex-e.x)*u;
 out.z=e.z+(e.ez-e.z)*u;
 out.y=e.y+(e.ey-e.y)*u+8.8*4*t*(1-t);
 return out;
}
export function grabHeight(t,impact=1.4){
 const lift=impact-grab.pin-grab.slam;
 return t<lift?smooth(clamp(t/lift)):1-smooth(clamp((t-lift)/grab.slam));
}
export function divinePose(e,now,pose){
 const t=Math.max(0,(now-e.start)*.001);
 if(e.type==='leap'){
  leapPose(e,t,pose);
  if(t<leap.windup){pose.phase='divinePrep';pose.t=t/leap.windup}
  else if(t<leap.landing){pose.phase='divineFlight';pose.t=(t-leap.windup)/(leap.landing-leap.windup)}
  else{pose.phase='divineImpact';pose.t=clamp((t-leap.landing)/(leap.end-leap.landing))}
 }else if(e.type==='combo'){
  const u=chainTravel(t);
  pose.x=e.x+u*(e.ex-e.x);pose.z=e.z+u*(e.ez-e.z);pose.y=e.y+u*(e.ey-e.y);
  const step=u<.55?u/.55:(u-.55)/.45;
  pose.plant=Math.hypot(e.ex-e.x,e.ez-e.z)*(u<.55?.55:-.45)*Math.sin(Math.PI*step);
  chainPose(t,pose);
 }else{
  const u=reachFraction(e,t),hold=t-e.catchAt,lift=e.impact-e.catchAt-grab.slam;
  pose.x=e.x+u*(e.ex-e.x);pose.z=e.z+u*(e.ez-e.z);
  pose.y=e.y+u*(e.ey-e.y);
  if(e.missed){pose.phase='grabMiss';pose.t=clamp((t-e.stopAt)/grab.recover)}
  else if(t<grab.prep){pose.phase='grabPrep';pose.t=t/grab.prep}
  else if(hold<0||!e.pinned&&!e.struck){pose.phase='grabReach';pose.t=clamp((t-grab.prep)/(e.catchAt-grab.prep))}
  else if(hold<lift){pose.phase='grabLift';pose.t=hold/lift}
  else if(hold<lift+grab.slam){pose.phase='grabSlam';pose.t=(hold-lift)/grab.slam}
  else{pose.phase='grabRecover';pose.t=clamp((hold-lift-grab.slam)/grab.recover)}
 }
}
