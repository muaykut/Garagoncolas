import {TarcitPlayback,drive,meleeTravel} from './TarcitMotion.js';
import {TarcitKangalSkill} from './TarcitKangalSkill.js';
import {TarcitSpecialAttacks} from './TarcitSpecialAttacks.js';
import {elevation} from '../valley/path.js';
import {speed,lengths} from '../../shared/tarcit-special.js';

const prep={charge:'chargePrep',blade:'bladePrep',cleave:'cleavePrep',melee:'windup'};
const cast={charge:'chargeRun',blade:'bladeDrop',cleave:'cleaveSwing',melee:'slash'};
const labels={charge:'Kutsal Hücum',blade:'Gök Kılıçları',cleave:'Rünlü Savuruş',melee:'Kılıç Darbesi'};
export function combatView(scene,king){
 let kangal=null;
 const effects=new TarcitSpecialAttacks(scene,king),ctx={};
 const playback=new TarcitPlayback();
 let active=null;
 function cancel(){
  if(active!==null)effects.cancel();
  active=null;
 }
 function reset(){
  cancel();playback.reset();king.root.rotation.y=0;
  kangal?.dispose();kangal=null;ctx.targets=null;
 }
 function apply(f,now,pose,time,camera,player){
  pose.plant=0;
  if(!f){reset();return}
  if(f?.kangal){
   kangal??=new TarcitKangalSkill(scene,king);
   kangal.sync(f,now,pose);
  }else if(kangal){kangal.dispose();kangal=null}

  const a=f.attack,lag=Math.max(0,Math.min(.125,(now-f.stamp)*.001));
  pose.x=f.x;pose.z=f.z;
  playback.sample(f,pose,time,lag);
  king.root.rotation.y=playback.yaw;
  let x=pose.x,z=pose.z;
  if(!a)cancel();
  if(a){
   const pt=Math.min(a.duration,a.phaseTime+lag),t=pt/a.duration;
   if(a.phase==='prep'){pose.phase=prep[a.type];pose.t=t}
   if(a.phase==='cast'){
    if(a.type!=='cleave'){pose.phase=cast[a.type];pose.t=t}
    else if(pt<.36){pose.phase='cleaveSwing';pose.t=pt/.36}
    else if(pt<.68){pose.phase='recover';pose.t=(pt-.36)/.32}
    if(a.type==='charge'||a.type==='melee'){
     const u=a.type==='charge'?drive(t):meleeTravel(pt);
     x=a.x+(a.ex-a.x)*u;z=a.z+(a.ez-a.z)*u;
     if(a.type==='charge')pose.t=u;
     else pose.plant=Math.hypot(a.ex-a.x,a.ez-a.z)*Math.sin(Math.PI*u);
    }
   }
   if(a.phase==='impact'||a.phase==='cleanup'){
    const tail=pt+(a.phase==='cleanup'?lengths[a.type][2]:0);
    if(a.type==='melee'){
     pose.phase='recover';pose.t=(pt+(a.phase==='cleanup'?.22:0))/.36;
    }else if(a.type==='charge'&&tail<.30){
     pose.phase='chargeRecover';pose.t=tail/.30;
    }else if(a.type==='cleave'&&a.duration>0){
     const elapsed=Math.hypot(a.ex-a.x,a.ez-a.z)/speed+tail;
     if(elapsed<.68){
      pose.phase=elapsed<.36?'cleaveSwing':'recover';
      pose.t=elapsed<.36?elapsed/.36:(elapsed-.36)/.32;
     }
    }
   }
   if(a.type==='charge'&&a.phase==='impact'&&pt<.24){
    const force=.092*(1-pt/.24)**2*Math.max(0,1-Math.hypot(player.x-x,player.z-z)/18);
    camera.position.y+=force*Math.cos(143*pt);camera.position.x+=force*Math.sin(109*pt);
    camera.updateMatrixWorld();
   }
   Object.assign(ctx,a);ctx.phaseTime=pt;
   ctx.travel=a.phase==='prep'?0:a.phase==='cast'?pt*speed:Math.hypot(a.x-a.ex,a.z-a.ez);
  }
  pose.x=x;pose.z=z;pose.y=elevation(x,z);
 }
 function render(f,dt){
  kangal?.update(dt);
  const a=f?.attack;
  if(!a||a.type==='melee'){cancel();return}
  if(active!==a.id){
   cancel();active=a.id;effects.startAttack(a.type,ctx);
  }
  effects.update(dt);
 }
 function hint(f,me,now){
  if(now<me.stunnedUntil)return 'Sersemledin';
  const a=f.attack;
  if(!a)return '';
  return labels[a.type]+(a.phase==='prep'?'  ·  '+(a.duration-a.phaseTime).toFixed(1).replace('.',',')+' sn':'');
 }
 return {apply,render,hint,reset,dispose(){reset();playback.dispose();effects.dispose()}};
}
