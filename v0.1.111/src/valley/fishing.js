import * as T from 'three';
import {fishing as F,phase} from '../../shared/fishing.js';
const clamp=x=>Math.max(0,Math.min(1,x));
export class FishingRig{
 constructor(scene){
  const root=this.root=new T.Group();scene.add(root);
  const mesh=(geo,color,parent=root)=>{
   const m=new T.Mesh(geo,new T.MeshBasicMaterial({color,side:T.DoubleSide}));
   parent.add(m);return m;
  };
  this.rod=mesh(new T.CylinderGeometry(.012,.035,1,8),0xba8147);
  this.float=mesh(new T.SphereGeometry(.11,12,8),0xff4420);
  mesh(new T.CylinderGeometry(.021,.021,.29,6),0xffe8a1,this.float).position.y=.15;
  mesh(new T.SphereGeometry(.048,8,6),0xff3426,this.float).position.y=.31;
  this.line=new T.Line(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(6),3)),new T.LineBasicMaterial({color:0xffefd0}));
  this.line.frustumCulled=false;root.add(this.line);
  this.wave=mesh(new T.RingGeometry(.94,1,40),0xffffff);
  this.wave.rotation.x=-Math.PI/2;this.wave.material.transparent=true;
  this.drops=Array.from({length:9},()=>mesh(new T.SphereGeometry(.028,5,4),0xbceaff));
  this.hand=new T.Vector3();this.dir=new T.Vector3();this.tip=new T.Vector3();
 }
 update(q,s,t){
  const {hand,tip,dir,rod,line,wave}=this;
  const x=s.x/20-30,z=s.y/20-18,y=F.seaLevel,age=t-s.castTime;
  const f=clamp(age/F.castMs),back=s.result?clamp((t-s.result.at)/F.resolveMs):0;
  const stage=phase(s,t),beat=Math.min(2,Math.floor((t-s.biteTime)/F.dipMs));
  const elapsed=beat<0?t-s.land:t-s.biteTime-beat*F.dipMs;
  const dip=beat<0?0:Math.sin(Math.PI*clamp(elapsed/380))*(.12+.145*beat);
  const a=q.angle;
  if(this.model!==q.model){this.model=q.model;this.arm=q.model?.obj.getObjectByName('R_Hand')}
  const arm=this.arm;
  if(arm)arm.getWorldPosition(hand);
  else hand.set(q.a+.35*Math.sin(a),q.h+1.12,q.b+.35*Math.cos(a));
  const angle=.36+1.76*Math.cos(Math.PI*.5*clamp(f*1.8))+back;
  dir.set(Math.sin(a)*Math.cos(angle),Math.sin(angle),Math.cos(a)*Math.cos(angle));
  rod.position.copy(hand).addScaledVector(dir,1.04);rod.scale.y=2.4;
  rod.quaternion.setFromUnitVectors(rod.up,dir);
  tip.copy(hand).addScaledVector(dir,2.24);
  const k=f*(1-back),bob=this.float.position;
  bob.set(x,y+.064+.028*Math.sin(t*.006)-dip,z).lerp(tip,1-k);
  bob.y+=4*k*(1-k)*1.65;
  const pos=line.geometry.attributes.position;
  pos.setXYZ(0,tip.x,tip.y,tip.z);pos.setXYZ(1,bob.x,bob.y,bob.z);pos.needsUpdate=true;
  const u=elapsed/440,power=beat<0?.9:.5+.44*beat;
  wave.visible=u>=0&&u<1&&!s.result;
  if(wave.visible){
   wave.position.set(x,y+.032,z);wave.scale.setScalar(.14+u*power);wave.material.opacity=1-u;
  }
  for(let i=0;i<this.drops.length;i++){
   const d=this.drops[i];d.visible=wave.visible&&i<7*power;
   if(d.visible)d.position.set(x+Math.cos(i*2.4)*u*power,y+u*(1-u)*power*(1+i%3*.48),z+Math.sin(i*2.4)*u*power);
  }
  return stage;
 }
 dispose(){this.root.removeFromParent();this.root.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})}
}
const $=id=>document.getElementById(id);
let last='',session='',submitted=false;
export function reel(s,send){
 if(!s.result&&!submitted){submitted=true;send('pull',{id:s.id})}
}
function sound(audio,beat){
 if(!audio)return;
 const osc=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime;
 const hz=[345,475,650,1220,885,205][beat];
 osc.frequency.setValueAtTime(hz,t);osc.frequency.exponentialRampToValueAtTime(hz*(beat===3?1.2:.48),t+.13);
 g.gain.setValueAtTime(beat===3?.08:.04,t);g.gain.exponentialRampToValueAtTime(.0001,t+.24);
 osc.connect(g).connect(audio.destination);osc.start();osc.stop(t+.25);
}
export function fishingHUD(s,t,audio,toast,scene){
 const box=$('fishingHUD'),alert=$('fishSignal');
 if(!s){box.hidden=alert.hidden=true;submitted=false;return}
 const state=phase(s,t),r=s.result;
 if(session!==s.id){
  session=s.id;last='';submitted=false;
  box.style.setProperty('--center',50*(s.zoneStart+s.zoneEnd)+'%');
  box.style.setProperty('--good',100*F.goodWidth+'%');box.style.setProperty('--perfect',100*F.perfectWidth+'%');
 }
 const step=r?r.q==='miss'?5:4:state==='Casting'?-1:state==='Waiting'?0:state==='Biting'?1+Math.floor((t-s.biteTime)/F.dipMs):3;
 const bar=$('fishBar');
 box.hidden=false;bar.hidden=s.mode==='bobber_only'||(r?r.at<s.reel:step<3);
 alert.hidden=step!==3||s.mode==='bar_only';
 if(!alert.hidden){
  const point=scene.screenPoint(s.x/20-30,F.seaLevel+.65,s.y/20-18);
  alert.style.left=(point?clamp(point[0]/scene.canvas.width)*100:50)+'%';
  alert.style.top=(point?clamp(point[1]/scene.canvas.height)*100:36)+'%';
 }
 if(!bar.hidden)$('fishNeedle').style.left=100*clamp(((r?.at??t)-s.reel)*s.barSpeed)+'%';
 if(step===last)return;
 last=step;
 if(step>=0)sound(audio,step);
 box.dataset.grade=r?.q||'';
 $('fishText').textContent=r?({perfect:'Mükemmel!',good:'İyi!',miss:'Kaçtı!'})[r.q]:
 step===-1?'Olta atılıyor…':step===0?'Bekleniyor…  ·  Esc ile bırak':step<3?step+'/3  ·  Bekle':s.mode==='bobber_only'?'!  Şimdi çek':'3/3  ·  Altın bölgede çek   [E / Space / Sol tık]';
 if(r){
  const v=F.catches[r.item];
  toast(r.q==='miss'?'Balık oltadan kaçtı':(r.item==='nothing'?'Olta boş çekildi!':v.icon+' '+v.name+' ×1 ('+v.sellPrice+' altın)')+' · +'+r.xp+' Balıkçılık XP');
 }
}
