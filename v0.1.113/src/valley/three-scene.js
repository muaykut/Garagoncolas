import {wolfMotion} from './wolf-motion.js';
import {optics} from './optics.js';
import {bounds,trader,trees} from './life-config.js';
import {shoulder,sight} from './aiming.js';
import {Actors} from './actors.js';
import {Effects} from './effects.js';
import map from '../../shared/settlement.json';
import {guard} from './hasan.js';
const labelNodes=[...map.npcs,guard];
const preview={x:150,y:150};
import {landscape,dress,actorSurface} from './art-direction.js';
import * as THREE from 'three';
import {loadAsset} from './asset-loader.js';
import {landHeight,pos,terrain,clamp,smoothstep,woodlandAttempts} from './world-geometry.js';
import {meshArrays} from '../realm/mesh-arrays.js';
export {predictPosition} from './world-geometry.js';

function disposeTree(root){
 const resources=new Set();
 root.traverse(o=>{
  if(o.geometry)resources.add(o.geometry);
  if(o.isInstancedMesh)resources.add(o);
  if(o.skeleton)resources.add(o.skeleton);
  if(o.material)for(const mat of Array.isArray(o.material)?o.material:[o.material]){
   resources.add(mat);
   for(const value of Object.values(mat))if(value?.isTexture)resources.add(value);
  }
 });
 for(const resource of resources)resource.dispose();
}
function geometryFromArrays(arrays){
 let g=new THREE.BufferGeometry();
 for(let [name,array] of Object.entries(arrays))g.setAttribute(name,new THREE.BufferAttribute(array,3));
 return g;
}
export class RealmScene{
 constructor(canvas){
  this.canvas=canvas;this.ready=false;this.yaw=-1.96;this.pitch=.255;this.distance=.89;
  this.frustum=new THREE.Frustum();
  this.clipMatrix=new THREE.Matrix4();
  this.mobBounds=new THREE.Sphere(new THREE.Vector3(),2.3);
  this.chunks=new Map();this.time=0;this.projected=new THREE.Vector3();this.screen=new Float32Array(2);
  this.stats={calls:0,geometries:0,textures:0,frameMs:0,cpuMs:0,delta:0};
  this.scene=new THREE.Scene();this.scene.background=new THREE.Color(0xa1b9c2);
  this.scene.fog=new THREE.FogExp2(0x8bafbc,.021);
  this.view=new THREE.PerspectiveCamera(2*Math.atan(1/1.95)*180/Math.PI,1,.2,230);
  try{this.renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});}
  catch(e){console.warn('3D görüntü açılamadı',e);return}
  this.gl=this.renderer.getContext();
  this.optics=optics(this.renderer,this.view);
  this.quality=1;
  this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
  this.renderer.outputColorSpace=THREE.SRGBColorSpace;
  this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.05;
  this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  this.scene.add(new THREE.HemisphereLight(0xc2dcff,0x795e50,1.46));
  this.sun=new THREE.DirectionalLight(0xffc078,4.65);this.sun.castShadow=true;
  const rim=new THREE.DirectionalLight(0x9bd9ff,1.08);
  rim.position.set(4,2,-7);
  this.scene.add(rim);
  this.sun.shadow.mapSize.set(2048,2048);
  this.renderer.shadowMap.autoUpdate=false;this.renderer.shadowMap.needsUpdate=true;this.lastShadow=0;
  // Gölge alanı oyuncuyu izler. Meydanın yarıçapı 15,5 birimdir.
  Object.assign(this.sun.shadow.camera,{left:-19,right:19,top:19,bottom:-19,near:5,far:78});
  this.sun.shadow.camera.updateProjectionMatrix();this.sun.shadow.bias=-.00035;this.sun.shadow.normalBias=.018;
  this.scene.add(this.sun,this.sun.target);
  this.environment=landscape(this.scene);
  this.scene.userData.landscape=this.environment;
  this.surface=actorSurface(this.environment.atlas);
  this.effects=new Effects(this.scene);
  this.actors=new Actors(this.scene,this.surface);this.actors.initNPCs(map);
  this.environment.loaded.then(loaded=>{
   if(this.disposed)return;
   this.environmentTarget=this.environment.reflections(this.renderer);
   this.scene.environment=this.environmentTarget.texture;
   this.scene.environmentIntensity=.46;
   if(!loaded)return;
   // Atlas renk yerine ton, yüzey eğimi ve maske verileri taşıyor.
   const atlas=this.environment.atlas.value;
   atlas.colorSpace=THREE.NoColorSpace;
   atlas.anisotropy=Math.max(1,Math.min(8,this.renderer.capabilities.getMaxAnisotropy()));
   atlas.needsUpdate=true;
  });
  this.labels=document.createElement('canvas');this.labels.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
  canvas.parentElement.append(this.labels);this.ctx=this.labels.getContext('2d');
  this.npcTags=[['traderTag',trader.x,trader.y],['keeperTag',325,430],['merchantTag',390,330]].map(([id,x,y])=>({el:document.getElementById(id),x,y}));
  this.models=new Map();this.ready=true;
  window.saimPerf=this.stats;

  this.desiredChunks=new Map();this.terrainQueue=[];this.terrainBusy=false;
  try{
   this.terrainWorker=new Worker(new URL('./terrain-worker.js',import.meta.url),{type:'module'});
   this.terrainWorker.onmessage=({data})=>this.finishTerrain(data);
   this.terrainWorker.onerror=()=>{this.terrainWorker?.terminate();this.terrainWorker=null;
    if(this.terrainJob)this.terrainQueue.unshift(this.terrainJob);
    this.terrainBusy=false;this.terrainJob=null;setTimeout(()=>this.pumpTerrain(),16)};
  }catch{this.terrainWorker=null}
  this.updateTerrain(0,0);
  this.loadPines();
  this.loadModels();
  this.loadGuard();
 }
 async loadGuard(){
  try{
   const model=await loadAsset('/assets/models/warden.glb',this.renderer);
   if(this.disposed){disposeTree(model);return}
   const root=this.actors.guard;
   const target=new THREE.Box3().setFromObject(root);
   const bounds=new THREE.Box3().setFromObject(model,true);
   const height=bounds.max.y-bounds.min.y;
   if(!Number.isFinite(height)||height<=0){disposeTree(model);return}
   const scale=(target.max.y-target.min.y)/height;
   // Kapı nöbetçisinin konumunu, yönünü ve mesafe kontrolünü koru.
   root.userData.release();
   root.clear();
   root.scale.setScalar(scale);
   model.position.y-=bounds.min.y;
   model.traverse(o=>{if(o.isMesh)dress(o,this.environment.atlas)});
   root.add(model);
   this.actors.guardBones=[];model.traverse(o=>{if(o.isBone)this.actors.guardBones.push(o)});
   root.userData.release=()=>disposeTree(model);
   this.shadowDirty=true;
  }catch(error){console.warn('Nöbetçi modeli yüklenemedi',error)}
 }
 async loadPines(){
  try{
   const model=await loadAsset('/assets/models/tree_pilot.glb',this.renderer);
   if(this.disposed){disposeTree(model);return}
   const pine=model.getObjectByName('TreePilot');
   if(!pine?.isMesh){disposeTree(model);return}
   const bounds=new THREE.Box3().setFromObject(model);
   this.pineHeight=bounds.max.y-bounds.min.y;
   if(!(this.pineHeight>0)){disposeTree(model);return}
   // Tek mesh'in yerel dönüşümünü geometriye bir kez uygula.
   pine.geometry.applyMatrix4(pine.matrixWorld);
   pine.geometry.translate(0,-bounds.min.y,0);
   const uv=pine.geometry.attributes.uv,tiles=[];
   for(let i=0;i<uv.count;i++){
    const u=uv.getX(i),v=uv.getY(i);
    tiles.push(u<0?pine.geometry.attributes.position.getX(i):u,u<0?v*3:v,u<0?3:11);
   }
   pine.geometry.setAttribute('surfaceUV',new THREE.Float32BufferAttribute(tiles,3));
   pine.material.dispose();
   this.pines=new THREE.InstancedMesh(pine.geometry,this.environment.terrain,this.desiredChunks.size*woodlandAttempts);
   this.pines.customDepthMaterial=this.environment.depth;
   this.pines.count=0;
   this.pines.castShadow=this.pines.receiveShadow=true;
   this.scene.add(this.pines);
   // Yükleme sırasında oluşan parçalar yenilenene kadar eski ağaçları göster.
   const [cx,cz]=this.chunkCenter.split(',').map(Number);
   this.chunkCenter=null;
   this.updateTerrain(cx,cz);
  }catch(error){console.warn('Çam modeli yüklenemedi, eski ağaçlar kullanılacak.',error)}
 }
 refreshPines(){
  const batch=this.pines;
  if(!batch)return;
  const tree=new THREE.Object3D();
  batch.count=0;
  for(const {obj,pines} of this.chunks.values()){
   if(!obj.visible||!pines)continue;
   for(const {x,y,z,height,yaw} of pines){
    tree.position.set(x,y,z);
    tree.rotation.y=yaw;
    tree.scale.setScalar(height/this.pineHeight);
    tree.updateMatrix();
    batch.setMatrixAt(batch.count++,tree.matrix);
   }
  }
  batch.instanceMatrix.needsUpdate=true;
  batch.computeBoundingSphere();
  this.shadowDirty=true;
 }
 needsTerrain(item,detail){
  return !item||(detail&&!item.detail)||(this.pines&&!item.pines);
 }
 updateTerrain(cx,cz){
  if(this.chunkCenter===cx+','+cz)return;
  this.chunkCenter=cx+','+cz;this.desiredChunks.clear();this.terrainQueue=[];
  for(let ix=cx-2;ix<=cx+2;ix++)for(let iz=cz-2;iz<=cz+2;iz++){
   let distance=(ix-cx)**2+(iz-cz)**2,detail=distance<=2,key=ix+','+iz;
   let job={ix,iz,detail,key,distance};this.desiredChunks.set(key,job);
   let item=this.chunks.get(key);
   if(this.needsTerrain(item,detail))this.terrainQueue.push(job);
  }
  this.terrainQueue.sort((a,b)=>a.distance-b.distance);
  for(let [key,item] of this.chunks){
   item.obj.visible=this.desiredChunks.has(key);
   if(!item.obj.visible&&this.chunks.size>45){
    this.scene.remove(item.obj);item.obj.geometry.dispose();this.chunks.delete(key);
   }
  }
  this.refreshPines();
  this.pumpTerrain();
 }
 pumpTerrain(){
  if(this.disposed||this.terrainBusy)return;
  let job;
  while((job=this.terrainQueue.shift())){
   let wanted=this.desiredChunks.get(job.key),item=this.chunks.get(job.key);
   if(wanted&&this.needsTerrain(item,wanted.detail)){job=wanted;break}
  }
  if(!job)return;
  job={...job,pines:this.pines?[]:null};
  this.terrainBusy=true;this.terrainJob=job;
  if(this.terrainWorker)this.terrainWorker.postMessage(job);
  else setTimeout(()=>{
   if(this.disposed)return;
   try{this.finishTerrain({...job,arrays:meshArrays(terrain(job.ix*480+20,job.iz*480+20,job.detail,null,job.pines),true)})}
   catch(error){this.finishTerrain({...job,error:String(error)})}
  },0);
 }
 finishTerrain({ix,iz,detail,arrays,pines,error}){
  let key=ix+','+iz,wanted=this.desiredChunks.get(key);
  if(!error&&arrays&&wanted){
   this.addTerrain(ix,iz,detail,arrays,pines);
  }else if(error)console.warn('Arazi parçası oluşturulamadı',error);
  this.terrainBusy=false;this.terrainJob=null;
  setTimeout(()=>this.pumpTerrain(),16);
 }
 addTerrain(ix,iz,detail,arrays,pines){
  let key=ix+','+iz,old=this.chunks.get(key);
  if(old){this.scene.remove(old.obj);old.obj.geometry.dispose()}
  let geo=geometryFromArrays(arrays);
  geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(-30+ix*24+12,3,-18+iz*24+12),23);
  let obj=new THREE.Mesh(geo,this.environment.terrain);obj.receiveShadow=true;obj.castShadow=detail;
  obj.customDepthMaterial=this.environment.depth;this.scene.add(obj);
  if(detail)this.shadowDirty=true;
  this.chunks.set(key,{obj,detail,pines});
  this.refreshPines();
 }
 primePreviewTerrain(x,y){
  // The visual preview needs a complete first frame for screen captures.
  this.updateTerrain(Math.floor(x/480),Math.floor(y/480));
  for(let {ix,iz,detail,key} of this.desiredChunks.values()){
   if(!this.needsTerrain(this.chunks.get(key),detail))continue;
   const pines=this.pines?[]:null;
   this.addTerrain(ix,iz,detail,meshArrays(terrain(ix*480+20,iz*480+20,detail,null,pines),true),pines);
  }
  this.terrainQueue=[];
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
       o.frustumCulled=false;
       // The separate staff is placed in the left hand.
       let n=o,staff=false;while(n&&n!==obj){if(n.name.startsWith('Staff'))staff=true;n=n.parent}
       if(spec.file==='warden.glb')dress(o,this.environment.atlas);
       if(staff){o.geometry=o.geometry.clone();o.geometry.translate(-.233,0,.012)}
      }
     });
     const locomotion=slot==='hero:local'?wolfMotion(obj,bones):null;
     obj.scale.setScalar(Number(spec.scale)||1);obj.rotation.y=Number(spec.rotation)||0;
     this.scene.add(obj);obj.visible=false;this.models.set(slot,{obj,bones,locomotion,offset:spec.offset||[0,0,0]});
     if(this.snapshot)this.sync(this.snapshot,this.colors);
    }catch(e){console.warn('Model yüklenemedi',slot,e)}
   }));
  }catch(e){console.warn(e)}
 }
 sync(data,colors){
  this.receivedAt=performance.now();this.snapshot=data;this.colors=colors;
  for(const model of this.models.values())model.obj.visible=false;
  this.actors.sync(data,colors,this.models);
  if(data)this.effects.reserve(1+data.players.length);
  const p=data?.me||preview;
  this.updateTerrain(Math.floor(p.x/480),Math.floor(p.y/480));
 }
 dispose(){
  if(this.disposed||!this.ready)return;
  this.disposed=true;this.ready=false;this.terrainWorker?.terminate();
  this.effects.dispose();this.actors.dispose();this.sun.shadow.dispose();
  for(const model of this.models.values())model.locomotion?.dispose();
  disposeTree(this.scene);
  this.environment.depth.dispose();this.environment.terrain.dispose();
  this.environment.loaded.then(()=>this.environment.atlas.value.dispose());
  this.scene.environment=null;
  this.environmentTarget?.dispose();
  this.optics?.dispose();this.renderer.dispose();this.labels.remove();this.scene.clear();
  this.models.clear();this.chunks.clear();this.desiredChunks.clear();this.terrainQueue.length=0;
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
  let ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2(2*x/this.canvas.width-1,1-2*y/this.canvas.height),this.view);
  let {origin:o,direction:d}=ray.ray;if(d.y>=-.001)return null;
  let t=-o.y/d.y;
  for(let i=0;i<5;i++)t=(landHeight(o.x+d.x*t,o.z+d.z*t)-o.y)/d.y;
  if(t<0)return null;
  return {x:clamp((o.x+d.x*t+30)*20,20,bounds.maxX),y:clamp((o.z+d.z*t+18)*20,20,bounds.maxY)};
 }
 aim(x,y){
  return sight(this.view,2*x/this.canvas.width-1,1-2*y/this.canvas.height,this.actors.mobs,this.tactical?null:this.snapshot?.me);
 }
 pick(mobs,x,y){
  let best=null,dist=Infinity;
  for(let m of mobs){if(m.hp<=0)continue;let [a,h,b]=pos(m.x,m.y),head=this.project([a,h+(m.kind==='lamb'?1.1:2.35),b]),feet=this.project([a,h,b]);if(!head||!feet)continue;
   let r=Math.max(12,Math.abs(feet[1]-head[1])*.35),cy=clamp(y,Math.min(head[1],feet[1]),Math.max(head[1],feet[1]));
   let d=Math.hypot(head[0]-x,cy-y);if(d<r&&d<dist){best=m;dist=d}
  }return best;
 }
 pickService(x,y){
  let best=null,dist=Infinity;
  for(let [type,gx,gy] of [['supply',trader.x,trader.y],['shop',390,330],['storage',325,430]]){
   let [a,h,b]=pos(gx,gy),head=this.project([a,h+2.1,b]),feet=this.project([a,h,b]);if(!head||!feet)continue;
   let w=Math.max(24*this.renderer.getPixelRatio(),this.canvas.height*.025);
   let body=Math.abs(x-head[0])<w&&y>=head[1]-25&&y<=feet[1]+8;
   let label=Math.abs(x-head[0])<65&&y>=head[1]-25&&y<=head[1]+2;
   let d=Math.hypot(x-head[0],y-(head[1]+feet[1])/2);if((body||label)&&d<dist){best=type;dist=d}
  }return best;
 }
 pickMerchant(x,y){return this.pickService(x,y)==='shop'}
 pickKeeper(x,y){return this.pickService(x,y)==='storage'}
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
  this.environment.update(this.view,now*.001,x,z);
  // Bakış güneşe dönerken yalnızca mercek parlamasını yumuşat.
  const e=this.view.matrixWorld.elements;
  const glare=Math.max(0,(31*e[8]-18*e[9]+17*e[10])/Math.hypot(31,18,17))**8;
  this.glare=(this.glare||0)+(glare-(this.glare||0))*(1-Math.exp(-delta*5));
  const level=Math.round(this.glare*70);
  if(level!==this.glareLevel){
   this.glareLevel=level;
   this.canvas.parentElement.style.setProperty('--glare',String(level/1000));
  }
  if(this.shadowDirty||now-this.lastShadow>(this.quality<.9?150:50)||!this.lastShadow){
   this.sun.position.set(x-31,ground+18,z-17);this.sun.target.position.set(x,ground,z);
   this.renderer.shadowMap.needsUpdate=true;this.lastShadow=now;this.shadowDirty=false;
  }
  this.frustum.setFromProjectionMatrix(this.clipMatrix.multiplyMatrices(this.view.projectionMatrix,this.view.matrixWorldInverse));
  this.actors.update(this,p,target,now,clock,alpha);
  if(this.optics)this.optics.render(this.scene,this.quality);
  else this.renderer.render(this.scene,this.view);
  if(this.hoverId!==target||!this.lastLabels||start-this.lastLabels>=32){
   this.lastLabels=start;this.hoverId=target;this.drawLabels(data,p);
  }
  const info=this.renderer.info,stats=this.stats;
  stats.calls=info.render.calls;stats.geometries=info.memory.geometries;stats.textures=info.memory.textures;
  stats.frameMs=ms;stats.cpuMs=performance.now()-start;stats.delta=delta;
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
  for(let tag of this.npcTags){
   if(!tag.el)continue;let x=tag.x/20-30,z=tag.y/20-18,v=this.screenPoint(x,landHeight(x,z)+2.25,z);
   let show=Math.hypot(p.x-tag.x,p.y-tag.y)<700&&v&&v[0]>0&&v[0]<this.canvas.width&&v[1]>0&&v[1]<this.canvas.height;
   tag.el.classList.toggle('hidden',!show);
   if(show){tag.el.style.left=100*v[0]/this.canvas.width+'%';tag.el.style.top=100*v[1]/this.canvas.height+'%'}
  }
  if(!data)return;
  for(const t of trees){
   if(Math.hypot(t.x-p.x,t.y-p.y)>80||data.me.life?.cut?.includes(t.id))continue;
   const [x,h,z]=pos(t.x,t.y);
   const mark=this.screenPoint(x,h+1.55,z);
   if(!mark)continue;
   c.save();c.font='600 14px Vadi, sans-serif';c.textAlign='center';c.lineWidth=4;c.strokeStyle='#221d15';
   const title=data.me.life?.tree===t.id?'Huş':'Huş · Kesilebilir';
   c.strokeText(title,mark[0],mark[1]);c.fillStyle='#ffe4ac';c.fillText(title,mark[0],mark[1]);c.restore();
  }
  for(const v of labelNodes){
   if(Math.hypot(v.x-p.x,v.y-p.y)>165)continue;
   const a=v.x/20-30,b=v.y/20-18,h=landHeight(a,b);
   this.label(a,h+2.35,b,v.name,64,'#c79c5d');
  }
  for(const r of this.actors.players){
   if(r.local&&!this.tactical)continue;
   this.label(r.a,r.h+2.12,r.b,r.src.name,74,r.local?'#75ad6c':'#66a89a');
   this.damageLabel(r.src.damageEvent,r.a,r.h+2.6,r.b,true);
  }
  for(const r of this.actors.mobs){
   const q=r.src;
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
