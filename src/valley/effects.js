import {isInsect} from './ballistics.js';
import {trace,point} from './ballistics.js';
const start={},end={},contact={};
import {writeInstance,flushInstances} from './frame-budget.js';
import {arrow} from './archery.js';
import * as T from 'three';
import {landHeight,clamp} from './world-geometry.js';

const colors=new Map();
for(const hex of [0x72ffff,0xff8a38,0xffffac,0xef8876,0x7acafa,0x80dcd6,0xc49aff,0xa4df91,0xf2cd83,0x80d6f1,0xf0d392])
 colors.set(hex,new T.Color(hex));

export class Effects{
 constructor(scene){
  this.pool=[];this.scene=scene;this.capacity=0;
  this.mat=new T.MeshLambertMaterial({side:T.DoubleSide});
  this.ball=new T.SphereGeometry(1,8,6);
  this.cone=new T.ConeGeometry(1,.2,4).translate(0,.1,0);
  this.strip=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  this.matrix=new T.Matrix4();
  this.primeTrail=true;
  this.reserve(1);
 }
 reserve(n){
  if(this.capacity>=n)return;
  this.release();
  this.capacity=2**Math.ceil(Math.log2(n));
  this.batches=[this.ball,this.cone,this.strip].map((geo,i)=>{
   const m=new T.InstancedMesh(geo,this.mat,this.capacity*(i===0?8:i===1?18:40));
   m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);
   m.setColorAt(0,colors.get(0xffffac));m.count=0;this.scene.add(m);return m;
  });
 }
 release(){
  if(this.batches)for(const m of this.batches){this.scene.remove(m);m.dispose()}
 }
 dispose(){for(const a of this.pool){this.scene.remove(a);a.traverse(m=>{if(m.isMesh){m.geometry.dispose();m.material.dispose()}})}this.release();this.ball.dispose();this.cone.dispose();this.strip.dispose();this.mat.dispose()}
 begin(){for(let i=0;i<3;i++)this.batches[i].count=0}
 end(){
  // Compile the instanced trail with the real scene lighting on the first
  // render. A strip with no area produces no fragments or visible flash.
  if(this.primeTrail){
   this.primeTrail=false;
   if(!this.batches[2].count)this.put(2,0,0,0,0,1,0,0xf0d392);
  }
  for(let i=0;i<3;i++){
   flushInstances(this.batches[i]);
  }
 }
 put(i,x,y,z,w,h,d,color,yaw=0,slope=0){
  const m=this.batches[i],a=this.matrix.makeRotationY(yaw);
  a.elements[0]*=w;a.elements[2]*=w;a.elements[5]=h;
  a.elements[8]*=d;a.elements[10]*=d;a.elements[9]=slope;
  const index=m.count++,rgb=colors.get(color),data=m.instanceColor.array,offset=index*3;
  writeInstance(m,index,a.setPosition(x,y,z));
  if(data[offset]!==Math.fround(rgb.r)||data[offset+1]!==Math.fround(rgb.g)||data[offset+2]!==Math.fround(rgb.b)){
   m.setColorAt(index,rgb);m.colorDirty=true;
  }
 }
 fly(shots,clock,targets,serverNow){
  let count=0;
  for(const s of shots){
   if(clock<s.release||clock>=s.until)continue;
   // Only extrapolate the portion not yet confirmed by the server.
   // Never predict or send damage from this visual pass.
   if(targets&&Number.isFinite(serverNow)){
    if(s.visualImpact)continue;
    const duration=s.until-s.release;
    const from=s.visualProgress??Math.max(0,(serverNow-s.release)/duration);
    const to=(clock-s.release)/duration;
    if(to>from){
     point(s,from,start);point(s,to,end);
     for(let i=0;i<targets.length;i++){
      const target=targets[i];
      if((isInsect(target)||target.kind==='tarcit'||target.kind==='kangal')&&target.hp>0&&trace(start,end,target,contact)){
       s.visualImpact=true;break;
      }
     }
     s.visualProgress=to;
    }
    if(s.visualImpact)continue;
   }
   let model=this.pool[count++];
   if(!model){model=arrow();this.scene.add(model);this.pool.push(model)}
   const t=(clock-s.release)/(s.until-s.release);
   const x=s.fromX/20-30,z=s.fromY/20-18,dx=(s.x-s.fromX)/20,dz=(s.y-s.fromY)/20;
   const y=s.fromH,dy=s.h-y;
   const distance=Math.hypot(dx,dz)||.001;
   model.visible=true;
   model.rotation.set(-Math.atan2(dy,distance),Math.atan2(dx,dz),0,'YXZ');
   model.scale.setScalar(s.skill?1.2:1);
   model.position.set(x+dx*t,y+dy*t,z+dz*t);
   model.translateZ(-.91*model.scale.z);
  }
  for(;count<this.pool.length;count++)this.pool[count].visible=false;
 }
 draw(e,now){
  if(!e||e.until<=now)return;
  const start=e.start||e.until-700,t=clamp((now-start)/(e.until-start),0,1);
  const x=e.x/20-30,z=e.y/20-18,y=landHeight(x,z),dx=(e.x-e.fromX)/20,dz=(e.y-e.fromY)/20;
  if(e.blade){
   const facing=Math.atan2(dx,dz),reach=e.skill?1.7:1.1;
   for(let i=0;i<11;i++){
    const a=facing+(t-.5)*2.7-i*.065;
    this.put(2,x-dx+Math.sin(a)*reach,y+1.34-.54*t+i*.012,z-dz+Math.cos(a)*reach,
     .16,1,(1-t)*.12,e.skill?0xf0d392:0x80d6f1,a,.07);
   }
   return;
  }
  if(e.kind==='dodge'||e.kind==='dash'){
   const len=Math.hypot(dx,dz)||1,angle=Math.atan2(dx,dz);
   for(let j=-2;j<=2;j++)for(let i=0;i<8;i++){
    const u=(i+.5)/8,k=(1-u)*(1-t*.7),off=j*.12*k;
    this.put(2,x-dx*(1-u)-dz/len*off,y+.35+Math.abs(j)*.19+Math.sin(u*Math.PI)*.22,
     z-dz*(1-u)+dx/len*off,.07*k,1,len/8,j%2?0x80d6f1:0xf0d392,angle,.086*Math.cos(u*Math.PI));
   }
   return;
  }
  const col=e.kind==='healthPotion'?0xef8876:e.kind==='manaPotion'?0x7acafa:e.kind==='mystic'?0x80dcd6:
   e.kind==='arcanist'?0xc49aff:e.kind==='ranger'?0xa4df91:0xf2cd83;
  const radius=.3+t*(e.skill?2.1:1);
  for(let i=0;i<24;i++){
   const a=i*Math.PI/12;
   this.put(2,x+Math.sin(a)*(radius+.03),y+.08,z+Math.cos(a)*(radius+.03),.27*(radius+.03),1,.06,col,a);
  }
  for(let i=0;i<(e.skill?18:8);i++){
   const a=i*2.399+t*2,r=radius*(.3+i%5/7),w=.07*(1-t)+.015;
   this.put(1,x+Math.cos(a)*r,y+.2+(1-t)*(i%4*.38)+t*.7,z+Math.sin(a)*r,w,1,w,col);
  }
  if(e.skill&&e.fromX!=null)for(let i=0;i<8;i++){
   const u=(i/8+t)%1;
   this.put(0,x-dx*(1-u),y+.9+Math.sin(u*Math.PI)*.6,z-dz*(1-u),.11,.11,.11,col);
  }
 }
}

