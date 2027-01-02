import {rankColors} from '../../shared/aggressionConfig.js';
import {lens} from './kadim-camera.js';
import {Mines} from './mines.js';
import {isInsect} from './ballistics.js';
import {parpaliScale} from './ballistics.js';
import {LootEffects} from './loot-effects.js';
import {wolfLevels} from './wolf-levels.js';
import {performanceConfig as perf} from './frame-budget.js';
import {PowerShotLayer} from '../vfx/ArcherPowerShotVFX.js';
import {shadowTracker,stabilizeCharacter} from './stable-light.js';
import {pbrPool} from './pbr-pool.js';
import {scenery,groundCover,pineVisibility} from './scenery-batches.js';
import {masonry,projectCity} from './masonry.js';
import {forest,ground,treeGroups} from './forest.js';
import {clone as cloneRig} from 'three/addons/utils/SkeletonUtils.js';
import {playback} from '../../shared/travel.js';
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
import {landHeight,pos,clamp,smoothstep,woodlandAttempts} from './world-geometry.js';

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
  this.debug=perf.debug||new URLSearchParams(location.search).get('perf')==='1';
  this.stats=this.debug?{calls:0,triangles:0,geometries:0,textures:0,programs:0,frameMs:0,cpuMs:0,delta:0,frames:0,shadows:0}:null;
  this.pickRay=new THREE.Raycaster();this.pickUv=new THREE.Vector2();
  this.scene=new THREE.Scene();this.scene.background=new THREE.Color(0xa1b9c2);
  this.scene.fog=new THREE.FogExp2(0xb1babe,.028);
  this.view=new THREE.PerspectiveCamera(2*Math.atan(1/1.95)*180/Math.PI,1,.2,230);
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
  this.scene.add(new THREE.HemisphereLight(0xdce4ec,0x79746a,1.71));
  this.sun=new THREE.DirectionalLight(0xfff8f0,1.82);this.sun.castShadow=true;

  this.sun.shadow.mapSize.set(2048,2048);
  this.renderer.shadowMap.autoUpdate=false;this.renderer.shadowMap.needsUpdate=true;this.lastShadow=0;
  // Keep 2048 texels on the nearby 28 m square; exclude distant casters.
  Object.assign(this.sun.shadow.camera,{left:-14,right:14,top:14,bottom:-14,near:9,far:66});
  this.sun.shadow.camera.updateProjectionMatrix();this.sun.shadow.bias=-.00016;this.sun.shadow.normalBias=.024;
  this.scene.add(this.sun,this.sun.target);
  this.trackShadow=shadowTracker(this.sun);
  this.environment=landscape(this.scene);
  this.pool=pbrPool(this.renderer);
  this.city=masonry(this.pool,this.environment);
  this.cover=groundCover(this.scene,this.environment,25*woodlandAttempts,this.pool);
  this.environment.forest=forest(this.renderer,this.environment.time,this.environment.anchor,this.pool);
  this.scene.userData.landscape=this.environment;
  this.surface=actorSurface(this.environment.atlas);
  stabilizeCharacter({material:this.surface},this.renderer);
  this.effects=new Effects(this.scene);
  this.mines=new Mines(this.scene);
  this.lens=lens(this);
  this.loot=new LootEffects(this.scene);
  this.powerShots=new PowerShotLayer();
  this.actors=new Actors(this.scene,this.surface,Math.min(8,this.renderer.capabilities.getMaxAnisotropy()));this.actors.initNPCs(map);
  this.environment.loaded.then(loaded=>{
   if(this.disposed)return;
   this.environmentTarget=this.environment.reflections(this.renderer);
   this.scene.environment=this.environmentTarget.texture;
   this.scene.environmentIntensity=.72;
   if(!loaded)return;
   // Atlas renk yerine ton, yüzey eğimi ve maske verileri taşıyor.
   const atlas=this.environment.atlas.value;
   atlas.colorSpace=THREE.NoColorSpace;
   atlas.anisotropy=Math.min(8,this.renderer.capabilities.getMaxAnisotropy());
   atlas.needsUpdate=true;
  });
  this.labels=document.createElement('canvas');this.labels.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
  canvas.parentElement.append(this.labels);this.ctx=this.labels.getContext('2d');
  this.npcTags=[['traderTag',trader.x,trader.y],['keeperTag',325,430],['merchantTag',390,330]].map(([id,x,y])=>({el:document.getElementById(id),x,y}));
  this.models=new Map();this.ready=true;
  if(this.debug)window.saimPerf=this.stats;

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
   model.traverse(o=>{if(o.isMesh){dress(o,this.environment.atlas);stabilizeCharacter(o,this.renderer)}});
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
   const {bark,fir}=this.environment.forest;
   const farGeometry=treeGroups(pine.geometry.clone(),true,false);
   treeGroups(pine.geometry,true);
   pine.material.dispose();
   this.pines=new THREE.InstancedMesh(pine.geometry,[bark,fir],this.desiredChunks.size*woodlandAttempts);
   this.pines.count=0;
   this.pines.castShadow=this.pines.receiveShadow=true;
   const far=new THREE.InstancedMesh(farGeometry,[bark,fir],this.pines.instanceMatrix.count);
   far.count=0;far.receiveShadow=far.castShadow=false;
   this.visibility=pineVisibility(this.pines,far);
   this.scene.add(this.pines,far);
   // Yükleme sırasında oluşan parçalar yenilenene kadar eski ağaçları göster.
   const [cx,cz]=this.chunkCenter.split(',').map(Number);
   this.chunkCenter=null;
   this.updateTerrain(cx,cz);
  }catch(error){console.warn('Çam modeli yüklenemedi, eski ağaçlar kullanılacak.',error)}
 }
 refreshPines(){
  this.cover.refresh(this.chunks);
  this.visibility?.rebuild(this.chunks,this.pineHeight);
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
    this.scene.remove(item.obj);item.grass?.dispose();item.floor.geometry.dispose();item.obj.geometry.dispose();this.chunks.delete(key);
   }
  }
  this.coverDirty=true;
  this.pumpTerrain();
 }
 pumpTerrain(){
  if(this.disposed||this.terrainBusy||globalThis.document?.hidden)return;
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
   try{this.finishTerrain({...job,arrays:scenery(job.ix,job.iz,job.detail,job.pines)})}
   catch(error){this.finishTerrain({...job,error:String(error)})}
  },0);
 }
 finishTerrain({ix,iz,detail,arrays,pines,error,floorData}){
  if(this.disposed)return;
  let key=ix+','+iz,wanted=this.desiredChunks.get(key);
  if(!error&&arrays&&wanted){
   this.addTerrain(ix,iz,detail,arrays,pines,floorData);
  }else if(error&&wanted&&this.terrainWorker){
   // A worker can return a per-tile error without raising Worker.onerror.
   this.terrainWorker.terminate();this.terrainWorker=null;
   this.terrainQueue.unshift(wanted);
  }else if(error)console.warn('Arazi parçası oluşturulamadı',error);
  this.terrainBusy=false;this.terrainJob=null;
  setTimeout(()=>this.pumpTerrain(),16);
 }
 addTerrain(ix,iz,detail,arrays,pines,floorData){
  let key=ix+','+iz,old=this.chunks.get(key);
  if(old){this.scene.remove(old.obj);old.grass?.dispose();old.floor.geometry.dispose();old.obj.geometry.dispose()}
  const {grass:cards,rocks,...attributes}=arrays;
  let geo=geometryFromArrays(attributes);
  geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(-30+ix*24+12,3,-18+iz*24+12),23);
  const city=ix===0&&iz===0;
  if(city)projectCity(geo);
  let obj=new THREE.Mesh(geo,city?this.city.materials:this.environment.terrain);obj.receiveShadow=true;obj.castShadow=detail;
  obj.customDepthMaterial=this.environment.depth;this.scene.add(obj);
  if(detail)this.shadowDirty=true;
  let floor;
  if(floorData){
   const g=new THREE.BufferGeometry();
   for(const key of ['position','uv','normal','color'])g.setAttribute(key,new THREE.BufferAttribute(floorData[key],key==='uv'?2:3));
   g.setIndex(new THREE.BufferAttribute(floorData.index,1));
   floor=new THREE.Mesh(g,this.environment.forest.soil);floor.receiveShadow=true;
  }else floor=ground(ix,iz,this.environment.forest.soil);
  const grass=this.cover.plant(cards,floor);
  obj.matrixAutoUpdate=floor.matrixAutoUpdate=false;
  if(grass)grass.matrixAutoUpdate=false;
  obj.add(floor);
  if(grass)obj.add(grass);
  if(!geo.attributes.position.count){obj.castShadow=false;geo.setDrawRange(0,0)}
  this.chunks.set(key,{obj,detail,pines,floor,grass,rocks});
  this.coverDirty=true;
 }
 primePreviewTerrain(x,y){
  // The visual preview needs a complete first frame for screen captures.
  this.updateTerrain(Math.floor(x/480),Math.floor(y/480));
  for(let {ix,iz,detail,key} of this.desiredChunks.values()){
   if(!this.needsTerrain(this.chunks.get(key),detail))continue;
   const pines=this.pines?[]:null;
   this.addTerrain(ix,iz,detail,scenery(ix,iz,detail,pines),pines);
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
       o.frustumCulled=true;
       // Conservative local bounds cover bent legs, raised arms and recoil.
       if(o.isSkinnedMesh&&slot==='hero:local')o.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.95,0),2.15);
       // The separate staff is placed in the left hand.
       let n=o,staff=false;while(n&&n!==obj){if(n.name.startsWith('Staff'))staff=true;n=n.parent}
       if(spec.file==='warden.glb')dress(o,this.environment.atlas);
       stabilizeCharacter(o,this.renderer);
       if(staff){o.geometry=o.geometry.clone();o.geometry.translate(-.233,0,.012)}
      }
     });
     const template=slot==='hero:local'?cloneRig(obj):null;
     const updateLOD=slot==='hero:local'?wolfLevels(obj):null;
     const locomotion=slot==='hero:local'?wolfMotion(obj,bones):null;
     obj.scale.setScalar(Number(spec.scale)||1);obj.rotation.y=Number(spec.rotation)||0;
     this.scene.add(obj);obj.visible=false;this.models.set(slot,{template,obj,bones,locomotion,updateLOD,offset:spec.offset||[0,0,0]});
     if(this.snapshot)this.sync(this.snapshot,this.colors);
    }catch(e){console.warn('Model yüklenemedi',slot,e)}
   }));
  }catch(e){console.warn(e)}
 }
 sync(data,colors,atlas){
  this.receivedAt=performance.now();this.snapshot=data;this.colors=colors;
  for(const model of this.models.values())model.obj.visible=false;
  this.actors.sync(data,colors,this.models,atlas);
  if(this.actors.removedInsect){
   this.actors.removedInsect=false;
   this.lastLabels=0;this.shadowDirty=true;
  }
  this.powerShots.sync(this);
  this.mines.sync(data);
  this.loot.sync(data?.drops);
  if(data)this.effects.reserve(1+data.players.length);
  const p=data?.me||preview;
  // Avoid rebuilding both visible sets when circling the trader on a tile seam.
  const nextX=Math.floor(p.x/480),nextZ=Math.floor(p.y/480);
  if(this.tileX==null||p.x<this.tileX*480-48||p.x>=(this.tileX+1)*480+48)this.tileX=nextX;
  if(this.tileZ==null||p.y<this.tileZ*480-48||p.y>=(this.tileZ+1)*480+48)this.tileZ=nextZ;
  this.updateTerrain(this.tileX,this.tileZ);
 }
 dispose(){
  if(this.disposed||!this.ready)return;
  this.disposed=true;this.ready=false;this.terrainWorker?.terminate();
  this.powerShots.dispose();
  this.mines.dispose();this.loot.dispose();this.effects.dispose();this.actors.dispose();this.sun.shadow.dispose();
  for(const model of this.models.values())model.locomotion?.dispose();
  disposeTree(this.scene,this.pool);
  this.pool.dispose();this.environment.forest.dispose();this.environment.depth.dispose();this.environment.terrain.dispose();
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
  const ray=this.pickRay;ray.setFromCamera(this.pickUv.set(2*x/this.canvas.width-1,1-2*y/this.canvas.height),this.view);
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
  for(const m of mobs){
   if(m.hp<=0)continue;
   const a=m.x/20-30,b=m.y/20-18,h=landHeight(a,b);
   const head=this.screenPoint(a,h+(m.kind==='lamb'?1.1:2.35*parpaliScale(m)),b);if(!head)continue;
   const hx=head[0],hy=head[1],feet=this.screenPoint(a,h,b);if(!feet)continue;
   const r=Math.max(12,Math.abs(feet[1]-hy)*.35),cy=clamp(y,Math.min(hy,feet[1]),Math.max(hy,feet[1]));
   const d=Math.hypot(hx-x,cy-y);if(d<r&&d<dist){best=m;dist=d}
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
   const q=players[i],src=i===0?predicted:playback(q,start);
   this.actors.smooth(q,src.x,src.y,i===0?alpha:1,clock,i===0?motion:null);
  }
  const p=players[0]||preview,x=p.x/20-30,z=p.y/20-18,ground=landHeight(x,z);
  let s=Math.sin(this.yaw),c=Math.cos(this.yaw),d=this.distance;
  if(data&&!this.tactical){
   shoulder(this.view,x,z,this.yaw,this.pitch,d,data.me.crouch);
  }else{
  this.view.position.set(x+s*16*d,ground+21*d*Math.tan(this.pitch),z+c*16*d);
  this.view.lookAt(x-s*5*d,ground,z-c*5*d);this.view.updateMatrixWorld();
  }
  this.lens(this.view,data&&!this.tactical?x:null,ground,z,delta,data?.me.life?.cut);
  this.camera=this.view;
  this.mines.update(now,this.view);
  this.loot.update(now,this.view);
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
  if(this.coverDirty){this.refreshPines();this.coverDirty=false;}
  const moving=p.travel>.0001||p.src?.life?.job||p.src?.effect?.until>clock||this.actors.players.length>1;
  if(this.shadowDirty||now-this.lastShadow>=(moving||this.actors.parpaliMoving?perf.movingShadowMs:perf.idleShadowMs)||!this.lastShadow){
   if(this.debug)this.stats.shadows++;
   this.trackShadow(x,ground,z);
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
  this.visibility?.update(this.view,this.frustum,this.sun.target.position);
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
   if(show){
    const left=Math.round(v[0]),top=Math.round(v[1]);
    if(tag.left!==left||tag.top!==top){tag.left=left;tag.top=top;tag.el.style.left=100*left/this.canvas.width+'%';tag.el.style.top=100*top/this.canvas.height+'%'}
   }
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
   if(isInsect(q)){
    const dx=r.x-p.x,dz=r.y-p.y,selected=q.id===this.hoverId;
    if(!(q.hp>0)||q.active===false||q.state==='Hidden'||dx*dx+dz*dz>(selected?750*750:400*400))continue;
    const mark=this.screenPoint(r.a,r.h+2.65*parpaliScale(q),r.b);
    if(!mark)continue;
    const x=Math.round(mark[0]),y=Math.round(mark[1]);
    if(x<0||x>this.canvas.width||y<0||y>this.canvas.height)continue;
    c.save();c.font='600 13px Vadi, sans-serif';c.textAlign='center';c.lineWidth=3;c.strokeStyle='#23150f';
    const accent=rankColors[q.resolvedRank];
    const name=(accent?'◆ ':q.isAggressive?'⚔ ':'')+(q.name||'Parpali')+' · Sv. '+q.level;
    c.strokeText(name,x,y-6);c.fillStyle=accent||(q.isAggressive?'#ff9062':selected?'#ffebae':'#efe6d2');c.fillText(name,x,y-6);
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
