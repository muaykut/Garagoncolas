import {travel} from '../../shared/travel.js';
import {predictPosition} from './world-geometry.js';

const FIXED_DT=1/60;
export function createMovement(){
 const sim={x:0,y:0},out={x:0,y:0},target={x:0,y:0};
 let id=null,remaining=0,lastTime=-Infinity;
 return function step(me,motion,snapshotAt,t,delta,peers=[]){
  const advance=(x,y,dx,dy,point)=>travel(x,y,dx,dy,point,peers,me.id,predictPosition);
  const moving=motion.x!==0||motion.y!==0;
  const dodge=me.effect?.kind==='dodge'&&me.effect.until>Date.now();
  const stale=t-snapshotAt>250;
  const reset=id!==me.id||t-lastTime>250||Math.hypot(me.x-sim.x,me.y-sim.y)>65;
  id=me.id;lastTime=t;
  if(reset||dodge||!moving||stale){
   remaining=0;
   if(reset||dodge||(!stale&&snapshotAt>=motion.since)){
    sim.x=out.x=me.x;sim.y=out.y=me.y;
   }
   return out;
  }
  const speed=me.crouch?40:me.block?60:motion.walk?40:100;
  const vx=motion.x*speed,vy=motion.y*speed;
  remaining+=delta;
  // Reconcile small server corrections over time without resetting the step clock.
  while(remaining+1e-9>=FIXED_DT){
   remaining-=FIXED_DT;
   const age=Math.max(0,(t-snapshotAt)*.001-remaining);
   advance(me.x,me.y,vx*age,vy*age,target);
   const dx=vx*FIXED_DT,dy=vy*FIXED_DT;
   const ex=target.x-sim.x-dx,ey=target.y-sim.y-dy;
   const blend=1-Math.exp(-FIXED_DT*5);
   advance(sim.x,sim.y,dx+ex*blend,dy+ey*blend,sim);
  }
  // Render the fractional step without committing it to the simulation.
  return advance(sim.x,sim.y,vx*remaining,vy*remaining,out);
 };
}
