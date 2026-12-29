import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {eliteMaps} from './parpali-elite.js';
import {PARPALI_SCALE,parpaliScale,showHitboxes,parpaliBoxes} from './ballistics.js';
import {landHeight} from './world-geometry.js';
import {shellMaps,bodyMaps} from './parpali-texture.js';
import {writeInstance,flushInstances} from './frame-budget.js';

const normal=new T.Vector3(),tilt=new T.Quaternion(),toe=new T.Vector3();
const V=T.Vector3, pi=Math.PI, up=new V(0,1,0);
function rig(){
 const bones=[];
 function joint(parent,name,x=0,y=0,z=0){
  const b=new T.Bone(); b.name=name;b.position.set(x,y,z);
  if(parent)parent.add(b);
  bones.push(b);return b;
 }
 const thorax=joint(null,'thorax',0,1.29,-.18);
 const head=joint(thorax,'head',0,.28,.54);
 const needle=joint(head,'proboscis',0,-.14,.31);
 const sparks=joint(needle,'amberBurst',0,-.59,.63);
 const wings=[-1,1].map(s=>joint(thorax,s<0?'wingRight':'wingLeft',s*.16,.43,.31));
 const hips=joint(thorax,'legs'),legs=[];
 for(const s of [-1,1])for(let i=-1;i<=1;i++){
  const hip=joint(hips,'coxa'+legs.length,s*.32,-.29,i*.36);
  const knee=joint(hip,'femur'+legs.length,s*(i===0?.59:.46),.28,i*.32);
  const foot=joint(knee,'tarsus'+legs.length,s*.42,-1.19,i*.24);
  legs.push({s,i,hip,knee,foot});
 }
 thorax.updateMatrixWorld(true);
 return {bones,thorax,head,needle,sparks,wings,legs};
}
function geometry(low){
 const {bones,thorax,head,needle,sparks,wings,legs}=rig();
 const groups=[[],[],[]];
 function add(b,g,color,group=0){
  g.applyMatrix4(b.matrixWorld);
  const count=g.attributes.position.count,c=new T.Color(color);
  const ids=new Uint16Array(count*4),weights=new Float32Array(count*4),colors=new Float32Array(count*3);
  for(let i=0;i<count;i++){ids[4*i]=bones.indexOf(b);weights[4*i]=1;c.toArray(colors,3*i)}
  g.setAttribute('skinIndex',new T.BufferAttribute(ids,4));
  g.setAttribute('skinWeight',new T.BufferAttribute(weights,4));
  g.setAttribute('color',new T.BufferAttribute(colors,3));groups[group].push(g);
 }
 function oval(b,x,y,z,w,h,d,c,group=0){
  add(b,new T.SphereGeometry(1,low?6:12,low?4:8).scale(w,h,d).translate(x,y,z),c,group);
 }
 function rod(b,a,end,r,t,c,group=0){
  const v=new V(...a),w=new V(...end),dir=w.clone().sub(v),mid=v.lerp(w,.5);
  const g=new T.CylinderGeometry(t,r,dir.length(),low?4:7,1,true);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,dir.normalize())).translate(mid.x,mid.y,mid.z);
  add(b,g,c,group);
 }
 if(!low)for(let i=0;i<9;i++){
  const a=i*2.4;
  rod(sparks,[Math.sin(a)*.14,Math.cos(a)*.14,0],[Math.sin(a)*.29,Math.cos(a)*.29,-.12],.014,.001,0xa47843);
 }
 const dark=0x261914,bronze=0x684531,edge=0x997657;
 oval(thorax,0,0,0,.54,.5,.74,0x453123);
 for(let j=0;j<6;j++){
  const r=1-j*.103;
  oval(thorax,0,-.045*j,-.37-j*.206,.56*r,.47*r,.37,j%2?0x704127:0x58311d);
 }
 oval(thorax,0,.35,.04,.38,.23,.53,0x765236);
 oval(head,0,0,0,.41,.36,.38,bronze);
 oval(head,0,.21,-.055,.4,.2,.34,0x633b27);
 oval(head,0,-.065,.315,.17,.16,.124,0x6e331b);
 rod(needle,[0,0,0],[0,-.29,.39],.082,.046,0x502017);
 rod(needle,[0,-.29,.39],[0,-.59,.63],.047,.002,0x341110);
 for(const s of [-1,1]){
  oval(head,s*.253,.012,.266,.155,.206,.119,dark);
  oval(head,s*.26,.021,.299,.126,.167,.104,0x905220,2);
  if(!low){
   oval(head,s*.245,.085,.389,.034,.045,.025,0xffedb7);
   oval(head,s*.212,.19,.177,.19,.073,.19,0x542619);
   rod(head,[s*.138,.135,.314],[s*.20,.28,.413],.052,.034,edge);
  }
  rod(head,[s*.12,.17,.27],[s*.39,.54,.53],.039,.021,dark);
  rod(head,[s*.39,.54,.53],[s*.65,.65,.66],.022,.006,bronze);
  rod(head,[s*.217,-.11,.23],[s*.19,-.32,.39],.069,.03,bronze);
  rod(head,[s*.19,-.32,.39],[s*.105,-.33,.47],.032,.001,edge);
  const b=wings[s<0?0:1],nx=low?6:18,ny=low?10:28;
  const g=new T.PlaneGeometry(1,1,nx,ny);
  for(let n=0;n<g.attributes.uv.count;n++){
   const u=g.attributes.uv.getX(n),v=g.attributes.uv.getY(n);
   const width=.18+1.17*Math.pow(Math.sin(pi*v),.54)*(.54+.84*v);
   const x=-.135+u*width+.38*v**5;
   const y=.09+.19*Math.sin(v*pi)-.31*v*v-.61*u*u+.07*Math.sin(u*pi);
   g.attributes.position.setXYZ(n,s*x,y,-2.12*v-.17*u+.12*Math.sin(u*pi));
  }
  if(s<0)for(let i=0;i<g.index.count;i+=3){
   const a=g.index.array;[a[i],a[i+1]]=[a[i+1],a[i]];
  }
  g.computeVertexNormals();add(b,g,0xffffff,1);
  oval(thorax,s*.29,.37,.34,.2,.15,.25,bronze);
 }
 for(const {hip,knee,foot,s,i} of legs){
  rod(hip,[0,0,0],knee.position.toArray(),.14,.081,bronze);
  oval(knee,0,0,0,.108,.108,.108,dark);
  rod(knee,[0,0,0],foot.position.toArray(),.096,.041,0x77402a);
  if(!low){
   const end=foot.position.clone().multiplyScalar(.36);
   rod(knee,[0,0,0],end.toArray(),.116,.092,0x432116);
   rod(knee,end.toArray(),end.multiplyScalar(1.08).toArray(),.096,.09,edge);
   oval(foot,0,0,0,.057,.06,.061,0x512514);
   oval(hip,0,0,0,.157,.159,.14,0x552915);
   rod(foot,[s*.18,-.05,i*.12],[s*.26,-.085,i*.12-.06],.035,.001,dark);
  }
  if(!low)for(const t of [.35,.58,.8]){
   const a=foot.position.clone().multiplyScalar(t);
   rod(knee,a.toArray(),[a.x+s*.12,a.y+.028,a.z-.06],.038,.002,edge);
  }
  rod(foot,[0,0,0],[s*.19,-.059,i*.12],.056,.039,dark);
  rod(foot,[s*.19,-.059,i*.12],[s*.25,-.09,i*.12+.07],.04,.003,bronze);
 }
 const parts=groups.map(list=>mergeGeometries(list));
 const merged=mergeGeometries(parts,true);
 merged.computeBoundingBox();
 merged.boundingSphere=new T.Sphere(new V(0,1,0),3.4);
 return merged;
}

export class ParpaliPool{
 constructor(scene,anisotropy,maps=shellMaps(anisotropy),body=bodyMaps(anisotropy),makeElite=eliteMaps,profile=null){
  this.profile=profile;
  this.anisotropy=anisotropy;this.makeElite=makeElite;
  this.scene=scene;this.free=[];
  this.maps=maps;this.body=body;
  const coating={vertexColors:true,metalness:.045,roughness:1,envMapIntensity:.32,aoMapIntensity:1};
  this.materials=[
   new T.MeshStandardMaterial({...coating,...body,normalScale:new T.Vector2(.91,.91)}),
   new T.MeshStandardMaterial({...coating,...maps,normalScale:new T.Vector2(1.12,1.12),side:T.DoubleSide}),
   new T.MeshStandardMaterial({...coating,emissive:0xff9000,emissiveIntensity:.29,roughness:.54})
  ];
  if(profile)profile.finish(this.materials,false);
  this.near=profile?profile.geometry(false,rig()):geometry(false);
  this.far=profile?profile.geometry(true,rig()):geometry(true);
  if(showHitboxes){
   const lines=[],edges=new T.EdgesGeometry(new T.BoxGeometry());
   const p=edges.attributes.position;
   for(const [,x,y,z,w,h,d] of (profile?.boxes??parpaliBoxes))for(let i=0;i<p.count;i++)
    lines.push(x+p.getX(i)*2*w,y+p.getY(i)*2*h,z+p.getZ(i)*2*d);
   edges.dispose();
   this.debugGeometry=new T.BufferGeometry();
   this.debugGeometry.setAttribute('position',new T.Float32BufferAttribute(lines,3));
   this.debugMaterial=new T.LineBasicMaterial({color:0x00ff88,depthTest:false,depthWrite:false,transparent:true,opacity:.45});
  }
  this.batches=[];this.addBatches(this.materials);
 }
 addBatches(materials){
  for(const shadow of [false,true]){
   const batch=new T.InstancedMesh(this.far,materials,96);
   batch.frustumCulled=false;batch.castShadow=shadow;batch.receiveShadow=true;
   batch.slots=[];batch.count=0;batch.instanceMatrix.setUsage(T.DynamicDrawUsage);this.scene.add(batch);this.batches.push(batch);
  }
 }
 prepareElite(){
  if(this.eliteMaterials)return;
  const {wing,body}=this.makeElite(this.anisotropy,this.maps,this.body);
  this.eliteMaps=[wing,body];
  const coating={metalness:.30,roughness:1,envMapIntensity:.4,aoMapIntensity:1};
  this.eliteMaterials=[
   new T.MeshStandardMaterial({...coating,...body,normalScale:new T.Vector2(.95,.95)}),
   new T.MeshStandardMaterial({...coating,...wing,side:T.DoubleSide,normalScale:new T.Vector2(1.08,1.08),
    emissive:0xff5300,emissiveIntensity:.52}),
   new T.MeshStandardMaterial({color:0xa84a19,roughness:.41,metalness:.09,
    emissive:0xff3300,emissiveIntensity:.49,envMapIntensity:.32})
  ];
  this.profile?.finish(this.eliteMaterials,true);
  this.addBatches(this.eliteMaterials);
 }
 variant(r,src){
  const elite=!!src?.elite;
  if(r.elite===elite)return;
  if(elite)this.prepareElite();
  r.elite=elite;
  r.mesh.material=elite?this.eliteMaterials:this.materials;
  r.mesh.scale.setScalar(src?parpaliScale(src):PARPALI_SCALE);
  r.x=undefined;
 }
 acquire(src){
  let r=this.free.pop();
  if(!r){
   r=rig();r.slope=new T.Quaternion();
   const mesh=r.mesh=new T.SkinnedMesh(this.near,this.materials);
   if(showHitboxes)mesh.add(new T.LineSegments(this.debugGeometry,this.debugMaterial));
   mesh.add(r.thorax);mesh.bind(new T.Skeleton(r.bones));mesh.receiveShadow=true;
   mesh.boundingBox=this.near.boundingBox.clone();mesh.boundingSphere=this.near.boundingSphere.clone();mesh.frustumCulled=false;
  }
  this.variant(r,src);r.mesh.visible=false;this.scene.add(r.mesh);return r;
 }
 release(r,dead){
  const batch=r.batch;
  if(batch){
   const last=--batch.count;
   if(r.slot!==last){
    const moved=batch.slots[last];
    moved.slot=r.slot;batch.slots[r.slot]=moved;
    writeInstance(batch,r.slot,moved.mesh.matrix);
   }
   batch.slots.pop();r.batch=null;flushInstances(batch);
  }
  r.mesh.visible=false;this.scene.remove(r.mesh);
  if(dead)r.mesh.skeleton.dispose();
  else this.free.push(r);
 }
 begin(){
  for(const batch of this.batches){
   for(const r of batch.slots)r.batch=null;
   batch.count=0;batch.slots.length=0;
  }
 }
 draw(q,d2,time,clock){
  const r=q.insect,m=r.mesh,s=q.src;
  const attack=Math.max(0,1-Math.abs(clock-s.swingStart-350)/350);
  const recoil=Math.max(0,1-(clock-(s.damageEvent?.start||0))/265);
  if(q.a!==r.x||q.b!==r.z){
   r.x=q.a;r.z=q.b;
   const span=.96*m.scale.x;
   normal.set(landHeight(q.a-span,q.b)-landHeight(q.a+span,q.b),2*span,
    landHeight(q.a,q.b-span)-landHeight(q.a,q.b+span)).normalize();

   r.slope.setFromUnitVectors(up,normal);
  }
  m.position.set(q.a,q.h,q.b);
  m.quaternion.copy(r.slope).multiply(tilt.setFromAxisAngle(up,q.angle));m.castShadow=d2<360000;
  if(!showHitboxes&&!q.walk&&!attack&&!recoil&&d2>105625){
   const batch=this.batches[(r.elite?2:0)+Number(m.castShadow)];
   r.batch=batch;r.slot=batch.count;batch.slots.push(r);m.visible=false;m.updateMatrix();writeInstance(batch,batch.count++,m.matrix);
   return;
  }
  m.visible=true;m.geometry=d2>105625?this.far:this.near;
  const t=time*.001+q.seed,phase=t*(this.profile?23:19),leap=q.walk&&!this.profile?.16*Math.max(0,Math.sin(t*5))**6:0;
  const thrust=attack*attack,flinch=Math.sin(recoil*pi);
  r.thorax.position.set(0,1.29+leap+(q.walk?.04*Math.sin(2*phase):.013*Math.sin(t*3))-.09*thrust,-.18+.72*thrust-.17*flinch);
  r.thorax.rotation.set(.12*thrust-.24*flinch,0,.075*flinch);
  r.head.rotation.x=.05*Math.sin(t*4)-.13*attack;
  r.needle.rotation.x=.085*Math.sin(t*5)-.6*attack;
  r.needle.scale.z=1+.61*thrust;
  if(this.profile){
   const brace=Math.max(0,1-Math.abs(clock-s.swingStart-168)/168);
   r.thorax.position.z-=.14*brace;
   r.thorax.position.y-=.065*brace;
   r.head.rotation.x+=.12*brace;
  }
  r.sparks.scale.setScalar(Math.max(.0001,Math.sin(pi*T.MathUtils.smoothstep(clock-s.swingStart,305,500))));
  const flutter=this.profile?.012+.009*Math.sin(t*6)+.055*attack:.062+.05*Math.sin(t*4)+.022*Math.sin(t*39)+.45*leap+.32*attack+.27*flinch;
  r.wings[0].rotation.z=-flutter;r.wings[1].rotation.z=flutter;
  for(const l of r.legs){
   const p=phase+(l.s*(l.i===0?-1:1)>0?pi:0);
   l.hip.rotation.y=q.walk?l.s*.33*Math.cos(p):0;
   l.hip.rotation.z=l.s*((q.walk?.25*Math.max(0,Math.sin(p)):0)+leap);
   l.knee.rotation.z=-l.hip.rotation.z;
   l.knee.rotation.x=.42*thrust;
   // Preserve the tripod swing, counter body sway in the supporting legs.
   const lift=q.walk?.19*Math.max(0,Math.sin(p)):0;
   l.foot.position.y=-1.19;
   toe.set(l.s*.25,-.09,l.i*.12+.07);
   for(let b=l.foot;b!==m;b=b.parent)toe.applyQuaternion(b.quaternion).add(b.position);
   l.foot.position.y+=T.MathUtils.clamp(lift+leap-toe.y,-.24,.24);
  }
 }
 end(){for(const batch of this.batches)flushInstances(batch)}
 dispose(){
  for(const r of this.free){this.scene.remove(r.mesh);r.mesh.skeleton.dispose()}
  for(const b of this.batches){this.scene.remove(b);b.dispose()}
  this.debugGeometry?.dispose();this.debugMaterial?.dispose();
  this.near.dispose();this.far.dispose();
  for(const m of this.materials)m.dispose();
  for(const m of this.eliteMaterials||[])m.dispose();
  const textures=new Set();
  for(const set of [this.maps,this.body,...(this.eliteMaps||[])])
   for(const map of Object.values(set))textures.add(map);
  for(const texture of textures)texture.dispose();
  this.free.length=0;
 }
}
