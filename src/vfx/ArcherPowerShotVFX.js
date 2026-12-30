import * as T from 'three';
import {trace,movingStart,floor,point} from '../valley/ballistics.js';

const V=T.Vector3,TAU=Math.PI*2,forward=new V(0,0,1);
const clamp=x=>Math.max(0,Math.min(1,x));
const fire=[1,.052,.006],gold=[1,.35,.041],hot=[1,.87,.53];
const additive={transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,fog:false};

// All masks are local to a shot. The small CPU fallback also runs in headless tests.
function mask(kind){
 const size=kind==='seal'?512:128;
 const canvas=typeof document==='undefined'?null:document.createElement('canvas');
 if(canvas)canvas.width=canvas.height=size;
 const c=canvas?.getContext('2d');
 if(!c){
  const bytes=new Uint8Array(size*size*4);
  for(let i=0;i<size*size;i++){
   const x=(i%size+.5)*2/size-1,y=(Math.floor(i/size)+.5)*2/size-1;
   const r=Math.hypot(x,y);
   bytes.set([255,255,255,255*clamp(kind==='seal'?1-80*Math.abs(r-.81):1-(kind==='strand'?Math.abs(y):r))**2],4*i);
  }
  const tex=new T.DataTexture(bytes,size,size);tex.needsUpdate=true;return tex;
 }
 if(kind==='seal'){
  c.translate(256,256);c.strokeStyle='#fff';c.shadowColor='#fff';c.shadowBlur=6;
  const arc=(r,w,a=0,b=TAU)=>{c.lineWidth=w;c.beginPath();c.arc(0,0,r,a,b);c.stroke()};
  arc(199,2.4);arc(211,4);arc(162,2);arc(116,2.6);
  for(let i=0;i<32;i++){
   c.rotate(TAU/32);
   if(i%4===0)arc(146,4,.04,.67);
   c.beginPath();c.lineWidth=i%8===0?3:1.6;
   c.moveTo(-6,175);c.lineTo(0,188);c.lineTo(6,175);
   if(i%2===0){c.moveTo(-6,181);c.lineTo(6,181)}
   if(i%8===0){c.moveTo(-15,210);c.lineTo(0,246);c.lineTo(15,210)}
   c.stroke();
  }
 }else{
  const strip=kind==='strand';
  const g=strip?c.createLinearGradient(0,0,0,size):c.createRadialGradient(64,64,0,64,64,64);
  for(const [r,a] of [[0,1],[.09,.98],[.24,.45],[.55,.13],[1,0]]){
   g.addColorStop(strip?.5+.5*r:r,'rgba(255,255,255,'+a+')');
   if(strip&&r)g.addColorStop(.5-.5*r,'rgba(255,255,255,'+a+')');
  }
  c.fillStyle=g;c.fillRect(0,0,size,size);
 }
 return new T.CanvasTexture(canvas);
}

// A single dynamic mesh holds all tapered strands and velocity-aligned sparks.
class Strands{
 constructor(root,texture){
  const g=new T.BufferGeometry(),count=1024,indices=[],uv=[];
  this.positions=new T.BufferAttribute(new Float32Array(count*12),3).setUsage(T.DynamicDrawUsage);
  this.colors=new T.BufferAttribute(new Float32Array(count*16),4).setUsage(T.DynamicDrawUsage);
  for(let i=0;i<count*4;i+=4){
   indices.push(i,i+1,i+2,i+2,i+1,i+3);uv.push(0,0,0,1,1,0,1,1);
  }
  g.setIndex(indices);g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('position',this.positions);g.setAttribute('color',this.colors);
  const m=new T.MeshBasicMaterial({...additive,side:T.DoubleSide,map:texture,vertexColors:true});
  m.forceSinglePass=true;
  this.mesh=new T.Mesh(g,m);this.mesh.frustumCulled=false;root.add(this.mesh);
  this.eye=new V();this.axis=new V();this.side=new V();this.dir=new V();
 }
 begin(camera){this.n=0;this.eye.copy(camera.position)}
 line(a,b,width,color,opacity,end=width){
  if(opacity<=0)return;
  const s=this.side.crossVectors(this.axis.subVectors(b,a),this.dir.subVectors(this.eye,a));
  if(s.lengthSq()<1e-14)return;
  s.normalize();
  for(let j=0;j<4;j++){
   const p=j<2?a:b,k=(j<2?width:end)*(j%2?1:-1);
   this.positions.setXYZ(this.n,p.x+s.x*k,p.y+s.y*k,p.z+s.z*k);
   this.colors.setXYZW(this.n++,color[0],color[1],color[2],opacity);
  }
 }
 finish(){
  this.mesh.geometry.setDrawRange(0,this.n/4*6);
  this.positions.needsUpdate=this.colors.needsUpdate=true;
 }
}

// Use the same target volumes and ground sampling as the server. This returns
// a visual intersection only and never sends a hit or changes a target.
const relativeStart={},visualHit={};
export function segmentHit(a,b,targets,history){
 let first=Infinity;
 for(const m of targets){
  if(m.hp<=0||m.state==='Hidden')continue;
  const hit=trace(movingStart(a,m,history.get(m.id),relativeStart),b,m,visualHit);
  history.set(m.id,m);
  if(hit)first=Math.min(first,hit.t);
 }
 const steps=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)*6));
 for(let i=1;i<=steps;i++){
  const t=Math.min(first,i/steps);
  const x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t;
  if(a.y+(b.y-a.y)*t<floor((x+30)*20,(z+18)*20))return t;
  if(t===first)break;
 }
 return first;
}

export class ArcherPowerShotVFX{
 constructor(scene,camera){
  this.scene=scene;this.camera=camera;this.phase='idle';this.phaseTime=0;this.duration=0;
  this.history=new Map();this.shake=0;
  this.launch=new V();this.origin=new V();this.tip=new V();this.prev=new V();this.end=new V();this.dir=new V();
  this.a=new V();this.b=new V();this.c=new V();this.rot=new T.Quaternion();
  this.bowRot=new T.Quaternion();this.center=new V();this.nock=new V();
 }
 enter(phase,duration,time=0){
  this.phase=phase;this.phaseTime=Math.max(0,time);this.duration=Math.max(.001,duration);
 }
 triggerCharge({shot,bow,targets=[],local=true}){
  this.cancel();
  this.shot=shot;this.bow=bow;this.targets=targets;this.local=local;
  this.drawDuration=Math.max(.001,(shot.release-shot.start)/1000);
  this.root=new T.Group();this.root.name='ArcherPowerShotVFX';this.scene.add(this.root);
  this.maps=['seal','glow','strand'].map(mask);
  this.strands=new Strands(this.root,this.maps[2]);
  this.rings=[0xff7326,0xffcf66].map(color=>{
   const mat=new T.MeshBasicMaterial({...additive,map:this.maps[0],side:T.DoubleSide,color});
   mat.forceSinglePass=true;
   const ring=new T.Mesh(new T.PlaneGeometry(),mat);this.root.add(ring);return ring;
  });
  this.lights=Array.from({length:10},(_,i)=>{
   const sprite=new T.Sprite(new T.SpriteMaterial({...additive,map:this.maps[1],color:i===0?0xff460d:i===1?0xffb132:i===2?0xfffbe3:0x897973}));
   this.root.add(sprite);return sprite;
  });
  this.enter('charge',this.drawDuration*15/35);
  this.root.visible=false;this.update(0);
 }
 releaseShot({shot=this.shot}={}){
  if(!this.root||!['charge','draw'].includes(this.phase))return;
  this.shot=shot;this.launch.copy(this.tip);
  this.enter('release',.112);this.flightTime=0;
  this.path(shot);this.prev.copy(this.origin);
 }
 path(s){
  point(s,0,this.origin);point(s,1,this.end);
  this.dir.subVectors(this.end,this.origin);
  if(this.dir.lengthSq()<1e-10)this.dir.copy(forward);
  this.dir.normalize();this.rot.setFromUnitVectors(forward,this.dir);
  this.flightDuration=Math.max(.001,(s.until-s.release)/1000);
 }
 ring(i,p,q,r,turn,alpha){
  const mesh=this.rings[i];mesh.visible=true;mesh.position.copy(p);
  mesh.quaternion.copy(q);mesh.rotateZ(turn);mesh.scale.setScalar(r*2.4);
  mesh.material.opacity=alpha;
 }
 glow(i,p,size,opacity){
  const light=this.lights[i];light.visible=true;light.position.copy(p);
  light.scale.setScalar(size);light.material.opacity=opacity;
 }
 core(size,alpha){
  this.glow(0,this.tip,size*4,.58*alpha);
  this.glow(1,this.tip,size*1.7,.95*alpha);
  this.glow(2,this.tip,size,alpha);
 }
 chargePose(){
  const full=this.phase==='draw',f=clamp(this.phaseTime/this.duration);
  const u=full?(15+20*f)/35:f*15/35,t=u*this.drawDuration;
  const {a,b,c,center,bowRot,nock,tip,bow,strands}=this;
  if(bow?.visible&&bow.userData.draw&&bow.parent){
   bow.getWorldPosition(center);bow.getWorldQuaternion(bowRot);
   const shaft=bow.children.find(o=>o.isGroup);
   if(shaft)nock.copy(shaft.position);
   else nock.set(-.018,.045,-.156-.514*T.MathUtils.smoothstep(u,.26,.965));
  }else{
   this.path(this.shot);bowRot.copy(this.rot);center.copy(this.origin).addScaledVector(this.dir,.65);
   nock.set(-.018,.045,-.156-.514*u);
  }
  tip.copy(nock);tip.z+=.914;tip.applyQuaternion(bowRot).add(center);
  const radius=full?.34+.12*f:.72-.38*f;
  this.ring(0,center,bowRot,radius,t*5,.27+.56*u);
  this.ring(1,tip,bowRot,radius*(full?.6:.82),-t*7,.24+.56*u);
  this.core(.11+.22*u,.5+.5*u);
  for(let i=0;i<94;i++){
   const v=(i*.618034+t*2.3)%1,angle=i*1.957+v*5.6;
   const r=(1-v)*(.9-.31*u),z=(1-v)*.55;
   a.set(Math.cos(angle)*r,Math.sin(angle)*r,z).applyQuaternion(bowRot).add(tip);
   b.set(Math.cos(angle+.12)*r*.95,Math.sin(angle+.12)*r*.95,z-.015).applyQuaternion(bowRot).add(tip);
   strands.line(a,b,.012+i%4*.004,i%3?gold:fire,1.35*Math.sin(v*Math.PI),.002);
  }
  for(let j=0;j<3;j++){
   for(let i=0;i<=42;i++){
    const v=i/42,angle=t*11+j*TAU/3+v*6.6,r=radius*(1-v)*1.28;
    b.set(Math.cos(angle)*r,Math.sin(angle)*r,.31*(1-v)).applyQuaternion(bowRot).add(tip);
    if(i){
     const alpha=Math.sin(v*Math.PI);
     strands.line(a,b,.064,fire,.46*alpha);
     strands.line(a,b,.014,j===1?fire:gold,1.15*alpha);
    }
    a.copy(b);
   }
  }
  if(!full)return;
  for(let j=0;j<3;j++){
   for(let i=0;i<=36;i++){
    const v=i/36,theta=t*17+v*6+j*TAU/3,r=.135*Math.sin(v*Math.PI);
    b.set(r*Math.cos(theta),r*Math.sin(theta),v*(.27+.23*f)).applyQuaternion(bowRot).add(tip);
    if(i)strands.line(a,b,.026,j===1?gold:fire,.94*f,.019);
    a.copy(b);
   }
  }
  // Follow both recurved limbs and the two halves of the live string.
  for(const side of [-1,1]){
   for(let j=0;j<3;j++){
    for(let i=0;i<=36;i++){
     const v=i/36,angle=t*25+v*14+side*2+j*Math.PI;
     if(j===2)b.copy(nock).lerp(c.set(0,side*.735,-.156),v);
     else{
      const y=v*.735;
      const z=y<.21?.032*y/.21:y<.43?.032-.034*(y-.21)/.22:-.002-.154*T.MathUtils.smoothstep(y,.43,.69);
      b.set(.044*Math.cos(angle),side*y,z+.044*Math.sin(angle));
     }
     b.applyQuaternion(bowRot).add(center);
     if(i)strands.line(a,b,j===2?.012:.023,j?gold:fire,.9*clamp(f*4));
     a.copy(b);
    }
   }
  }
  strands.line(c.copy(nock).applyQuaternion(bowRot).add(center),tip,.046,hot,.91);
 }
 shock(){
  const u=clamp(this.phaseTime/this.duration),fade=1-u;
  this.ring(0,this.launch,this.rot,.22+.99*u,u*.68,fade);
  this.ring(1,this.launch,this.rot,.16+.69*u,-u,fade*.9);
  if(this.local)this.shake=fade*fade*.004;
  for(let i=0;i<25;i++){
   const angle=i*2.4,r=(.12+i%6*.038)*(.7+u);
   this.a.set(r*Math.cos(angle),r*Math.sin(angle),.1*u).applyQuaternion(this.rot).add(this.launch);
   this.b.copy(this.launch).addScaledVector(this.dir,.45+u*1.2);
   this.strands.line(this.a,this.b,.038,i%3?fire:gold,fade*.87,.004);
  }
 }
 trail(){
  const {a,b,c,tip,rot,strands,dir}=this;
  const length=Math.min(3.65,this.origin.distanceTo(tip));
  if(length<.001)return;
  this.core(.215,1);
  a.copy(tip).addScaledVector(dir,-length);
  strands.line(a,tip,.015,fire,.76,.19);
  strands.line(a,tip,.004,hot,1,.038);
  for(let j=0;j<2;j++){
   for(let i=0;i<=72;i++){
    const t=i/72,d=length*t,angle=d*5.15+j*Math.PI-this.flightTime*19;
    const r=.19*Math.sin(Math.PI*t)**.65;
    b.set(Math.cos(angle)*r,Math.sin(angle)*r,-d).applyQuaternion(rot).add(tip);
    if(i){
     strands.line(a,b,.105,fire,.81*(1-t*t));
     strands.line(a,b,.03,j?gold:hot,1-t*t);
     c.set(Math.cos(angle+.29)*r*1.12,Math.sin(angle+.29)*r*1.12,-d).applyQuaternion(rot).add(tip);
     strands.line(c,b,.012,fire,.48*(1-t));
    }
    a.copy(b);
   }
  }
  for(let i=0;i<5;i++){
   const ang=i*TAU/5;
   a.set(Math.cos(ang)*.084,Math.sin(ang)*.084,-.29).applyQuaternion(rot).add(tip);
   strands.line(a,tip,.04,gold,1,.006);
  }
  for(let i=0;i<48;i++){
   const t=(i*.618034+this.flightTime*8)%1,r=Math.sqrt(t)*(.12+i%7*.05);
   a.set(Math.cos(i*1.711)*r,Math.sin(i*1.711)*r,-length*t).applyQuaternion(rot).add(tip);
   c.copy(a).addScaledVector(dir,-.05-i%5*.027);
   strands.line(a,c,.021,i%3?gold:fire,1.25*(1-t*t),.002);
  }
 }
 impact(){
  const u=this.phaseTime/this.duration,fade=1-u;
  this.core(.72*fade,clamp(1-3.5*u));
  this.ring(0,this.tip,this.rot,.14+1.17*Math.sqrt(u),u,.84*clamp(1-u*3));
  for(let i=0;i<7;i++){
   const r=(.1+.32*u),angle=i*2.4;
   this.a.set(r*Math.cos(angle),r*Math.sin(angle)+u*.55,-.16+.42*Math.sin(angle*4)).applyQuaternion(this.rot).add(this.tip);
   this.glow(i+3,this.a,.35+u*1.07,.44*Math.sin(Math.PI*u));
  }
  for(let i=0;i<76;i++){
   const angle=i*2.4,speed=.42+(i%13)/11;
   this.c.set(Math.cos(angle),Math.sin(angle),-1.1+(i%11)*.16).normalize().multiplyScalar(speed);
   const t=1-.91*fade**3;
   this.a.copy(this.tip).addScaledVector(this.c,t);this.a.y-=u*u*.75;
   this.b.copy(this.a).addScaledVector(this.c,-.24*fade);this.b.y+=.07*u;
   this.strands.line(this.a,this.b,.052,fire,fade*.41,.002);
   this.strands.line(this.a,this.b,.024,i%5===0?hot:i%2?gold:fire,1.42*fade,.002);
  }
 }
 update(dt){
  if(!this.root)return;
  this.root.visible=true;dt=Math.max(0,dt);
  this.phaseTime+=dt;this.shake=0;
  for(const obj of this.root.children)obj.visible=false;
  this.strands.mesh.visible=true;this.strands.begin(this.camera);
  if(this.phase==='charge'&&this.phaseTime>=this.duration){
   this.enter('draw',this.drawDuration*20/35,this.phaseTime-this.duration);
  }
  if(this.phase==='draw'&&this.phaseTime>=this.duration){
   const over=this.phaseTime-this.duration;
   this.chargePose();this.releaseShot();this.strands.begin(this.camera);
   for(const obj of this.rings)obj.visible=false;this.phaseTime=over;dt=over;
  }
  if(this.phase==='charge'||this.phase==='draw')this.chargePose();
  if(this.phase==='release'||this.phase==='flight'){
   this.flightTime+=dt;
   this.path(this.shot);
   const f=clamp(this.flightTime/this.flightDuration);
   this.tip.lerpVectors(this.origin,this.end,f);
   const hit=segmentHit(this.prev,this.tip,this.targets,this.history);
   if(hit!==Infinity||this.confirmedEnd){
    if(hit!==Infinity)this.tip.lerpVectors(this.prev,this.tip,hit);
    this.enter('impact',.46);
   }else if(f>=1){this.dispose();return}
   else{
    if(this.phase==='release'&&this.phaseTime>=this.duration){
     this.enter('flight',this.flightDuration-this.duration,this.phaseTime-this.duration);
    }
    if(this.phase==='release')this.shock();
    this.trail();this.prev.copy(this.tip);
   }
  }
  if(this.phase==='impact'){
   if(this.phaseTime>=this.duration){this.dispose();return}
   this.impact();
  }
  this.strands.finish();
 }
 cancel(){this.dispose()}
 dispose(){
  if(this.root){
   this.root.removeFromParent();
   for(const obj of this.root.children){
    if(obj.isMesh)obj.geometry.dispose();
    obj.material.dispose();
   }
   for(const tex of this.maps)tex.dispose();
   this.root.clear();
  }
  this.root=this.rings=this.strands=this.lights=this.maps=this.bow=this.shot=this.targets=null;
  this.history.clear();this.shake=0;this.confirmedEnd=false;
  this.enter('idle',1);
 }
}

// Read-only adapter for accepted Q shots. The server can retarget the arrow on release.
export class PowerShotLayer{
 constructor(){
  this.active=new Map();this.seen=new WeakMap();
 }
 sync(view){
  this.restore();
  const {snapshot,actors}=view;
  if(!snapshot){this.dispose();return}

  for(const owner of actors.players){
   const e=owner.src.effect;
   if(owner.src.cls!=='ranger'||!e?.projectile||!e.skill||e.kind!=='ranger'||this.seen.get(owner)===e.start)continue;
   if(!actors.arrows.some(s=>s.skill&&s.start===e.start&&s.fromX===e.fromX&&s.fromY===e.fromY))continue;
   this.seen.set(owner,e.start);
   const fx=new ArcherPowerShotVFX(view.scene,view.view);
   fx.triggerCharge({shot:e,bow:owner.bow,local:owner.local,targets:snapshot.mobs});
   this.active.set(fx,{owner,start:e.start,last:e.start});
  }
 }
 update(view){
  this.restore();
  if(!this.active.size)return;
  const {snapshot,actors}=view;
  const now=snapshot.serverNow+performance.now()-view.receivedAt;
  for(const [fx,entry] of this.active){
   const {owner,start}=entry;
   const current=owner.src.effect;
   const arrow=actors.arrows.find(s=>s.skill&&s.start===start&&
    (current?.start===start?s.fromX===current.fromX&&s.fromY===current.fromY:
     s.fromX===fx.shot.fromX&&s.fromY===fx.shot.fromY));
   if(!actors.players.includes(owner)||(!arrow&&snapshot.serverNow<fx.shot.release)){
    fx.cancel();this.active.delete(fx);continue;
   }
   if(arrow)fx.shot=arrow;
   else if(current?.start===start&&current.projectile)fx.shot=current;
   fx.bow=owner.bow;fx.targets=snapshot.mobs;
   fx.confirmedEnd=!arrow&&snapshot.serverNow>=fx.shot.release&&snapshot.serverNow<fx.shot.until;
   const delta=Math.max(0,(now-entry.last)*.001);
   entry.last=Math.max(entry.last,now);
   fx.update(delta);
   if(!fx.root){this.active.delete(fx);continue}
   if(fx.shake){
    // Offset only the rendered projection, never yaw, pitch, position or aiming.
    const m=view.view.projectionMatrix.elements;
    this.projection=m;this.x=m[8];this.y=m[9];
    m[8]+=fx.shake*Math.cos(fx.phaseTime*224);
    m[9]+=fx.shake*Math.sin(fx.phaseTime*281);
   }
  }
 }
 restore(){
  if(this.projection){
   this.projection[8]=this.x;this.projection[9]=this.y;this.projection=null;
  }
 }
 dispose(){
  this.restore();
  for(const fx of this.active.keys())fx.dispose();
  this.active.clear();
 }
}
