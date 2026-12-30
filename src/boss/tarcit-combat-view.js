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
 let active=null,walk=0;
 function cancel(){
  if(active!==null)effects.cancel();
  active=null;
 }
 function apply(f,now,pose,time,camera,player){
  if(f?.kangal){
   kangal??=new TarcitKangalSkill(scene,king);
   kangal.sync(f,now,pose);
  }else if(kangal){kangal.dispose();kangal=null}
  if(!f){cancel();walk=0;king.root.rotation.y=0;return}
  const a=f.attack,lag=Math.max(0,Math.min(.125,(now-f.stamp)*.001));
  let x=f.x,z=f.z;
  king.root.rotation.y=f.angle;
  if(!a)cancel();
  if(f.moving){
    const d=(f.strafe?1.15:4.3)*lag,heading=f.angle+(f.strafe?Math.PI/2:0);
    x+=d*Math.sin(heading);z+=d*Math.cos(heading);
    walk=Math.max(walk,f.walk+d);
    pose.phase=f.strafe?'strafe':'chase';pose.t=walk;
   }
  if(a){
   const pt=Math.min(a.duration,a.phaseTime+lag),t=pt/a.duration;
   if(a.phase==='prep'){pose.phase=prep[a.type];pose.t=t}
   if(a.phase==='cast'){
    if(a.type!=='cleave'){pose.phase=cast[a.type];pose.t=t}
    else if(pt<.36){pose.phase='cleaveSwing';pose.t=pt/.36}
    else if(pt<.68){pose.phase='recover';pose.t=(pt-.36)/.32}
    if(a.type==='charge'){
     x=a.x+(a.ex-a.x)*t;z=a.z+(a.ez-a.z)*t;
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
 return {apply,render,hint,dispose(){cancel();kangal?.dispose();effects.dispose()}};
}
