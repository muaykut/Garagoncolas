import {harvestModels} from './harvest.js';
import map from '../../shared/settlement.json';
import items from '../../shared/items.json';
const materialNames=Object.fromEntries(items.map(i=>[i.id,i.label]));
import {animateHero} from './rig.js';
import {wear} from './weapons.js';
import {landscape,dress} from './art-direction.js';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {lamb,terrainHeight,Mesh,landHeight,pos,terrain,hero,creature,animationPose,spellEffect,clamp,smoothstep} from './world-geometry.js';
import {normalSign,meshArrays} from '../realm/mesh-arrays.js';
export {predictPosition} from './world-geometry.js';

// Some procedural surfaces use outward normals with reversed triangle winding.
// Match normals to the winding so Three.js can shade both sides consistently.
function geometryFromMesh(mesh){
 return geometryFromArrays(meshArrays(mesh));
}
function geometryFromArrays(arrays){
 let g=new THREE.BufferGeometry();
 for(let [name,array] of Object.entries(arrays))g.setAttribute(name,new THREE.BufferAttribute(array,3));
 return g;
}
function updateDynamic(object,mesh){
 if(!mesh.v.length){object.visible=false;return}
 object.visible=true;
 let count=mesh.v.length/10,g=object.geometry,capacity=g.getAttribute('position')?.count||0;
 if(count>capacity||!capacity){
  let n=Math.max(64,2**Math.ceil(Math.log2(Math.max(1,count))));
  g.dispose();g=new THREE.BufferGeometry();object.geometry=g;
  for(let name of ['position','color','normal'])
   g.setAttribute(name,new THREE.BufferAttribute(new Float32Array(n*3),3).setUsage(THREE.DynamicDrawUsage));
 }
 let p=g.getAttribute('position'),c=g.getAttribute('color'),n=g.getAttribute('normal');
 for(let i=0,j=0,sign=1;i<mesh.v.length;i+=10,j++){
  if(i%30===0)sign=normalSign(mesh.v,i);
  p.setXYZ(j,mesh.v[i],mesh.v[i+1],mesh.v[i+2]);
  c.setXYZ(j,Math.abs(mesh.v[i+3])**2.2,Math.abs(mesh.v[i+4])**2.2,Math.abs(mesh.v[i+5])**2.2);
  n.setXYZ(j,mesh.v[i+7]*sign,mesh.v[i+8]*sign,mesh.v[i+9]*sign);
 }
 p.needsUpdate=c.needsUpdate=n.needsUpdate=true;g.setDrawRange(0,count);
}

export class RealmScene{
 constructor(canvas){
  this.canvas=canvas;this.ready=false;this.yaw=-1.96;this.pitch=.255;this.distance=.89;
  this.frustum=new THREE.Frustum();
  this.clipMatrix=new THREE.Matrix4();
  this.mobBounds=new THREE.Sphere(new THREE.Vector3(),2.3);
  this.chunks=new Map();this.positions=new Map();this.headings=new Map();this.lastFrame=performance.now();
  this.scene=new THREE.Scene();this.scene.background=new THREE.Color(0xa1b9c2);
  this.scene.fog=new THREE.FogExp2(0xb9c6c2,.019);
  this.view=new THREE.PerspectiveCamera(2*Math.atan(1/1.95)*180/Math.PI,1,.2,230);
  try{this.renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});}
  catch(e){console.warn('3D görüntü açılamadı',e);return}
  this.gl=this.renderer.getContext();
  this.quality=1;this.resolution=Math.min(devicePixelRatio||1,1);
  this.renderer.setPixelRatio(this.resolution);
  this.renderer.outputColorSpace=THREE.SRGBColorSpace;
  this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.06;
  this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFShadowMap;
  this.scene.add(new THREE.HemisphereLight(0xc7e1ff,0xc59876,1.24));
  this.sun=new THREE.DirectionalLight(0xffdeb0,3.65);this.sun.castShadow=true;
  this.sun.shadow.mapSize.set(1024,1024);this.sun.shadow.radius=1.75;
  this.renderer.shadowMap.autoUpdate=false;this.renderer.shadowMap.needsUpdate=true;this.lastShadow=0;
  Object.assign(this.sun.shadow.camera,{left:-23,right:23,top:23,bottom:-23,near:1,far:100});
  this.sun.shadow.camera.updateProjectionMatrix();this.sun.shadow.bias=-.00085;this.sun.shadow.normalBias=0;
  this.scene.add(this.sun,this.sun.target);
  this.surface=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  this.dynamic=new THREE.Mesh(new THREE.BufferGeometry(),this.surface);this.dynamic.frustumCulled=false;
  this.dynamic.receiveShadow=true;this.scene.add(this.dynamic);
  this.environment=landscape(this.scene);
  this.labels=document.createElement('canvas');this.labels.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
  canvas.parentElement.append(this.labels);this.ctx=this.labels.getContext('2d');
  this.npcTags=[['keeperTag',325,430],['merchantTag',390,330]].map(([id,x,y])=>({el:document.getElementById(id),x,y}));
  this.models=new Map();this.bones=new Map();this.actors=new Map();this.actorGeometries=new Map();this.actorFrame=0;this.ready=true;
  this.desiredChunks=new Map();this.terrainQueue=[];this.terrainBusy=false;
  try{
   this.terrainWorker=new Worker(new URL('./terrain-worker.js',import.meta.url),{type:'module'});
   this.terrainWorker.onmessage=({data})=>this.finishTerrain(data);
   this.terrainWorker.onerror=()=>{this.terrainWorker?.terminate();this.terrainWorker=null;
    if(this.terrainJob)this.terrainQueue.unshift(this.terrainJob);
    this.terrainBusy=false;this.terrainJob=null;setTimeout(()=>this.pumpTerrain(),16)};
  }catch{this.terrainWorker=null}
  this.loadModels();
 }
 updateTerrain(cx,cz){
  if(this.chunkCenter===cx+','+cz)return;
  this.chunkCenter=cx+','+cz;this.desiredChunks.clear();this.terrainQueue=[];
  for(let ix=cx-2;ix<=cx+2;ix++)for(let iz=cz-2;iz<=cz+2;iz++){
   let distance=(ix-cx)**2+(iz-cz)**2,detail=distance<=2,key=ix+','+iz;
   let job={ix,iz,detail,key,distance};this.desiredChunks.set(key,job);
   let item=this.chunks.get(key);
   if(!item||detail&&!item.detail)this.terrainQueue.push(job);
  }
  this.terrainQueue.sort((a,b)=>a.distance-b.distance);
  for(let [key,item] of this.chunks){
   item.obj.visible=this.desiredChunks.has(key);
   if(!item.obj.visible&&this.chunks.size>45){
    this.scene.remove(item.obj);item.obj.geometry.dispose();this.chunks.delete(key);
   }
  }
  this.pumpTerrain();
 }
 pumpTerrain(){
  if(this.terrainBusy)return;
  let job;
  while((job=this.terrainQueue.shift())){
   let wanted=this.desiredChunks.get(job.key),item=this.chunks.get(job.key);
   if(wanted&&(!item||wanted.detail&&!item.detail)){job=wanted;break}
  }
  if(!job)return;
  this.terrainBusy=true;this.terrainJob=job;
  if(this.terrainWorker)this.terrainWorker.postMessage(job);
  else setTimeout(()=>{
   try{this.finishTerrain({...job,arrays:meshArrays(terrain(job.ix*480+20,job.iz*480+20,job.detail),true)})}
   catch(error){this.finishTerrain({...job,error:String(error)})}
  },0);
 }
 finishTerrain({ix,iz,detail,arrays,error}){
  let key=ix+','+iz,wanted=this.desiredChunks.get(key);
  if(!error&&arrays&&wanted){
   this.addTerrain(ix,iz,detail,arrays);
  }else if(error)console.warn('Arazi parçası oluşturulamadı',error);
  this.terrainBusy=false;this.terrainJob=null;
  setTimeout(()=>this.pumpTerrain(),16);
 }
 addTerrain(ix,iz,detail,arrays){
  let key=ix+','+iz,old=this.chunks.get(key);
  if(old){this.scene.remove(old.obj);old.obj.geometry.dispose()}
  let geo=geometryFromArrays(arrays);
  geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(-30+ix*24+12,3,-18+iz*24+12),23);
  let obj=new THREE.Mesh(geo,this.environment.terrain);obj.receiveShadow=true;obj.castShadow=detail;
  obj.customDepthMaterial=this.environment.depth;this.scene.add(obj);
  if(detail)this.shadowDirty=true;
  this.chunks.set(key,{obj,detail});
 }
 primePreviewTerrain(x,y){
  // The visual preview needs a complete first frame for screen captures.
  this.updateTerrain(Math.floor(x/480),Math.floor(y/480));
  for(let {ix,iz,detail,key} of this.desiredChunks.values()){
   if(!this.chunks.has(key))this.addTerrain(ix,iz,detail,meshArrays(terrain(ix*480+20,iz*480+20,detail),true));
  }
  this.terrainQueue=[];
 }
 async loadModels(){
  try{
   let r=await fetch('/assets/models/manifest.json');if(!r.ok)throw Error('Model listesi açılamadı');
   let manifest=await r.json(),loader=new GLTFLoader();
   await Promise.all(Object.entries(manifest).map(async([slot,entry])=>{
    try{
     let spec=typeof entry==='string'?{file:entry}:entry;
     let url=new URL(spec.file,location.origin+'/assets/models/');
     if(url.origin!==location.origin||!url.pathname.startsWith('/assets/models/'))throw Error('Model yolu geçersiz');
     let gltf=await loader.loadAsync(url.href),obj=gltf.scene;
     obj.traverse(o=>{
      if(o.isBone)this.bones.set(o.name,o);
      if(o.isMesh){
       o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;
       // The separate staff is placed in the left hand.
       let n=o,staff=false;while(n&&n!==obj){if(n.name.startsWith('Staff'))staff=true;n=n.parent}
       if(spec.file==='warden.glb')dress(o,this.environment.atlas);
       if(staff){o.geometry=o.geometry.clone();o.geometry.translate(-.23,0,0)}
      }
     });
     obj.scale.setScalar(Number(spec.scale)||1);obj.rotation.y=Number(spec.rotation)||0;
     this.scene.add(obj);obj.visible=false;this.models.set(slot,{obj,offset:spec.offset||[0,0,0]});
    }catch(e){console.warn('Model yüklenemedi',slot,e)}
   }));
  }catch(e){console.warn(e)}
 }
 actorGeometry(prefix,pose,build){
  let key=prefix+(pose.key||'idle')+':'+(pose.next?.key||''),geo=this.actorGeometries.get(key);
  if(!geo){
   let base=new Mesh();build(base,pose);geo=geometryFromMesh(base);
   if(pose.next){
    let next=new Mesh();build(next,pose.next);let target=geometryFromMesh(next);
    if(target.getAttribute('position').count===geo.getAttribute('position').count){
     geo.morphAttributes.position=[target.getAttribute('position')];
     geo.morphAttributes.normal=[target.getAttribute('normal')];
    }
    target.dispose();
   }
   geo.computeBoundingSphere();this.actorGeometries.set(key,geo);
  }
  return geo;
 }
 drawActor(id,q,angle,prefix,pose,build){
  let geo=this.actorGeometry(prefix,pose,build),actor=this.actors.get(id);
  if(!actor){
   actor=new THREE.Mesh(geo,this.surface);actor.receiveShadow=true;actor.castShadow=true;
   this.actors.set(id,actor);this.scene.add(actor);
  }else if(actor.geometry!==geo){actor.geometry=geo;actor.updateMorphTargets()}
  let [x,h,z]=pos(q.x,q.y);actor.position.set(x,h,z);actor.rotation.set(0,angle,0);
  if(actor.morphTargetInfluences)actor.morphTargetInfluences[0]=pose.blend||0;
  actor.userData.frame=this.actorFrame;
 }
 animateHero(pose){animateHero(this.bones,pose,this.lastFrame)}
 resize(){
  let w=Math.max(1,this.canvas.clientWidth),h=Math.max(1,this.canvas.clientHeight);
  if(this._w!==w||this._h!==h){
   this._w=w;this._h=h;
   this.resolution=Math.min(devicePixelRatio||1,1,Math.sqrt(2100000/(w*h)))*this.quality;
   this.renderer.setPixelRatio(this.resolution);this.renderer.setSize(w,h,false);
   this.view.aspect=w/h;this.view.updateProjectionMatrix();
   this.labels.width=this.canvas.width;this.labels.height=this.canvas.height;
  }
 }
 setQuality(value){
  value=clamp(value,.7,1);
  if(value!==this.quality){this.quality=value;this._w=0}
 }
 project(p){
  if(!this.camera)return null;
  let v=new THREE.Vector3(...p).project(this.view);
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
  return {x:clamp((o.x+d.x*t+30)*20,20,4780),y:clamp((o.z+d.z*t+18)*20,20,2860)};
 }
 aim(x,y,mob){
  if(!mob){
   const ground=this.ground(x,y);
   if(ground||this.tactical)return ground;
   const far=this.view.getWorldDirection(new THREE.Vector3()).multiplyScalar(80).add(this.view.position);
   return {x:(far.x+30)*20,y:(far.z+18)*20};
  }
  const ray=new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2(2*x/this.canvas.width-1,1-2*y/this.canvas.height),this.view);
  const [a,h,b]=pos(mob.x,mob.y);
  const plane=new THREE.Plane().setFromNormalAndCoplanarPoint(this.view.getWorldDirection(new THREE.Vector3()),new THREE.Vector3(a,h+(mob.kind==='lamb'?.55:1.1),b));
  const point=ray.ray.intersectPlane(plane,new THREE.Vector3());
  return point?{x:(point.x+30)*20,y:(point.z+18)*20}:null;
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
  for(let [type,gx,gy] of [['shop',390,330],['storage',325,430]]){
   let [a,h,b]=pos(gx,gy),head=this.project([a,h+2.1,b]),feet=this.project([a,h,b]);if(!head||!feet)continue;
   let w=Math.max(24*this.renderer.getPixelRatio(),this.canvas.height*.025);
   let body=Math.abs(x-head[0])<w&&y>=head[1]-25&&y<=feet[1]+8;
   let label=Math.abs(x-head[0])<65&&y>=head[1]-25&&y<=head[1]+2;
   let d=Math.hypot(x-head[0],y-(head[1]+feet[1])/2);if((body||label)&&d<dist){best=type;dist=d}
  }return best;
 }
 pickMerchant(x,y){return this.pickService(x,y)==='shop'}
 pickKeeper(x,y){return this.pickService(x,y)==='storage'}
 render(data,target,colors){
  if(!this.ready)return;
  this.resize();let now=performance.now(),alpha=1-Math.exp(-Math.min(100,now-this.lastFrame)*.018);this.lastFrame=now;
  if(data){
   let live=new Set(),smooth=(q,prefix)=>{
    let k=prefix+q.id,v=this.positions.get(k);live.add(k);
    if(!v||Math.hypot(q.x-v.x,q.y-v.y)>65||q.effect?.kind==='dodge'&&q.effect.until>Date.now())v={x:q.x,y:q.y};
    else{v.x+=(q.x-v.x)*alpha;v.y+=(q.y-v.y)*alpha}this.positions.set(k,v);return {...q,x:v.x,y:v.y};
   };
   data={...data,me:smooth(data.me,'p'),players:data.players.map(q=>smooth(q,'p')),mobs:data.mobs.map(q=>smooth(q,'m'))};
   for(let k of this.positions.keys())if(!live.has(k))this.positions.delete(k);
  }
  let p=data?.me||{x:150,y:150,zone:'findikli'},[x,,z]=pos(p.x,p.y),ground=landHeight(x,z);
  let s=Math.sin(this.yaw),c=Math.cos(this.yaw),d=this.distance;
  if(data&&!this.tactical){
   const radius=5.55*d,reach=radius*Math.cos(this.pitch);
   this.view.position.set(x+s*reach+c*.59,Math.max(ground+.28,ground+1.51+radius*Math.sin(this.pitch)),z+c*reach-s*.59);
   this.view.rotation.set(-this.pitch,this.yaw,0,'YXZ');
   this.view.updateMatrixWorld();
  }else{
  this.view.position.set(x+s*16*d,ground+21*d*Math.tan(this.pitch),z+c*16*d);
  this.view.lookAt(x-s*5*d,ground,z-c*5*d);this.view.updateMatrixWorld();
  }
  this.harvest??=harvestModels(this.scene);
  for(const {node,root} of this.harvest)root.visible=!!data&&!(data.harvestTimers[node.id]>Date.now())&&Math.hypot(node.x-p.x,node.y-p.y)<650;
  this.camera=this.view;
  this.environment.update(this.view,now*.001);
  if(this.shadowDirty||now-this.lastShadow>(this.quality<.9?220:125)||!this.lastShadow){
   this.sun.position.set(x-31,ground+27,z+17);this.sun.target.position.set(x,ground,z);
   this.renderer.shadowMap.needsUpdate=true;this.lastShadow=now;this.shadowDirty=false;
  }
  this.updateTerrain(Math.floor(p.x/480),Math.floor(p.y/480));
  let m=new Mesh(),activeHeadings=new Set(),clock=Date.now();this.actorFrame++;
  for(let {obj} of this.models.values())obj.visible=false;
  for(let [gx,gy,col,slot] of [[390,330,'#a76f46','npc:merchant'],[325,430,'#718399','npc:keeper'],...map.npcs.map(v=>[v.x,v.y,v.color,'npc:'+v.id])]){
   if(Math.hypot(p.x-gx,p.y-gy)<700)
    this.drawActor(slot,{x:gx,y:gy},0,'hero:'+col+':false:',{},(m,pose)=>hero(m,{x:600,y:360},col,pose,false));
  }
  if(data){
   this.frustum.setFromProjectionMatrix(this.clipMatrix.multiplyMatrices(this.view.projectionMatrix,this.view.matrixWorldInverse));
   let people=[p,...data.players];
   for(let mob of data.mobs)if(Math.hypot(mob.x-p.x,mob.y-p.y)<750){
    const [mx,my,mz]=pos(mob.x,mob.y);
    this.mobBounds.center.set(mx,my+1,mz);
    if(!this.frustum.intersectsSphere(this.mobBounds))continue;
    let key='m'+mob.id,old=this.headings.get(key),dx=old?mob.x-old.x:0,dz=old?mob.y-old.y:0;
    let angle=Math.hypot(dx,dz)>.01?Math.atan2(dx,dz):(old?.angle||0);
    let opponent=people.find(q=>q.id===mob.aggro);if(opponent)angle=Math.atan2(opponent.x-mob.x,opponent.y-mob.y);
    this.headings.set(key,{x:mob.x,y:mob.y,angle});activeHeadings.add(key);
    let selected=mob.id===target,level=mob.level>5?6:1;
    if(mob.kind==='lamb'){
     const dead=mob.hp<=0,state=dead?'Dead':mob.state;
     const far=Math.hypot(mob.x-p.x,mob.y-p.y)>490;
     const f=dead?0:now/(state==='Flee'?52:state==='Wander'?110:380)+Number(mob.id.slice(4));
     const at=i=>({key:state+(i%8),state,phase:i%8*Math.PI/4});
     const pose=at(Math.floor(f));
     if(!dead&&!far){pose.next=at(Math.floor(f)+1);pose.blend=f%1}
     this.drawActor(key,mob,mob.angle,'lamb:'+selected+':',pose,(mesh,t)=>lamb(mesh,t,selected));
     const actor=this.actors.get(key),v=actor.position;
     const hit=clamp(1-(clock-mob.damageEvent?.start)/260,0,1)||0;
     v.y=terrainHeight(v.x,v.z)+.12*Math.sin(hit*Math.PI);
     // Match the local ground plane beneath the four hooves.
     const normal=actor.userData.slope??=new THREE.Vector3();
     normal.set(terrainHeight(v.x-.3,v.z)-terrainHeight(v.x+.3,v.z),.6,
       terrainHeight(v.x,v.z-.3)-terrainHeight(v.x,v.z+.3)).normalize();
     const tilt=actor.userData.tilt??=new THREE.Quaternion();
     actor.quaternion.premultiply(tilt.setFromUnitVectors(actor.up,normal));
     actor.scale.setScalar(mob.fade?clamp((mob.fade-clock)/450,0,1):1);
     if(hit>.65){this.flashMat??=new THREE.MeshLambertMaterial({color:0xffb392,emissive:0xa63219});actor.material=this.flashMat}
     else actor.material=this.surface;
     continue;
    }
    let pose=animationPose(Math.hypot(dx,dz)>.01,(clock-mob.swingStart)/700,now);
    this.drawActor(key,mob,angle,'mob:'+level+':'+selected+':',pose,
     (m,pose)=>creature(m,{x:600,y:360,level},selected,pose));
   }
   for(let q of [...data.players,p]){
    let key='p'+q.id,old=this.headings.get(key),dx=old?q.x-old.x:0,dz=old?q.y-old.y:0;
    let angle=Math.hypot(dx,dz)>.01?Math.atan2(dx,dz):(old?.angle||0),e=q.effect;
    let attack=e?.start&&e.kind===q.cls?(clock-e.start)/(e.until-e.start):0;
    if(attack>0&&attack<1)angle=Math.atan2(e.x-q.x,e.y-q.y);
    let react=q.damageEvent?(clock-q.damageEvent.start)/450:0;
    let pose=animationPose(Math.hypot(dx,dz)>.01,attack,now,react);
    const work=q.life?.job||q.work||(e?.kind==='gather'&&clock<e.until?e:null);
    if(q.id===p.id&&!this.tactical&&!work&&!(attack>0&&attack<1))angle=(this.freeYaw??this.yaw)+Math.PI;
    if(work){angle=Math.atan2(work.x-q.x,work.y-q.y);pose={key:'work',work:true}}
    if(e?.kind==='dodge'&&e.until>clock)pose.dodge=Math.sin(Math.PI*clamp((clock-e.start)/(e.until-e.start),0,1));
    this.headings.set(key,{x:q.x,y:q.y,angle});activeHeadings.add(key);
    let model=q.id===p.id?this.models.get('hero:local'):this.models.get('hero:'+q.cls)||this.models.get('hero');
    if(model){
     let [a,h,b]=pos(q.x,q.y);model.obj.visible=true;wear(model.obj,q.weapon,q.offhand);
     model.obj.position.set(a+model.offset[0],h+model.offset[1]-(work?.23:0)+(pose.walk?Math.abs(Math.sin(pose.phase))*.035:0),b+model.offset[2]);
     const jump=clamp((clock-(q.jumpAt||0))/760,0,1);
     model.obj.position.y+=3.8*jump*(1-jump)-(q.crouch?.32:0);
     pose.crouch=q.crouch;pose.block=q.block;pose.cls=q.cls;pose.jump=4*jump*(1-jump);
     model.obj.rotation.set(q.crouch?.14:0,angle,0,'YXZ');this.animateHero({...pose,phase:(pose.phase||0)+(pose.blend||0)*Math.PI/4});
    }else{
     let col=colors[q.cls]||'#e7b66e',me=q.id===p.id;
     this.drawActor(key,q,angle,'hero:'+col+':'+me+':',pose,(m,pose)=>hero(m,{x:600,y:360},col,pose,me));
    }
    let before=m.v.length;spellEffect(m,e,clock);
    if(e&&m.v.length>before){let [ex,,ez]=pos(e.x,e.y),h=landHeight(ex,ez);
     for(let i=before;i<m.v.length;i+=10)m.v[i+1]+=h}
   }
  }
  for(let [key,actor] of this.actors)if(actor.userData.frame!==this.actorFrame){this.scene.remove(actor);this.actors.delete(key)}
  for(let key of this.headings.keys())if(!activeHeadings.has(key))this.headings.delete(key);
  updateDynamic(this.dynamic,m);
  this.renderer.render(this.scene,this.view);if(this.hoverId!==target||!this.lastLabels||now-this.lastLabels>=32){
   this.lastLabels=now;this.hoverId=target;this.drawLabels(data,p);
  }
 }
 drawLabels(data,p){
  let c=this.ctx;c.clearRect(0,0,this.labels.width,this.labels.height);
  for(let tag of this.npcTags){
   if(!tag.el)continue;let [x,h,z]=pos(tag.x,tag.y),v=this.project([x,h+2.25,z]);
   let show=Math.hypot(p.x-tag.x,p.y-tag.y)<700&&v&&v[0]>0&&v[0]<this.canvas.width&&v[1]>0&&v[1]<this.canvas.height;
   tag.el.classList.toggle('hidden',!show);
   if(show){tag.el.style.left=100*v[0]/this.canvas.width+'%';tag.el.style.top=100*v[1]/this.canvas.height+'%'}
  }
  if(!data)return;
  let label=(point,text,width,color)=>{
   let v=this.project(point);if(!v||v[0]<0||v[0]>this.canvas.width||v[1]<0||v[1]>this.canvas.height)return;
   c.font='600 15px Segoe UI';c.textAlign='center';let w=Math.max(width,c.measureText(text).width+18);
   c.fillStyle='#14221ddd';c.fillRect(v[0]-w/2,v[1]-21,w,23);c.fillStyle='#f3e5c6';c.fillText(text,v[0],v[1]-4);
   c.fillStyle='#232b22';c.fillRect(v[0]-w/2-1,v[1]-31,w+2,8);c.fillStyle=color;c.fillRect(v[0]-w/2,v[1]-30,w,6);
  };
  for(const v of [...map.npcs,...map.nodes]){
   if(Math.hypot(v.x-p.x,v.y-p.y)>(v.name?165:65))continue;
   const [a,h,b]=pos(v.x,v.y),wait=Math.ceil((data.harvestTimers[v.id]-Date.now())/1000);
   label([a,h+(v.name?2.35:1.15),b],(v.name||materialNames[v.item])+(wait>0?' · '+wait+' sn':''),64,v.name?'#c79c5d':'#6a9e70');
  }
  for(let q of [...data.players,p]){if(q.id===p.id&&!this.tactical)continue;let [a,h,b]=pos(q.x,q.y);label([a,h+2.12,b],q.name,74,q.id===p.id?'#75ad6c':'#66a89a');this.damageLabel(q.damageEvent,a,h+2.6,b,true)}
  for(let q of data.mobs){
   if(q.kind!=='lamb'&&q.id!==this.hoverId&&!(Date.now()-q.damageEvent?.start<2600))continue;
   if(Math.hypot(q.x-p.x,q.y-p.y)>=750)continue;
   let [a,h,b]=pos(q.x,q.y);
   if(q.kind==='lamb'){
    this.damageLabel(q.damageEvent,a,h+1.6,b,false);
    if(q.fade||Math.hypot(q.x-p.x,q.y-p.y)>315)continue;
    const tag=this.project([a,h+(q.hp?1.39:.85),b]);if(!tag)continue;
    c.save();c.font='600 13px Segoe UI';c.textAlign='center';c.lineWidth=3;c.strokeStyle='#272419';
    const name=q.hp?'Kuzu  '+q.hp+'/'+q.max:'Kuzu cesedi';
    c.strokeText(name,...tag);c.fillStyle=q.hp?'#fff6cc':'#deb283';c.fillText(name,...tag);c.restore();continue;
   }
   if(q.id!==this.hoverId&&!(Date.now()-q.damageEvent?.start<2600))continue;let v=this.project([a,h+2.55,b]);if(!v)continue;
   c.fillStyle='#26322c';c.fillRect(v[0]-20,v[1],40,5);c.fillStyle='#cf806e';c.fillRect(v[0]-20,v[1],40*clamp(q.hp/q.max,0,1),5);
   this.damageLabel(q.damageEvent,a,h+2.9,b,false)}
 }
 damageLabel(event,x,y,z,received){
  if(!event)return;let t=(Date.now()-event.start)/1000;if(t<0||t>1)return;
  let v=this.project([x,y+t*1.15,z]);if(!v)return;let c=this.ctx;
  c.save();c.globalAlpha=1-smoothstep(.55,1,t);c.textAlign='center';c.font='bold '+(received?23:19)+'px Segoe UI';
  c.lineWidth=3;c.strokeStyle='#29221d';c.strokeText('−'+event.amount,...v);
  c.fillStyle=received?'#ff8774':'#ffe2a0';c.fillText('−'+event.amount,...v);c.restore();
 }
}
