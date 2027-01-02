import {createHunter} from './tarcit-ai.mjs';
import {band,bossId,bossAim,onMosaic,timing,wave} from '../shared/tarcit.js';
import {constrain,elevation} from '../src/valley/path.js';
import {trace} from '../src/valley/ballistics.js';

const center={kind:bossId,x:600,y:360,h:35+bossAim};
const max=1200;
const duration=(wave.limit+wave.half)/wave.speed;
const inside=p=>Math.hypot(p.x-center.x,p.y-center.y)<=wave.limit*20;

// Network players expose maxHp. The server keeps baseMax and worn bonuses.
function entryMaxHp(p){
 if(p.maxHp!=null)return p.maxHp;
 if(p.baseMax==null)return 0;
 let hp=p.baseMax+((p.level??1)-1)*8+(p.up??0)*5+(p.talents??0)*3;
 for(let i=0;i<(p.gear?.length??0);i++){
  const g=p.gear[i];
  if(((g.slot||'seal')==='seal'?p.equipped:p.equipment?.[g.slot])===g.id)hp+=g.vitality||0;
 }
 return hp;
}

export function createEncounter(){
 const state={start:null,hp:max,max};
 const dog={kind:'kangal'},dogHit={},bossHit={};
 const target={...center},hunter=createHunter(state,target);
 let previousAge=0,contacts=new WeakSet(),distances=new WeakMap();
 function reset(players=[]){
  if(state.start===null)return;
  hunter.cancel();state.start=null;state.hp=state.max=max;delete state.damageEvent;delete state.death;delete state.isDead;
  for(const p of players)delete p.damageEvent;
  previousAge=0;contacts=new WeakSet();distances=new WeakMap();
 }
 function update(now,players){
  if(state.start===null){
   let playerCount=0,maxHpInArena=0;
   for(let i=0;i<players.length;i++){
    const p=players[i];
    if(p.hp<=0||p.active===false||p.isDead||!onMosaic(p))continue;
    playerCount++;
    maxHpInArena=Math.max(maxHpInArena,entryMaxHp(p));
   }
   if(!playerCount)return;
   state.hp=state.max=maxHpInArena>0?maxHpInArena*10*playerCount:max;
   state.start=now;
  }else if(!players.some(inside))return reset(players);
  if(state.isDead)return;
  const age=now-state.start-timing.landing;
  if(state.fight?.repulse){
   previousAge=duration+1;
   hunter.update(now,players);
   return;
  }
  if(age>=duration||state.holyAuraActive)hunter.update(now,players,age<duration);
  if(age<0||previousAge>duration)return;
  // Sweep the ring between ticks, including the final partial tick.
  const {inner}=band(previousAge),{outer}=band(age);
  previousAge=age;
  for(const p of players){
   if(contacts.has(p))continue;
   const dx=p.x-center.x,dy=p.y-center.y,r=Math.hypot(dx,dy)/20;
   const before=distances.get(p)??r;
   distances.set(p,r);
   if(Math.max(before,r)<inner||Math.min(before,r)>outer)continue;
   contacts.add(p);
   if((p.jumpAt>0&&now-p.jumpAt<760)||
      (['dash','dodge'].includes(p.effect?.kind)&&now<p.effect.until))continue;
   p.hp=Math.max(0,p.hp-55);
   p.damageEvent={id:now,start:now,amount:55};
   Object.assign(p,constrain(p.x,p.y,p.x+(r?3*dx/r:0),p.y+(r?3*dy/r:60)));
  }
 }
 function aim(now,id=bossId){
  if(!state.hp||state.start===null||now<state.start+timing.ready)return null;
  if(id===bossId)return target;
  const k=state.fight?.kangal;
  if(id!=='kangal'||!(k?.hp>0))return null;
  dog.x=600+20*k.x;dog.y=360+20*k.z;dog.angle=k.angle;
  dog.lift=k.phase==='pounce'?.85*Math.sin(Math.PI*k.phaseTime/k.duration):0;
  dog.h=elevation(k.x,k.z)+1.15+dog.lift;
  return dog;
 }
 function strike(now,from,to,damage){
  if(!aim(now)||!(damage>0&&Number.isFinite(damage)))return false;
  const boss=trace(from,to,target,bossHit);
  const pet=aim(now,'kangal')&&trace(from,to,dog,dogHit);
  if(pet&&(!boss||pet.t<boss.t)){
   const amount=hunter.spirit.applyDamageToKangal(damage,now);
   if(amount)state.fight.kangal.damageEvent={start:now,amount};
   return amount>0;
  }
  if(!boss)return false;
  state.hp=Math.max(0,state.hp-damage);
  if(!state.hp){
   const f=state.fight;
   state.isDead=true;
   state.death={at:now,x:f?.x??0,z:f?.z??0,angle:f?.angle??0};
   hunter.cancel();
  }else hunter.summon(now);
  state.damageEvent={start:now,amount:damage};
  return true;
 }
 return {state,update,reset,dispose(){reset();hunter.dispose()},aim,strike,pushing:p=>hunter.repulse.pushing(p)};
}
