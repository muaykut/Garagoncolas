import {lockExit} from '../../shared/tarcit.js';
import {TarcitCorpseCollider} from '../boss/TarcitCorpseCollider.js';

const FIXED_DT=1/60;
export function createMovement(){
 const sim={x:0,y:0},out={x:0,y:0},target={x:0,y:0};
 let id=null,remaining=0,lastTime=-Infinity;
 const corpse=new TarcitCorpseCollider();
 const predictPosition=(x,y,dx,dy,result,state)=>lockExit(y,corpse.resolve(x,y,x+dx,y+dy,result),state);
 function step(me,motion,snapshotAt,t,delta,state){
  corpse.sync(state);
  const moving=motion.x!==0||motion.y!==0;
  const stale=t-snapshotAt>250;
  const reset=!!me.grab||me.effect?.kind==='knockdown'&&me.effect.until>Date.now()||id!==me.id||t-lastTime>250||Math.hypot(me.x-sim.x,me.y-sim.y)>65;
  id=me.id;lastTime=t;
  if(reset||!moving||stale){
   remaining=0;
   if(reset||(!stale&&snapshotAt>=motion.since)){
    sim.x=out.x=me.x;sim.y=out.y=me.y;
   }
   if(corpse.contains(out.x,out.y))corpse.update(0,out);
   return out;
  }
  const speed=me.crouch?40:me.block?60:motion.walk?40:100;
  const vx=motion.x*speed,vy=motion.y*speed;
  remaining+=delta;
  // Reconcile small server corrections over time without resetting the step clock.
  while(remaining+1e-9>=FIXED_DT){
   remaining-=FIXED_DT;
   const age=Math.max(0,(t-snapshotAt)*.001-remaining);
   predictPosition(me.x,me.y,vx*age,vy*age,target,state);
   const dx=vx*FIXED_DT,dy=vy*FIXED_DT;
   const ex=target.x-sim.x-dx,ey=target.y-sim.y-dy;
   const blend=1-Math.exp(-FIXED_DT*5);
   predictPosition(sim.x,sim.y,dx+ex*blend,dy+ey*blend,sim,state);
  }
  // Render the fractional step without committing it to the simulation.
  return predictPosition(sim.x,sim.y,vx*remaining,vy*remaining,out,state);
 }
 step.dispose=()=>{corpse.dispose();id=null};
 return step;
}
