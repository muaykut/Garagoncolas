import {grab} from './TarcitGrab.js';

// Base cooldown (ms), then close, medium and long-range weights.
const pool=[
 ['leap',11200,0,21,39],
 ['lunge',7000,0,30,0],
 ['melee',1450,24,0,0],
 ['combo',3700,26,0,0],
 ['grab',6400,23,0,0],
 ['charge',4800,7,23,27],
 ['cleave',4100,10,16,18],
 ['blade',7200,7,10,9],
 ['meteor',29000,3,5,7]
];
const family=id=>id==='lunge'?'grab':id;
const minAttackInterval=260;

export class TarcitCombatDirector {
 history=[null,null,null];
 ready=new Float64Array(pool.length);
 weights=new Float64Array(pool.length);
 constructor(){this.reset()}
 reset(){
  this.history.fill(null);this.ready.fill(0);this.weights.fill(0);
  this.nextAt=0;this.active=null;
 }
 dispose(){this.reset()}
 finish(now,phase2){
  this.active=null;
  this.nextAt=now+minAttackInterval*(phase2 ? .75 : 1);
 }
 record(id,now,phase2){
  this.active=id;
  const key=family(id),h=this.history;
  h[2]=h[1];h[1]=h[0];h[0]=key;
  for(let i=0;i<pool.length;i++){
   if(family(pool[i][0])===key)this.ready[i]=now+pool[i][1]*(phase2 ? .81 : 1);
  }
 }
 availableWeight(d,now,phase2){
  if(this.active||now<this.nextAt||!Number.isFinite(d)||d<0)return 0;
  const band=d<=2.6?2:d<=grab.maxGrabEngageRange?3:4;
  let total=0;
  for(let i=0;i<pool.length;i++){
   const id=pool[i][0],key=family(id);
   let w=pool[i][band];
   if(!phase2&&id!=='charge'&&id!=='melee'&&id!=='blade'&&id!=='cleave')w=0;
   if(this.ready[i]>now||key===this.history[0]||id==='leap'&&d<7)w=0;
   else if(key===this.history[1])w*=.18;
   else if(key===this.history[2])w*=.55;
   total+=this.weights[i]=w;
  }
  return total;
 }
 pick(d,now,phase2,random=Math.random){
  const total=this.availableWeight(d,now,phase2);
  if(!total)return null;
  let draw=random()*total;
  for(let i=0;i<pool.length;i++)if((draw-=this.weights[i])<0)return pool[i][0];
  return null;
 }
}
