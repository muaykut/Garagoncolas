import {miningHead} from './woodaxe.js';
import {createHalysPool} from './halys.js';
import {isInsect} from './ballistics.js';
import {ParpaliPool} from './parpali.js';
import {clone as cloneRig} from 'three/addons/utils/SkeletonUtils.js';
import {wolfMotion} from './wolf-motion.js';
import {wolfLevels} from './wolf-levels.js';
function remoteAvatar(template,scene){
 const obj=cloneRig(template),bones=[];
 obj.traverse(o=>{if(o.isBone)bones.push(o)});
 scene.add(obj);
 return {obj,bones,locomotion:wolfMotion(obj,bones),updateLOD:wolfLevels(obj),offset:[0,0,0]};
}
function releaseAvatar(q){
 if(!q.remote)return;
 q.remote.locomotion.dispose();
 q.remote.obj.removeFromParent();
 // Shared avatar meshes belong to the template. Only release per-avatar equipment.
 for(const part of [q.knife,q.bow,q.remote.axe])part?.traverse(o=>{
  if(o.isMesh){o.geometry.dispose();o.material.dispose()}
 });
 const rigs=new Set();
 q.remote.obj.traverse(o=>{if(o.isSkinnedMesh)rigs.add(o.skeleton)});
 for(const rig of rigs)rig.dispose();
}
import {workMotion} from './work-motion.js';
import {bladePose,shaftPose} from './aim-pose.js';
import {FishingRig} from './fishing.js';
import {grove,axe} from './birch.js';
import {trader} from './life-config.js';
import {drawPose} from './archery.js';
import {makeHasan,makeGuard,guard} from './hasan.js';
import * as T from 'three';
import {bake} from './poses.js';
import {landHeight,terrainHeight,clamp} from './world-geometry.js';
import {animateHero} from './rig.js';
import {wear} from './weapons.js';

const states=['idle','walk','hit','react','work'];
const sheep=['Idle','Wander','Graze','Flee','Dead'];
function geometry(frame,next){
 const g=new T.BufferGeometry();
 for(const name of ['position','color','normal']){
  g.setAttribute(name,new T.BufferAttribute(frame[name],3));
  if(next&&name!=='color')g.morphAttributes[name]=[new T.BufferAttribute(next[name],3)];
 }
 g.computeBoundingSphere();return g;
}
const guardPose={guard:true};
export class Actors{
 constructor(scene,surface,anisotropy=4){
  this.anisotropy=anisotropy;
  this.arrows=[];
  this.scene=scene;this.surface=surface;
  this.flash=new T.MeshLambertMaterial({color:0xffb392,emissive:0xa63219});
  this.normal=new T.Vector3();this.tilt=new T.Quaternion();
  this.cache=new Map();this.jobs=new Map();this.pending=new Map();
  this.records=new Map();this.players=[];this.mobs=[];this.version=0;
  this.parpaliMoving=false;this.pose={};this.empty=new T.BufferGeometry();
  this.ring=new T.Mesh(new T.CircleGeometry(1,24),new T.MeshLambertMaterial({color:0xd8b269,side:T.DoubleSide}));
  this.ring.rotation.x=-Math.PI/2;scene.add(this.ring);
  try{
   this.worker=new Worker(new URL('./pose-worker.js',import.meta.url),{type:'module'});
   this.worker.onmessage=({data})=>this.finish(data.key,data.frames);
   this.worker.onerror=()=>{this.worker.terminate();this.worker=null;this.fallback()};
  }catch{this.worker=null}
  this.npcs=[[trader.x,trader.y,trader.color],[390,330,'#a76f46'],[325,430,'#718399']];
 }
 fallback(){
  if(this.timer||!this.pending.size)return;
  this.timer=setTimeout(()=>{
   this.timer=0;
   const job=this.pending.values().next().value;
   if(job)this.finish(job.key,bake(job));
   this.fallback();
  },8);
 }
 finish(key,frames){
  const job=this.pending.get(key);
  if(!job)return;
  this.pending.delete(key);
  const loop=frames.length===8;
  job.frames=frames.map((f,i)=>geometry(f,frames.length===1?null:frames[i+1]||(loop?frames[0]:null)));
 }
 request(job){
  if(job.sent)return;
  job.sent=true;this.pending.set(job.key,job);
  if(this.worker)this.worker.postMessage(job);
  else this.fallback();
 }
 appearance(type,color,local,level){
  const id=type+':'+color+':'+local+':'+level;
  let set=this.cache.get(id);
  if(!set){
   set={};
   for(const state of type==='lamb'?sheep:states){
    const key=id+':'+state;
    set[state]={key,type,color,local,level,state,sent:false,frames:null};
    this.jobs.set(key,set[state]);
   }
   this.cache.set(id,set);
   this.request(set.idle||set.Idle);
  }
  return set;
 }
 initNPCs(map){
  this.grove=grove(this.scene);
  const gx=guard.x/20-30,gz=guard.y/20-18;
  this.guard=makeGuard();this.guard.position.set(gx,landHeight(gx,gz)+.03,gz);
  this.guard.rotation.y=-1.95;this.scene.add(this.guard);
  for(const v of map.npcs){
   if(v.id!=='smith'){this.npcs.push([v.x,v.y,v.color]);continue}
   const x=v.x/20-30,z=v.y/20-18;
   this.smith=makeHasan();this.smith.position.set(x,landHeight(x,z)+.03,z);
   this.smith.rotation.y=-1.25;this.scene.add(this.smith);
  }
  for(const n of this.npcs){
   const job=this.appearance('hero',n[2],false,1).idle;
   const m=new T.Mesh(this.empty,this.surface);
   const x=n[0]/20-30,z=n[1]/20-18;
   m.position.set(x,landHeight(x,z),z);m.castShadow=m.receiveShadow=true;
   m.updateMatrix();m.matrixAutoUpdate=false;this.scene.add(m);n.push(job,m);
  }
 }
 sync(data,colors,models,atlas){
  this.arrows=data?.arrows||[];this.version++;this.players.length=this.mobs.length=0;
  if(data){
   this.add(data.me,true,true,colors,models);
   for(const q of data.players)this.add(q,true,false,colors,models);
   for(const q of data.mobs){
    if(isInsect(q)&&q.hp<=0){const old=this.records.get('m'+q.id);if(old)old.dead=true;continue;}
    this.add(q,false,false,colors,models);
    if(atlas)atlas.consider(q);
   }
  }
  for(const [key,q] of this.records)if(q.version!==this.version){
   if(q.insect){
    const dead=q.src.hp<=0||data?.fallenIds?.includes(q.src.id)||q.dead;
    q.pool.release(q.insect,dead);
    this.removedInsect=true;
   }
   else{releaseAvatar(q);q.tools?.dispose();q.rig?.dispose();this.scene.remove(q.mesh)}this.records.delete(key);
  }
 }
 add(src,player,local,colors,models){
  const key=(player?'p':'m')+src.id;
  let q=this.records.get(key);
  if(!q){
   if(!player&&src.kind!=='lamb'){
    const pool=src.kind==='halys'
     ?(this.halys??=createHalysPool(this.scene,this.anisotropy))
     :(this.insects??=new ParpaliPool(this.scene,this.anisotropy));
    const insect=pool.acquire(src);
    q={pool,insect,mesh:insect.mesh,x:src.x,y:src.y,angle:0,seed:parseInt(String(src.id).split('_').pop(),10)||0};
   }else{
   const mesh=new T.Mesh(this.empty,this.surface);
   mesh.matrixAutoUpdate=src.kind==='lamb';mesh.morphTargetInfluences=[0];mesh.visible=false;mesh.receiveShadow=true;
   this.scene.add(mesh);
   q={mesh,x:src.x,y:src.y,angle:0,seed:player?0:Number(String(src.id).slice(4))||0};
   }
   this.records.set(key,q);
  }
  if(q.insect&&q.insect.elite!==!!src.elite)q.pool.variant(q.insect,src);
  q.src=src;q.version=this.version;q.local=local;
  if(!player){
   const opponent=src.aggro==null?null:this.records.get('p'+src.aggro);
   q.opponent=opponent?.version===this.version&&opponent.src.id===src.aggro?opponent:null;
  }
  const template=models.get('hero:local')?.template;
  if(player&&!local){
   if(template&&!q.remote)q.remote=remoteAvatar(template,this.scene);
   q.frames??=[];
   if(Math.hypot(src.x-q.x,src.y-q.y)>65)q.frames.length=0;
   q.frames.push({x:src.x,y:src.y,at:performance.now()});
   if(q.frames.length>8)q.frames.shift();
  }
  q.model=player&&(local?models.get('hero:local'):q.remote||models.get('hero:'+src.cls)||models.get('hero'));
  if(q.model){
   if(q.weapon!==src.weapon||q.offhand!==src.offhand||q.equipped!==q.model||q.plus!==src.weaponPlus){
    q.plus=src.weaponPlus;
    wear(q.model.obj,src.weapon,src.offhand,q.plus);
    q.bow=q.model.obj.getObjectByName('L_Hand')?.getObjectByName('grip');
    q.knife=q.model.obj.getObjectByName('R_Hand')?.getObjectByName('grip');
    q.weapon=src.weapon;q.offhand=src.offhand;q.equipped=q.model;
   }
  }else if(!local&&!q.insect){
   const type=player?'hero':'lamb';
   q.set=this.appearance(type,player?colors[src.cls]||'#e7b66e':'',local,player?1:src.level>5?6:1);
   if(type==='lamb')this.request(q.set[src.hp<=0?'Dead':src.state]||q.set.Idle);
   else{
    this.request(q.set.walk);this.request(q.set.hit);
    if(player){this.request(q.set.react);this.request(q.set.work)}
   }
  }
  (player?this.players:this.mobs).push(q);
 }
 smooth(q,x,y,alpha,clock,motion){
  const dx=x-q.x,dy=y-q.y,e=q.src.effect;
  if(dx*dx+dy*dy>4225||e?.kind==='dodge'&&e.until>clock)alpha=1;
  // Reconcile position even after key-up, but don't animate a backwards
  // step when a late snapshot corrects local prediction.
  const advancing=!motion||dx*motion.x+dy*motion.y>0;
  q.travel=advancing?Math.min(.32,Math.hypot(dx,dy)*alpha/20):0;
  q.x+=dx*alpha;q.y+=dy*alpha;
  q.walk=advancing&&(dx*dx+dy*dy)*alpha*alpha>.0001;
  if(q.walk)q.angle=q.travelAngle=Math.atan2(dx,dy);
  const a=q.x/20-30,b=q.y/20-18;
  if(q.a!==a||q.b!==b||q.h===undefined){
   q.a=a;q.b=b;q.h=landHeight(a,b);
  }
 }
 show(q,state,f,angle,shadow){
  const m=q.mesh,frames=q.set[state]?.frames;
  const geo=frames?.[Math.floor(f)]||(q.set.idle||q.set.Idle).frames?.[0];
  if(!geo)return;
  m.visible=true;m.geometry=geo;m.castShadow=shadow;
  m.morphTargetInfluences[0]=frames?f%1:0;
  const changed=m.position.x!==q.a||m.position.y!==q.h||m.position.z!==q.b||m.rotation.y!==angle;
  if(changed||m.matrixAutoUpdate||!q.placed){
   m.position.set(q.a,q.h,q.b);m.rotation.set(0,angle,0);
   if(!m.matrixAutoUpdate)m.updateMatrix();
   q.placed=true;
  }
 }
 update(view,p,target,now,clock,alpha){
  this.grove?.update(p.src||p,clock);
  this.ring.visible=false;
  if(this.guard)this.guard.visible=Math.hypot(p.x-guard.x,p.y-guard.y)<700;
  if(this.guard?.visible&&this.guardBones)animateHero(this.guardBones,guardPose,now);
  if(this.smith){
   const m=this.smith,dx=p.x/20-30-m.position.x,dz=p.y/20-18-m.position.z;
   m.visible=Math.hypot(dx,dz)<35;
  }
  for(let i=0;i<this.npcs.length;i++){
   const n=this.npcs[i],m=n[4],g=n[3].frames?.[0];
   m.visible=!!g&&Math.hypot(p.x-n[0],p.y-n[1])<700;
   if(m.visible)m.geometry=g;
  }
  this.insects?.begin(now);this.halys?.begin(now);
  this.parpaliMoving=false;
  const enemyClock=view.snapshot?view.snapshot.serverNow+performance.now()-view.receivedAt:clock;
  view.effects.begin();
  for(let i=0;i<this.mobs.length;i++){
   const q=this.mobs[i],s=q.src,m=q.mesh;
   m.visible=false;this.smooth(q,s.x,s.y,alpha,clock);
   const dx=q.x-p.x,dy=q.y-p.y,distanceSq=dx*dx+dy*dy;
   if(distanceSq>=750*750)continue;
   view.mobBounds.radius=q.insect?3.4*m.scale.x:2.3;
   view.mobBounds.center.set(q.a,q.h+(q.insect?m.scale.x:1),q.b);
   if(!view.frustum.intersectsSphere(view.mobBounds))continue;
   const lamb=s.kind==='lamb';
   if(s.id===target&&s.hp>0){
    this.ring.visible=true;this.ring.scale.setScalar(lamb?.59:1.75*m.scale.x);
    this.ring.position.set(q.a,q.h+(lamb?.027:.045*m.scale.x),q.b);
   }
   if(lamb){
    const state=s.hp<=0?'Dead':s.state;
    let f=state==='Dead'?0:(now/(state==='Flee'?52:state==='Wander'?110:380)+q.seed)%8;
    if(distanceSq>490*490)f=Math.floor(f);
    this.show(q,state,f,s.angle,distanceSq<490*490);
    const v=m.position,hit=clamp(1-(clock-s.damageEvent?.start)/260,0,1)||0;
    if(q.slopeX!==q.a||q.slopeZ!==q.b){
     q.slopeX=q.a;q.slopeZ=q.b;q.floorY=terrainHeight(q.a,q.b);
     this.normal.set(terrainHeight(q.a-.3,q.b)-terrainHeight(q.a+.3,q.b),.6,
      terrainHeight(q.a,q.b-.3)-terrainHeight(q.a,q.b+.3)).normalize();
     this.tilt.setFromUnitVectors(m.up,this.normal);
     q.tx=this.tilt.x;q.ty=this.tilt.y;q.tz=this.tilt.z;q.tw=this.tilt.w;
    }
    v.y=q.floorY+.12*Math.sin(hit*Math.PI);
    m.quaternion.premultiply(this.tilt.set(q.tx,q.ty,q.tz,q.tw));
    m.scale.setScalar(s.fade?clamp((s.fade-clock)/450,0,1):1);
    m.material=hit>.65?this.flash:this.surface;
   }else{
    const opponent=q.opponent;
    if(Number.isFinite(s.angle))q.angle=s.angle;
    else if(opponent)q.angle=Math.atan2(opponent.x-q.x,opponent.y-q.y);
    if(distanceSq<360000&&(q.walk||enemyClock-s.swingStart<700||enemyClock-s.damageEvent?.start<300))this.parpaliMoving=true;
    q.pool.draw(q,distanceSq,now,enemyClock);
   }
  }
  for(let i=0;i<this.players.length;i++)this.player(this.players[i],view,now,clock);
  this.insects?.end();this.halys?.end();
  view.effects.fly(this.arrows,view.snapshot?view.snapshot.serverNow+performance.now()-view.receivedAt:clock,view.snapshot?.mobs,view.snapshot?.serverNow);view.effects.end();
 }
 player(q,view,now,clock){
  const s=q.src,e=s.effect,m=q.model;
  q.mesh.visible=false;
  if(q.local&&!m)return;
  const shot=e?.projectile&&clock<e.release+285?e:null;
  let hit=e?.start&&!e.projectile&&e.kind===s.cls?(clock-e.start)/(e.until-e.start):0;
  if(!(hit>0&&hit<1))hit=0;
  let react=s.damageEvent?(clock-s.damageEvent.start)/450:0;
  if(!(react>0&&react<1))react=0;
  const cast=s.life?.cast||s.cast;
  if(q.rig)q.rig.root.visible=!!cast;
  const work=s.life?.job||s.work||(e?.kind==='gather'&&clock<e.until?e:null);
  const evade=e?.kind==='dash'&&clock<e.until;
  const blade=s.cls==='ranger'&&e?.blade&&clock<e.until;
  if(hit)q.angle=Math.atan2(e.x-q.x,e.y-q.y);
  if(q.local&&!view.tactical&&blade)q.angle=view.yaw+Math.PI;
  if(shot)q.angle=Math.atan2(e.x-e.fromX,e.y-e.fromY);
  if(evade)q.angle=e.facing;
  if(cast)q.angle=Math.atan2(cast.x-q.x,cast.y-q.y);
  if(work)q.angle=Math.atan2(work.x-q.x,work.y-q.y);
  if(m){
   const pose=this.pose,jump=clamp((clock-(s.jumpAt||0))/760,0,1);
   if(s.cls==='ranger'||m.locomotion){
    if(work?.chopping&&!m.axe)m.axe=axe(m.obj.getObjectByName('R_Hand'));
    if(m.axe){m.axe.visible=!!work?.chopping;miningHead(m.axe,!!work?.mining)}
    if(q.bow)q.bow.visible=!blade&&!work&&!cast;
    if(q.knife)q.knife.visible=(s.cls!=='ranger'||!!blade)&&!work&&!cast;
   }
   pose.blade=!!blade;pose.heavy=blade&&e.skill;
   pose.gathering=!!work;pose.walk=q.walk&&!evade&&!hit&&!react&&!work;
   const dt=clamp((now-(q.gaitAt??now-16))*.001,.001,.08);
   q.gaitAt=now;
   const speed=pose.walk?q.travel/dt:0;
   q.gait=(q.gait||0)+(clamp(speed/1.7,0,1)-(q.gait||0))*(1-Math.exp(-dt*14));
   q.phase=((q.phase||0)+(pose.walk?Math.min(13*dt,q.travel*3.55):0))%(2*Math.PI);
   pose.phase=q.phase;pose.weight=q.gait*(1-4*jump*(1-jump));
   pose.attack=work||react?0:hit;pose.react=work?0:Math.sin(react*Math.PI);pose.work=!!work&&!m.locomotion;pose.chopping=!!work?.chopping&&!m.locomotion;
   pose.dodge=e?.kind==='dodge'&&e.until>clock?Math.sin(Math.PI*clamp((clock-e.start)/(e.until-e.start),0,1)):0;
   pose.crouch=s.crouch;pose.block=s.block;pose.cls=s.cls;pose.weapon=blade?null:s.weapon;pose.offhand=s.cls==='ranger'&&!blade?null:s.offhand;pose.jump=4*jump*(1-jump);
   if(evade)pose.jump=Math.sin(Math.PI*clamp((clock-e.start)/(e.until-e.start),0,1));
   m.obj.visible=true;
   const floor=m.locomotion?terrainHeight(q.a,q.b):q.h;
   m.obj.position.set(q.a+m.offset[0],floor+m.offset[1]-(work&&!work.chopping&&!m.locomotion ? .23 : 0)
     +(evade?.14*pose.jump:3.8*jump*(1-jump))-(s.crouch?.32:0),q.b+m.offset[2]);
   if(m.updateLOD)m.updateLOD(view.camera.position.distanceTo(m.obj.position));
   if(!m.locomotion)m.obj.rotation.set(s.crouch?.14:0,q.angle,0,'YXZ');
   pose.fishing=!!cast;
   pose.swing=cast?Math.max(0,1-(view.snapshot.serverNow+performance.now()-view.receivedAt-cast.castTime)/450):0;
   pose.directed=!!(hit||shot||evade||cast||work||blade);
   if(m.locomotion)m.locomotion.step(q,pose,dt,now,q.local?view.sprinting:s.sprinting,q.local?view.yaw+Math.PI:q.angle);
   else animateHero(m.bones,pose,now);
   if(m.locomotion?.hands){
    m.locomotion.hands.L((cast||q.bow?.visible||work?.chopping) ? .96 : .06);
    m.locomotion.hands.R((cast||blade||work?.chopping) ? .96 : .06);
   }
   if(blade)bladePose(m.obj,hit,pose.heavy);
   else if(!m.locomotion&&work?.chopping&&m.axe)shaftPose(m.obj,m.axe,'R',.5-.5*Math.cos(now*Math.PI/400));
   else if(!work&&!cast){
    if(q.bow?.userData.draw)drawPose(m,q.bow,shot,clock,pose);
    else if(q.bow&&/hammer|spear|staff|musket|greataxe/.test(s.weapon)){
     shaftPose(m.obj,q.bow,'L',hit);m.locomotion?.hands?.R(.96);
    }
   }
   if(work&&m.locomotion&&!q.tools)q.tools=workMotion(m,this.scene);
   q.tools?.update(work,dt,view.receivedAt==null?0:Math.max(0,performance.now()-view.receivedAt),q.knife,q.bow);
  }else{
   this.show(q,work?'work':react?'react':hit?'hit':q.walk?'walk':'idle',
    work?0:react?react*4:hit?hit*6:q.walk?now/125%8:0,q.angle,true);
  }
  if(cast){
   q.rig??=new FishingRig(this.scene);
   q.rig.update(q,cast,view.snapshot.serverNow+performance.now()-view.receivedAt);
  }
  if(!e?.projectile)view.effects.draw(e,clock);
 }
 dispose(){
  for(const q of this.records.values()){releaseAvatar(q);q.tools?.dispose();q.rig?.dispose()}
  this.grove?.dispose();
  if(this.guard){this.scene.remove(this.guard);this.guard.userData.release()}
  if(this.smith){this.scene.remove(this.smith);this.smith.userData.release()}
  for(const q of this.records.values())if(q.insect)q.pool.release(q.insect,false);
  this.insects?.dispose();this.halys?.dispose();
  clearTimeout(this.timer);this.worker?.terminate();
  for(const job of this.jobs.values())if(job.frames)for(const g of job.frames)g.dispose();
  this.flash.dispose();this.empty.dispose();this.pending.clear();this.records.clear();this.cache.clear();this.jobs.clear();
 }
}
