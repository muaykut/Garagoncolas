import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import fs from 'node:fs';
import {wolfMotion} from '../src/valley/wolf-motion.js';
import {Actors} from '../src/valley/actors.js';
import {wear} from '../src/valley/weapons.js';
import {palmWorld} from '../src/valley/grip.js';
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:2048,height:2048});
const src=fs.readFileSync(new URL('../public/assets/models/wolfmark.glb',import.meta.url));
const {scene:obj,animations}=await new GLTFLoader().parseAsync(src.buffer.slice(src.byteOffset,src.byteOffset+src.length),'');
const V=T.Vector3,scene=new T.Scene(),bones=[];
obj.traverse(o=>{if(o.isBone)bones.push(o)});obj.animations=animations;
const model={obj,bones,locomotion:wolfMotion(obj,bones),offset:[0,0,0]};scene.add(obj);
const me={id:1,x:360,y:360,cls:'ranger',weapon:'ranger_bow',offhand:'ranger_dagger'};
wear(obj,me.weapon,me.offhand);
const q={src:me,model,mesh:{},a:-12,b:0,x:360,y:360,h:0,walk:false,local:true,travel:0,angle:0,bow:obj.getObjectByName('L_Hand').getObjectByName('grip'),knife:obj.getObjectByName('R_Hand').getObjectByName('grip')};
const actors={scene,pose:{}},view={yaw:-Math.PI,effects:{draw(){}},snapshot:{}};
let now=0;
import assert from 'node:assert/strict';
const start=1e6;
function frame(t){
 now+=1000/60;
 view.snapshot.serverNow=start+t;
 view.receivedAt=performance.now();
 Actors.prototype.player.call(actors,q,view,now,start+t);
 obj.updateMatrixWorld(true);
}
const close=(a,b,tol=.001)=>assert.ok(a.distanceTo(b)<tol,'gap '+a.distanceTo(b));
const rod={x:360,y:460,castTime:start,land:start+720,biteTime:start+2400,reel:start+3750};
me.cast=rod;
for(let t=0;t<4500;t+=20){
 if(t>=4000)rod.result={at:start+4000};
 frame(t);
 const {hand,dir,line,rod:shaft}=q.rig;
 close(palmWorld(obj,'R'),hand);
 close(palmWorld(obj,'L'),hand.clone().addScaledVector(dir,.205));
 close(shaft.localToWorld(new V(0,.5,0)),new V().fromBufferAttribute(line.geometry.attributes.position,0));
}
me.cast=null;
me.effect={start,release:start+480,fromX:360,fromY:360,x:360,y:530,fromH:1.59,h:1.59,kind:'ranger',projectile:true,until:start+1000};
for(let t=0;t<780;t+=5){
 frame(t);
 close(palmWorld(obj,'L'),q.bow.getWorldPosition(new V()));
 if(t>=144&&t<480){
  const draw=T.MathUtils.smoothstep(t/480,.26,.965);
  close(palmWorld(obj,'R'),q.bow.localToWorld(new V(-.018,.045,-.156-.514*draw)),.002);
 }
}
me.effect=null;me.work={chopping:true,x:360,y:400};
for(let i=0;i<60;i++){
 frame(i*16);
 close(palmWorld(obj,'L'),model.axe.localToWorld(new V(0,-.206,0)));
}
me.work=null;q.walk=true;
for(const speed of [2,5]){
 view.sprinting=speed===5;
 q.travel=speed/60;
 let contacts=0,last;
 for(let i=0;i<90;i++){
  q.b+=q.travel;frame(i*16);
  const foot=obj.getObjectByName('L_Foot').localToWorld(new V(0,-.11,0));
  if(i>20&&foot.y<.001&&last.y<.001){
   close(foot,last,.002);contacts++;
  }
  last=foot;
 }
 assert.ok(contacts>8);
}
for(const angle of [1.57,3.14,-1.57,0]){
 q.travelAngle=q.angle=angle;
 for(let i=0;i<30;i++)frame(i*16);
 assert.ok(obj.getWorldDirection(new V()).dot(new V(Math.sin(angle),0,Math.cos(angle)))>.999);
}
// A late position correction after key-up must not turn the player around.
for(const speed of [2,5]){
 view.sprinting=speed===5;
 for(const [x,y] of [[1,0],[-1,0],[0,1],[0,-1]]){
  const smooth=(px,py,input)=>{
   Actors.prototype.smooth.call(actors,q,px,py,.26,start,input);
   frame(0);
  };
  for(let i=0;i<32;i++)smooth(q.x+x*speed,q.y+y*speed,{x,y});
  const forward=new V(x,0,y);
  assert.ok(obj.getWorldDirection(new V()).dot(forward)>.999);
  const px=q.x-5*x,py=q.y-5*y;
  for(let i=0;i<32;i++){
   smooth(px,py,{x:0,y:0});
   assert.ok(obj.getWorldDirection(new V()).dot(forward)>.999,'reversed after key-up');
  }
  assert.equal(model.locomotion.state,'idle');
  assert.ok(Math.hypot(q.x-px,q.y-py)<.001);
 }
}

console.log('Wolfmark movement and grip checks passed');

q.walk=false;q.travel=0;q.x=360;q.y=360;q.a=-12;q.b=0;
me.cast=me.effect=null;
for(const mode of ['wood','mine','skin']){
 const chopping=mode!=='skin',mining=mode==='mine';
 let min=Infinity,max=-Infinity,low=Infinity,high=-Infinity,bursts=0,visible=false;
 const duration=chopping?3200:2000;
 for(let i=0;i<duration*.06;i++){
  me.work={chopping,mining,duration,x:360,y:chopping?384:377,progress:i/(duration*.06)};
  frame(i*1000/60);
  const fx=scene.children.find(o=>o.isPoints);
  if(fx?.visible&&!visible)bursts++;
  visible=!!fx?.visible;
  if(i<24)continue;
  const tip=obj.worldToLocal((chopping?model.axe:q.knife).localToWorld(new V(0,chopping?.57:.393,chopping?.24:0)));
  min=Math.min(min,tip.x);max=Math.max(max,tip.x);
  low=Math.min(low,tip.y);high=Math.max(high,tip.y);
  if(chopping)close(palmWorld(obj,'L'),model.axe.localToWorld(new V(0,-.206,0)));
  else assert.ok(obj.getObjectByName('Hips').position.y<.55);
 }
 console.log({chopping,min,max,low,high,bursts});
 assert.equal(bursts,mining?5:chopping?4:3);
 if(mining)assert.ok(high-low>.6);
 else if(chopping){assert.ok(max-min>.85);assert.ok(high-low>.25&&high-low<.7)}
 else assert.ok(max-min>.04&&max-min<.35);
 me.work=null;
 for(let i=0;i<26;i++)frame(duration+i*17);
 assert.ok(!model.axe.visible&&q.bow.visible);
}

q.tools.dispose();model.locomotion.dispose();q.rig.dispose();

const head=model.axe.getObjectByName('Forged head');
const surface=head.material[0];
assert.ok(surface.isMeshStandardMaterial&&surface.map&&surface.bumpMap&&surface.roughnessMap);
assert.equal(surface.map.colorSpace,T.SRGBColorSpace);
assert.equal(surface.bumpMap.colorSpace,T.NoColorSpace);
const tip=new V(0,.57,.24),pos=head.geometry.attributes.position;
let gap=Infinity;
for(let i=0;i<pos.count;i++)gap=Math.min(gap,new V().fromBufferAttribute(pos,i).distanceTo(tip));
assert.ok(gap<.001,'blade must meet chip emitter');
const haft=model.axe.getObjectByName('Ash haft');
haft.geometry.computeBoundingBox();
assert.ok(haft.geometry.boundingBox.min.y<-.25);
