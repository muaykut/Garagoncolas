import {encounter} from './tarcit-view.js';
import {isInsect} from './ballistics.js';
import {parpaliScale} from './ballistics.js';
import {LootEffects} from './loot-effects.js';
import {wolfLevels} from './wolf-levels.js';
import {performanceConfig as perf} from './frame-budget.js';
import {PowerShotLayer} from '../vfx/ArcherPowerShotVFX.js';
import {stabilizeCharacter} from './stable-light.js';import {createIsland} from './island.js';
import {wolfMotion} from './wolf-motion.js';
import {optics} from './optics.js';

import {shoulder,sight} from './aiming.js';
import {Actors} from './actors.js';
import {Effects} from './effects.js';
import {dockSpawn as preview} from './path.js';
import * as THREE from 'three';
import {loadAsset} from './asset-loader.js';
import {landHeight,clamp,smoothstep} from './world-geometry.js';

export {predictPosition} from './world-geometry.js';

function disposeTree(root,pool){
 const resources=new Set();
 root.traverse(o=>{
  if(o.geometry)resources.add(o.geometry);
  if(o.isInstancedMesh)resources.add(o);
  if(o.skeleton)resources.add(o.skeleton);
  if(o.material)for(const mat of Array.isArray(o.material)?o.material:[o.material]){
   if(pool?.owns(mat))continue;
   resources.add(mat);
   for(const value of Object.values(mat))if(value?.isTexture)resources.add(value);
  }
 });
 for(const resource of resources)resource.dispose();
}

export class RealmScene{
 constructor(canvas){
  this.canvas=canvas;this.ready=false;this.yaw=-1.96;this.pitch=.255;this.distance=.89;
  this.frustum=new THREE.Frustum();
  this.clipMatrix=new THREE.Matrix4();
  this.mobBounds=new THREE.Sphere(new THREE.Vector3(),2.3);
  this.chunks=new Map();this.time=0;this.projected=new THREE.Vector3();this.screen=new Float32Array(2);
  this.debug=perf.debug||new URLSearchParams(location.search).get('perf')==='1';
  this.stats=this.debug?{calls:0,triangles:0,geometries:0,textures:0,programs:0,frameMs:0,cpuMs:0,delta:0,frames:0,shadows:0}:null;
  this.pickRay=new THREE.Raycaster();this.pickUv=new THREE.Vector2();
  this.scene=new THREE.Scene();this.scene.background=new THREE.Color(0xa1b9c2);
  this.scene.fog=new THREE.FogExp2(0xb1babe,.028);
  this.view=new THREE.PerspectiveCamera(2*Math.atan(1/1.95)*180/Math.PI,1,.12,520);
  try{this.renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});}
  catch(e){console.warn('3D görüntü açılamadı',e);return}
  if(this.debug)this.renderer.info.autoReset=false;
  this.gl=this.renderer.getContext();
  this.optics=optics(this.renderer,this.view);
  this.quality=1;
  this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
  this.renderer.outputColorSpace=THREE.SRGBColorSpace;
  this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=.94;
  this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  this.anchor=new THREE.Vector3();
  this.focusPoint=new THREE.Vector3();
  this.sightActors=[];
  this.kangalHit={src:null,x:0,y:0,angle:0};
  this.sovereignHit={src:null,x:600,y:360,angle:0};
  this.updateIsland=createIsland(this.scene,this.renderer);
  this.encounter=encounter(this.scene);
  this.renderer.shadowMap.autoUpdate=false;
  this.renderer.shadowMap.needsUpdate=true;
  this.lastShadow=0;
  this.surface=new THREE.MeshStandardMaterial({vertexColors:true});
  this.effects=new Effects(this.scene);
  this.loot=new LootEffects(this.scene);
  this.powerShots=new PowerShotLayer();
  this.actors=new Actors(this.scene,this.surface,Math.min(8,this.renderer.capabilities.getMaxAnisotropy()));
  this.labels=document.createElement('canvas');this.labels.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
  canvas.parentElement.append(this.labels);this.ctx=this.labels.getContext('2d');

  this.models=new Map();this.ready=true;
  if(this.debug)window.saimPerf=this.stats;

  this.loadModels();
 }
 async loadModels(){
  try{
   let r=await fetch('/assets/models/manifest.json');if(!r.ok)throw Error('Model listesi açılamadı');
   let manifest=await r.json();
   await Promise.all(Object.entries(manifest).map(async([slot,entry])=>{
    try{
     let spec=typeof entry==='string'?{file:entry}:entry;
     let url=new URL(spec.file,location.origin+'/assets/models/');
     if(url.origin!==location.origin||!url.pathname.startsWith('/assets/models/'))throw Error('Model yolu geçersiz');
     let obj=await loadAsset(url.href,this.renderer),bones=[];
     if(this.disposed){disposeTree(obj);return}
     obj.traverse(o=>{
      if(o.isBone)bones.push(o);
      if(o.isMesh){
       o.frustumCulled=true;
       // Conservative local bounds cover bent legs, raised arms and recoil.
       if(o.isSkinnedMesh&&slot==='hero:local')o.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.95,0),2.15);
       // The separate staff is placed in the left hand.
       let n=o,staff=false;while(n&&n!==obj){if(n.name.startsWith('Staff'))staff=true;n=n.parent}

       stabilizeCharacter(o,this.renderer);
       if(staff){o.geometry=o.geometry.clone();o.geometry.translate(-.233,0,.012)}
      }
     });
     const updateLOD=slot==='hero:local'?wolfLevels(obj):null;
     const locomotion=slot==='hero:local'?wolfMotion(obj,bones):null;
     obj.scale.setScalar(Number(spec.scale)||1);obj.rotation.y=Number(spec.rotation)||0;
     this.scene.add(obj);obj.visible=false;this.models.set(slot,{obj,bones,locomotion,updateLOD,offset:spec.offset||[0,0,0]});
     if(this.snapshot)this.sync(this.snapshot,this.colors);
    }catch(e){console.warn('Model yüklenemedi',slot,e)}
   }));
  }catch(e){console.warn(e)}
 }
 sync(data,colors,atlas){
  this.receivedAt=performance.now();this.snapshot=data;this.colors=colors;
  for(const model of this.models.values())model.obj.visible=false;
  this.actors.sync(data,colors,this.models,atlas);
  this.sightActors.length=0;
  for(const r of this.actors.mobs)this.sightActors.push(r);
  const dog=this.kangalHit.src=data?.mobs.find(m=>m.kind==='kangal');
  if(dog){
   this.kangalHit.x=dog.x;this.kangalHit.y=dog.y;this.kangalHit.angle=dog.angle;
   this.sightActors.push(this.kangalHit);
  }
  const b=data?.mobs.find(m=>m.kind==='tarcit');
  this.sovereignHit.src=b;
  if(b){this.sovereignHit.x=b.x;this.sovereignHit.y=b.y;this.sovereignHit.angle=b.angle;this.sightActors.push(this.sovereignHit)}
  if(this.actors.removedInsect){
   this.actors.removedInsect=false;
   this.lastLabels=0;this.shadowDirty=true;
  }
  this.powerShots.sync(this);
  this.loot.sync(data?.drops);
  if(data)this.effects.reserve(1+data.players.length);

 }
 dispose(){
  if(this.disposed||!this.ready)return;
  this.disposed=true;this.ready=false;this.terrainWorker?.terminate();
  this.powerShots.dispose();
  this.loot.dispose();this.effects.dispose();this.actors.dispose();
  for(const model of this.models.values())model.locomotion?.dispose();
  this.encounter.dispose();this.updateIsland.dispose?.();disposeTree(this.scene);
  this.scene.environment=null;
  this.optics?.dispose();this.renderer.dispose();this.labels.remove();this.scene.clear();
  this.models.clear();this.chunks.clear();
  if(window.saimPerf===this.stats)delete window.saimPerf;
 }
 resize(){
  let w=Math.max(1,this.canvas.clientWidth),h=Math.max(1,this.canvas.clientHeight);
  const dpr=Math.min(window.devicePixelRatio||1,2);
  if(this._w!==w||this._h!==h||this._dpr!==dpr){
   this._w=w;this._h=h;this._dpr=dpr;
   this.resolution=Math.min(dpr,Math.sqrt(2100000/(w*h)))*this.quality;
   this.renderer.setDrawingBufferSize(w,h,this.resolution);
   this.view.aspect=w/h;this.view.updateProjectionMatrix();
   this.labels.width=this.canvas.width;this.labels.height=this.canvas.height;this.lastLabels=0;
  }
 }
 setQuality(value){
  value=clamp(value,.7,1);
  if(value!==this.quality){this.quality=value;this._w=0}
 }
 project(p){
  if(!this.camera)return null;
  let v=this.projected.fromArray(p).project(this.view);
  if(v.z>1||v.z< -1)return null;
  return [(v.x+1)*this.canvas.width/2,(1-v.y)*this.canvas.height/2];
 }
 ground(x,y){
  if(!this.camera)return null;
  const ray=this.pickRay;ray.setFromCamera(this.pickUv.set(2*x/this.canvas.width-1,1-2*y/this.canvas.height),this.view);
  let {origin:o,direction:d}=ray.ray;if(d.y>=-.001)return null;
  let low=0,high=0;
  for(;high<180;high+=.5){
   if(o.y+d.y*high<=landHeight(o.x+d.x*high,o.z+d.z*high))break;
   low=high;
  }
  if(high>=180)return null;
  for(let i=0;i<10;i++){
   const depth=(low+high)/2;
   if(o.y+d.y*depth>landHeight(o.x+d.x*depth,o.z+d.z*depth))low=depth;
   else high=depth;
  }
  const t=high;
  return {x:(o.x+d.x*t+30)*20,y:(o.z+d.z*t+18)*20};
 }
 aim(x,y){
  return sight(this.view,2*x/this.canvas.width-1,1-2*y/this.canvas.height,this.sightActors,this.tactical?null:this.snapshot?.me);
 }
 pick(mobs,x,y){
  let best=null,dist=Infinity;
  for(const m of mobs){
   if(m.hp<=0)continue;
   const a=m.x/20-30,b=m.y/20-18,h=landHeight(a,b)+(m.kind==='tarcit'?(m.lift||0):0);
   const head=this.screenPoint(a,h+(m.kind==='kangal'?2.4+m.lift:m.kind==='tarcit'?3.25:m.kind==='lamb'?1.1:2.35*parpaliScale(m)),b);if(!head)continue;
   const hx=head[0],hy=head[1],feet=this.screenPoint(a,h,b);if(!feet)continue;
   const r=Math.max(12,Math.abs(feet[1]-hy)*.35),cy=clamp(y,Math.min(hy,feet[1]),Math.max(hy,feet[1]));
   const d=Math.hypot(hx-x,cy-y);if(d<r&&d<dist){best=m;dist=d}
  }return best;
 }
 pickService(){return null}
 render(data,target,delta,ms,predicted,motion){
  if(!this.ready)return;
  const start=performance.now(),clock=Date.now(),alpha=1-Math.exp(-delta*18);
  this.resize();this.time+=delta*1000;
  const now=this.time,players=this.actors.players;
  for(let i=0;i<players.length;i++){
   const q=players[i],src=i===0?predicted:q.src;
   this.actors.smooth(q,src.x,src.y,alpha,clock,i===0?motion:null);
  }
  const p=players[0]||preview,x=p.x/20-30,z=p.y/20-18,ground=landHeight(x,z);
  let s=Math.sin(this.yaw),c=Math.cos(this.yaw),d=this.distance;
  if(data&&!this.tactical){
   shoulder(this.view,x,z,this.yaw,this.pitch,d,data.me.crouch);
  }else{
  this.view.position.set(x+s*16*d,ground+21*d*Math.tan(this.pitch),z+c*16*d);
  this.view.lookAt(x-s*5*d,ground,z-c*5*d);this.view.updateMatrixWorld();
  }
  this.camera=this.view;
  this.anchor.set(x,ground,z);
  this.filming=this.encounter.update(data?.tarcit,clock,this.view,this.anchor,now*.001,data?.me,delta);
  this.loot.update(now,this.view);
  if(this.filming)this.focusPoint.copy(this.view.position).addScaledVector(this.view.getWorldDirection(this.projected),8);
  this.updateIsland(now*.001,this.filming?this.focusPoint:this.anchor,this.view);
  const moving=this.filming||data?.tarcit?.fight||p.travel>.0001||p.src?.life?.job||p.src?.effect?.until>clock||this.actors.players.length>1;
  if(this.shadowDirty||now-this.lastShadow>=(moving||this.actors.parpaliMoving?perf.movingShadowMs:perf.idleShadowMs)||!this.lastShadow){
   if(this.debug)this.stats.shadows++;

   this.renderer.shadowMap.needsUpdate=true;this.lastShadow=now;this.shadowDirty=false;
  }
  this.prepareVisibility();
  this.actors.update(this,p,target,now,clock,alpha);
  if(this.debug)this.renderer.info.reset();
  try{
   this.powerShots.update(this);
   if(this.optics)this.optics.render(this.scene,this.quality);
   else this.renderer.render(this.scene,this.view);
  }finally{this.powerShots.restore()}
  if(this.hoverId!==target||!this.lastLabels||start-this.lastLabels>=32){
   this.lastLabels=start;this.hoverId=target;this.drawLabels(data,p);
  }
  if(!this.debug)return;
  const info=this.renderer.info,stats=this.stats;
  stats.frames++;stats.programs=info.programs.length;stats.triangles=info.render.triangles;
  stats.calls=info.render.calls;stats.geometries=info.memory.geometries;stats.textures=info.memory.textures;
  stats.frameMs=ms;stats.cpuMs=performance.now()-start;stats.delta=delta;
 }
 prepareVisibility(){
  this.frustum.setFromProjectionMatrix(this.clipMatrix.multiplyMatrices(this.view.projectionMatrix,this.view.matrixWorldInverse));

 }
 screenPoint(x,y,z){
  const v=this.projected.set(x,y,z).project(this.view);
  if(v.z>1||v.z< -1)return null;
  this.screen[0]=(v.x+1)*this.canvas.width/2;this.screen[1]=(1-v.y)*this.canvas.height/2;
  return this.screen;
 }
 label(x,y,z,text,width,color){
   const c=this.ctx;
   let v=this.screenPoint(x,y,z);if(!v||v[0]<0||v[0]>this.canvas.width||v[1]<0||v[1]>this.canvas.height)return;
   c.font='600 15px Vadi, sans-serif';c.textAlign='center';let w=Math.max(width,c.measureText(text).width+18);
   c.fillStyle='#081c27e8';c.fillRect(v[0]-w/2,v[1]-21,w,23);c.fillStyle='#f3e5c6';c.fillText(text,v[0],v[1]-4);
   c.fillStyle='#623f24';c.fillRect(v[0]-w/2-1,v[1]-31,w+2,8);c.fillStyle=color;c.fillRect(v[0]-w/2,v[1]-30,w,6);
 }
 drawLabels(data,p){
  let c=this.ctx;c.clearRect(0,0,this.labels.width,this.labels.height);
  if(!data)return;
  const dog=this.kangalHit.src;
  if(dog){
   const x=dog.x/20-30,z=dog.y/20-18,h=landHeight(x,z)+dog.lift;
   const mark=this.screenPoint(x,h+2.55,z);
   if(mark){
    const u=Math.round(mark[0]),v=Math.round(mark[1]);
    c.save();c.fillStyle='#251914';c.fillRect(u-46,v,92,6);
    c.fillStyle='#f1c375';c.fillRect(u-45,v+1,90*dog.hp/dog.max,4);
    c.restore();
   }
   this.damageLabel(dog.damageEvent,x,h+2.8,z,false);
  }
  if(this.sovereignHit.src){const x=this.sovereignHit.x/20-30,z=this.sovereignHit.y/20-18;this.damageLabel(this.sovereignHit.src.damageEvent,x,landHeight(x,z)+3.6,z,false)}
  for(const r of this.actors.players){
   if(r.local){this.damageLabel(r.src.damageEvent,r.a,r.h+2.6,r.b,true);continue}
   this.label(r.a,r.h+2.12,r.b,r.src.name,74,r.local?'#75ad6c':'#66a89a');
   this.damageLabel(r.src.damageEvent,r.a,r.h+2.6,r.b,true);
  }
  for(const r of this.actors.mobs){
   const q=r.src;
   if(isInsect(q)){
    const dx=r.x-p.x,dz=r.y-p.y,selected=q.id===this.hoverId;
    if(!(q.hp>0)||q.active===false||q.state==='Hidden'||dx*dx+dz*dz>(selected?750*750:400*400))continue;
    const mark=this.screenPoint(r.a,r.h+2.65*parpaliScale(q),r.b);
    if(!mark)continue;
    const x=Math.round(mark[0]),y=Math.round(mark[1]);
    if(x<0||x>this.canvas.width||y<0||y>this.canvas.height)continue;
    c.save();c.font='600 13px Vadi, sans-serif';c.textAlign='center';c.lineWidth=3;c.strokeStyle='#23150f';
    const name=(q.elite?'◆ ':'')+(q.name||'Parpali')+' · Sv. '+q.level;
    c.strokeText(name,x,y-6);c.fillStyle=selected?'#ffebae':'#eabb73';c.fillText(name,x,y-6);
    c.fillStyle='#302018';c.fillRect(x-39,y-1,78,6);
    c.fillStyle=selected?'#ef805b':'#cf5941';c.fillRect(x-38,y,76*clamp(q.hp/q.max,0,1),4);
    c.restore();
    this.damageLabel(q.damageEvent,r.a,r.h+3.02*parpaliScale(q),r.b,false);
    continue;
   }
   if(q.kind!=='lamb'&&q.id!==this.hoverId&&!(Date.now()-q.damageEvent?.start<2600))continue;
   if(Math.hypot(r.x-p.x,r.y-p.y)>=750)continue;
   let a=r.a,h=r.h,b=r.b;
   if(q.kind==='lamb'){
    this.damageLabel(q.damageEvent,a,h+1.6,b,false);
    if(q.fade||Math.hypot(q.x-p.x,q.y-p.y)>315)continue;
    const tag=this.screenPoint(a,h+(q.hp?1.39:.85),b);if(!tag)continue;
    c.save();c.font='600 13px Vadi, sans-serif';c.textAlign='center';c.lineWidth=3;c.strokeStyle='#272419';
    const name=q.hp?'Kuzu  '+q.hp+'/'+q.max:'Kuzu cesedi';
    c.strokeText(name,tag[0],tag[1]);c.fillStyle=q.hp?'#fff6cc':'#deb283';c.fillText(name,tag[0],tag[1]);c.restore();continue;
   }
   if(q.id!==this.hoverId&&!(Date.now()-q.damageEvent?.start<2600))continue;let v=this.screenPoint(a,h+2.55,b);if(!v)continue;
   c.fillStyle='#26322c';c.fillRect(v[0]-20,v[1],40,5);c.fillStyle='#cf806e';c.fillRect(v[0]-20,v[1],40*clamp(q.hp/q.max,0,1),5);
   this.damageLabel(q.damageEvent,a,h+2.9,b,false)}
 }
 damageLabel(event,x,y,z,received){
  if(!event)return;let t=(Date.now()-event.start)/1000;if(t<0||t>1)return;
  let v=this.screenPoint(x,y+t*1.15,z);if(!v)return;let c=this.ctx;
  c.save();c.globalAlpha=1-smoothstep(.55,1,t);c.textAlign='center';c.font='bold '+(received?23:19)+'px Vadi, sans-serif';
  c.lineWidth=3;c.strokeStyle='#29221d';const text=(event.zone==='head'?'KAFA  ':event.zone==='heart'?'KALP  ':'')+'−'+event.amount;
  c.strokeText(text,v[0],v[1]);
  c.fillStyle=received?'#ff8774':event.zone==='head'?'#ffbb56':event.zone==='heart'?'#ff817c':'#ffe2a0';c.fillText(text,v[0],v[1]);c.restore();
 }
}
