import {mosaicRadius} from '../src/valley/path.js';
// Server epoch milliseconds; positions in metres unless tagged as network units.
export const timing=Object.freeze({rise:1200,draw:950,leap:1800,impact:850,landing:3950,ready:4800});
export const wave=Object.freeze({speed:35/2400,half:.8,limit:58,height:.55});
export const bossId='tarcit',bossAim=1.62;
export const onMosaic=p=>(p.x-600)**2+(p.y-360)**2<=(20*mosaicRadius)**2;
export function band(ageMs,out={}){
 const r=ageMs*wave.speed;
 out.active=ageMs>=0&&r-wave.half<=wave.limit;
 out.inner=Math.max(0,r-wave.half);
 out.outer=Math.min(wave.limit,Math.max(0,r+wave.half));
 return out;
}
const ease=t=>t*t*(3-2*t);
export function bossPose(start,now,out={}){
 const age=start==null?-1:now-start;
 out.x=0;out.y=37;out.z=-45.1;
 if(age<0){
  out.phase='seated';out.t=0;out.y=37.25;out.z=-47.03;
 }else if(age<timing.rise){
  out.phase='rise';out.t=age/timing.rise;
  const u=ease(out.t);
  out.y+=.25*(1-u);out.z-=1.93*(1-u);
 }else if(age<timing.rise+timing.draw){
  out.phase='draw';out.t=(age-timing.rise)/timing.draw;
 }else if(age<timing.landing){
  out.phase='leap';out.t=(age-timing.rise-timing.draw)/timing.leap;
  const u=out.t;
  out.z*=1-u;out.y=37-2*u+4*10.6*u*(1-u);
 }else{
  out.z=0;out.y=35;
  out.phase=age<timing.ready?'impact':'ready';
  out.t=Math.min(1,(age-timing.landing)/timing.impact);
 }
 return out;
}

// Block only outbound crossings through the southern doorway.
export function lockExit(py,out,state){
 const lip=360+54*20;
 if(state?.start!=null&&!state.isDead&&state.hp>0&&py<=lip&&out.y>lip&&Math.abs(out.x-600)<40)
  out.y=lip;
 return out;
}
