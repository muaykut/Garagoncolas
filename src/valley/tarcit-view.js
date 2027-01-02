import {TarcitGrabFX} from '../boss/TarcitGrabFX.js';
import {TarcitLeapFX} from '../boss/TarcitLeapFX.js';
import {divinePose,leap} from '../../shared/tarcit-phase2.js';
import {TarcitMeteorFX} from '../boss/TarcitMeteorFX.js';
import {meteor,meteorPose} from '../../shared/tarcit-meteor.js';
import {TarcitRepulseFX} from '../boss/TarcitRepulseFX.js';
import {repulseDuration} from '../../shared/tarcit-repulse.js';
import {TarcitDeathSequence} from '../boss/TarcitDeathSequence.js';
import {combatView} from '../boss/tarcit-combat-view.js';
import {Vector3,Quaternion,MathUtils} from 'three';
import {createTarcit} from './tarcit-model.js';
import {createWave} from './tarcit-wave.js';
import {band,bossId,bossPose,timing,wave} from '../../shared/tarcit.js';
import {keyLabel} from './keybinds.js';
import './tarcit.css';

const smooth=MathUtils.smoothstep;
const divineLabels={leap:'Kutsal S\u0131\u00e7ray\u0131\u015f',combo:'K\u0131l\u0131\u00e7 Serisi',grab:'Kavra ve Vur',lunge:'At\u0131larak Yakalama'};
export function prepareEncounter(snapshot){
 const b=snapshot.tarcit;
 if(b?.start!=null&&b.hp>0&&snapshot.serverNow>=b.start+timing.ready){
  const dog=b.fight?.kangal;
  if(dog?.hp>0){
   const lift=dog.phase==='pounce' ? .85*Math.sin(Math.PI*dog.phaseTime/dog.duration) : 0;
   snapshot.mobs.push({kind:'kangal',id:'kangal',name:'Kutsal Kangal',x:600+20*dog.x,y:360+20*dog.z,
    angle:dog.angle,lift,hp:dog.hp,max:dog.max,damageEvent:dog.damageEvent});
  }
  snapshot.mobs.push({kind:bossId,id:bossId,name:'Tarcıt',x:600+20*(b.fight?.x??0),y:360+20*(b.fight?.z??0),angle:b.fight?.angle??0,lift:b.fight?.lift??0,hp:b.hp,max:b.max,damageEvent:b.damageEvent});
 }
}
// While the front is on its way, Space in tactical view is an escape input.
export function waveIncoming(data,now){
 const b=data?.tarcit;
 if(b?.start==null||b.isDead||b.fight?.repulse||b.holyAuraActive)return false;
 const d=Math.hypot(data.me.x-600,data.me.y-360)/20;
 return now-b.start<=timing.landing+(Math.min(d,wave.limit)+wave.half)/wave.speed+90;
}

export function encounter(scene){
 const king=createTarcit(scene),ring=createWave(scene),pose={},radii={};
 const jaw=new TarcitGrabFX(scene);
 const slam=new TarcitLeapFX(scene);
 const blast=new TarcitRepulseFX(scene),rain=new TarcitMeteorFX(scene);
 const combat=combatView(scene,king),death=new TarcitDeathSequence();
 const normalPosition=new Vector3(),normalRotation=new Quaternion();
 const bar=document.getElementById('sovereign'),hp=bar.querySelector('i'),label=bar.querySelector('small');
 const numbers=bar.querySelector('b'),zone=document.querySelector('.location');
 let lastFilming=false,previousHp=-1,previousMax=-1,previousHint='',cinema=null,seen=null,lastHud=-Infinity;
 function hud(state,age,distance,now,me){
  const visible=state?.start!=null&&distance<=60;
  if(bar.hidden===visible){bar.hidden=!visible;zone.hidden=visible}
  if(!visible)return;
  if(previousHp!==state.hp||previousMax!==state.max){
   hp.style.transform='scaleX('+state.hp/state.max+')';
   numbers.textContent=state.hp+' / '+state.max;
   previousHp=state.hp;previousMax=state.max;
  }
  if(now-lastHud<45)return;
  lastHud=now;
  const remaining=(distance-wave.half)/wave.speed-age;
  let hint='';
  if(state.hp<=0)hint='Tarcıt yenildi';
  else if(state.fight?.repulse)hint='Kutsal Savurma';
  else if(state.fight?.divine){
   const e=state.fight.divine;
   hint=e.type==='leap'&&now-e.start>=leap.landing*1000?'Kutsal Sars\u0131nt\u0131':divineLabels[e.type];
  }
  else if(state.fight?.meteor){
   const elapsed=(now-state.fight.meteor.start)*.001;
   hint=elapsed<meteor.descent?'Kutsal Meteor Yağmuru':elapsed<meteor.landing?'Merkezden uzaklaş':'Şok dalgası';
  }
  else if(age<-1800)hint='Tahtın hükümdarı uyanıyor';
  else if(age<0)hint='Şok dalgasına hazırlan';
  else if(!state.holyAuraActive&&radii.active&&remaining>=-120){
   hint=remaining<490?'Şimdi zıpla  ·  '+keyLabel('jump'):
    'Dalga  '+(remaining/1000).toFixed(1).replace('.',',')+' sn    ◆    '+keyLabel('jump')+' Zıpla   /   '+keyLabel('shift')+' Kaçın   /   '+keyLabel('e')+' Atıl';
  }
  if(!hint&&state.fight)hint=combat.hint(state.fight,me,now);
  if(hint!==previousHint){label.textContent=hint;previousHint=hint}
 }
 function update(state,now,camera,player,time,me,dt){
  const epoch=state?.start;
  const age=epoch==null?-Infinity:now-epoch-timing.landing;
  const distance=Math.hypot(player.x,player.z);
  band(age,radii);
  hud(state,age,distance,now,me);
  if(epoch!==seen){
   seen=epoch;cinema=epoch!=null&&now-epoch<700&&Math.hypot(me.x-600,me.y-360)<=1200?epoch:null;
  }
  const repulse=state?.fight?.repulse;
  const storm=state?.isDead?null:state?.fight?.meteor;
  const divine=state?.isDead?null:state?.fight?.divine;
  slam.update(divine?.type==='leap'?divine:null,now);
  rain.update(storm,now);
  blast.update(repulse,now);
  if(state?.isDead){
   jaw.reset();
   if(death.event!==state.death.at){
    combat.apply(null,now,pose,time,camera,player);
    ring.update(-1,0,0);
    king.sword.visible=true;
    death.startDeath({king,event:state.death});
   }
   king.root.visible=distance<85;
   death.update(Math.max(0,(now-state.death.at)*.001-death.time));
   return false;
  }
  if(death.isDead)death.reset();
  bossPose(epoch,now,pose);
  combat.apply(state?.fight,now,pose,time,camera,player);
  if(divine)divinePose(divine,now,pose);
  if(storm){
   const elapsed=Math.max(0,(now-storm.start)*.001);
   meteorPose(storm,elapsed,pose);
   if(elapsed<meteor.rise){
    pose.phase='meteorRise';pose.t=elapsed/meteor.rise;
   }else if(elapsed<meteor.landing){
    pose.phase='leap';pose.t=.32+.68*Math.max(0,(elapsed-meteor.descent)/(meteor.landing-meteor.descent));
   }else{
    pose.phase='impact';pose.t=Math.min(1,(elapsed-meteor.landing)*1000/timing.impact);
   }
  }
  if(repulse){
   pose.phase=repulse.phase;
   pose.t=Math.max(0,Math.min(1,(now-repulse.start)/(1000*repulseDuration)));
  }
  king.root.visible=!!state&&state.hp>0&&distance<85;
  if(king.root.visible){
   king.root.position.set(pose.x,pose.y,pose.z);
   king.pose(pose.phase,pose.t,time,pose.plant);
  }
  jaw.update(king.root.visible?divine:null,now,king.shieldHand);
  combat.render(king.root.visible?state?.fight:null,dt);
  ring.update(repulse||state?.holyAuraActive?-1:age*.001,radii.inner,radii.outer);
  // Temporarily frame the throne, follow the arc, then return to the live
  // player camera before the front can reach a player sprinting from the gate.
  const filming=epoch!=null&&cinema===epoch&&age<970;
  if(lastFilming!==filming){
   lastFilming=filming;document.body.classList.toggle('throne-intro',filming);
  }
  if(filming){
   normalPosition.copy(camera.position);normalRotation.copy(camera.quaternion);
   const flight=smooth(age,-1880,-90);
   const back=smooth(age,245,970);
   camera.position.set(2.45+flight*7,pose.y+2.15+flight*5,pose.z+6.8+flight*5);
   camera.lookAt(0,pose.y+1.62-.55*flight,pose.z);
   camera.position.lerp(normalPosition,back);camera.quaternion.slerp(normalRotation,back);
  }
  if(age>=0&&age<475&&distance<60){
   const strength=.105*(1-age/475)**2;
   camera.position.x+=strength*Math.sin(age*.145);
   camera.position.y+=strength*Math.cos(age*.112);
  }
  if(filming||age>=0&&age<475)camera.updateMatrixWorld();
  return filming;
 }
 function dispose(){
  document.body.classList.remove('throne-intro');jaw.dispose();slam.dispose();rain.dispose();blast.dispose();death.dispose();combat.dispose();ring.dispose();king.dispose();bar.hidden=true;zone.hidden=false;
 }
 return {update,dispose};
}
