import * as T from 'three';
import {createSpirit} from './kangal-spirit.js';
import {elevation} from '../valley/path.js';

const smooth=T.MathUtils.smoothstep;
const endTime=7.6;

// Only this instance is reshaped. Fold the extended rush legs under the
// shoulders and haunches and remove the gallop weights before first upload.
function guardian(group){
 const spirit=createSpirit(group);
 const {geometry:geo,material}=spirit.root.children[0];
 // Emphasise the guardian's contour against the sunlit arena.
 material.fragmentShader=material.fragmentShader.replace('#include <colorspace_fragment>',
   'gl_FragColor.a += fade * (.46*edge+.04);\n #include <colorspace_fragment>');
 const {position:p,trait}=geo.attributes;
 for(let i=0;i<p.count;i++){
  const limb=trait.getY(i);
  if(!limb)continue;
  const front=Math.abs(limb)<1.5,y=p.getY(i),z=p.getZ(i);
  const weight=1-smooth(y,.8,2.5);
  const line=front?1.32:-1.76;
  const toe=front?3.1:-3.42;
  const anchor=front?1.24:-1.78;
  const bend=front?1-smooth(y,.65,1.94):1-smooth(y,.35,1.98);
  const depth=z-Math.sign(limb)*.207*weight;
  p.setXYZ(i,p.getX(i),y-(front?.29:0)*weight,
    depth+(anchor-line)*weight-(toe-line)*bend+.09*Math.sign(limb)*weight);
  trait.setY(i,0);
 }
 geo.computeVertexNormals();geo.computeBoundingSphere();
 spirit.root.scale.setScalar(.44);
 return spirit;
}

function particles(group){
 const count=288,seed=new Float32Array(count*3);
 let state=722;
 for(let i=0;i<seed.length;i++){
  state=(Math.imul(state,1664525)+1013904223)>>>0;
  seed[i]=state/4294967296;
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.BufferAttribute(seed,3));
 const clock={value:0},blade={value:new T.Vector3()};
 const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  uniforms:{age:clock,blade},
  vertexShader:`
   uniform float age;
   uniform vec3 blade;
   varying vec3 tint;
   varying float alpha;
   varying float haze;
   void main(){
    vec3 r=position;
    float angle=r.x*6.2831853;
    vec3 dir=vec3(cos(angle),0.,sin(angle));
    float life,sz;
    vec3 p;
    haze=0.;
    tint=mix(vec3(1.,.37,.035),vec3(1.,.94,.64),r.y);
    if(r.z<.41){
     float t=age-r.y*.18;
     life=t/(.5+r.y*.66);
     p=vec3(0.,2.37,.21)+dir*(.08+t*(1.+r.z*6.));
     p.y+=t*(5.*r.y-1.)-3.8*t*t;
     sz=3.+r.z*10.;
    }else if(r.z<.63){
     float t=age-2.03-r.y*.24;
     life=t/.81;
     p=blade+dir*t*(1.+r.y*1.7);
     p.y+=.035+max(0.,t*(r.z*6.-5.8*t));
     sz=4.+r.x*4.;
    }else if(r.z<.78){
     life=(age-2.02-1.28*r.y)/1.52;
     p=blade+dir*(.05+.26*life)+vec3(.16*sin(6.*life+angle),life*1.54,0.);
     haze=1.;tint=vec3(.56,.52,.43);sz=64.+125.*life;
    }else{
     life=(age-3.86-r.y*1.9)/1.85;
     p=vec3(-.48,.16,-.28)+dir*(.25+1.1*r.y+.14*sin(8.*life+angle));
     p.y+=life*(2.+r.x*2.8);
     sz=3.+r.z*3.;
    }
    alpha=life<0.||life>1.?0.:(1.-life)*smoothstep(0.,.06,life);
    if(haze>.5)alpha*=.14;
    vec4 mv=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*mv;
    gl_PointSize=clamp(sz*6./max(1.,-mv.z),1.,180.);
   }`,
  fragmentShader:`
   varying vec3 tint;
   varying float alpha,haze;
   void main(){
    vec2 q=gl_PointCoord*2.-1.;
    float r=dot(q,q);
    float mask=mix(exp(-r*5.)+.23*exp(-r*2.),pow(max(0.,1.-r),3.),haze);
    gl_FragColor=vec4(tint,alpha*mask);
    #include <colorspace_fragment>
   }`
 });
 const points=new T.Points(geometry,material);
 points.frustumCulled=false;group.add(points);
 return {clock,blade,dispose(){geometry.dispose();material.dispose()}};
}

function radiance(group){
 const geometry=new T.PlaneGeometry(1,1);
 const material=new T.ShaderMaterial({
  uniforms:{power:{value:0}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`varying vec2 v;
  void main(){
   v=uv*2.-1.;
   vec4 pos=modelViewMatrix*vec4(0.,0.,0.,1.);
   pos.xy+=position.xy*vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));
   gl_Position=projectionMatrix*pos;
  }`,
  fragmentShader:`varying vec2 v;
  uniform float power;
  void main(){
   float r=length(v);
   float ray=pow(abs(cos(atan(v.y,v.x)*5.+.31)),32.);
   float a=(exp(-r*4.8)+.54*ray*exp(-r*3.1))*(1.-smoothstep(.65,1.,r));
   gl_FragColor=vec4(1.,.69,.22,power*a);
   #include <colorspace_fragment>
  }`
 });
 const mesh=new T.Mesh(geometry,material);group.add(mesh);
 return {mesh,power:material.uniforms.power,dispose(){geometry.dispose();material.dispose()}};
}

export class TarcitDeathSequence {
 constructor(){this.isDead=false;this.time=0;this.event=null}
 startDeath({king,event}){
  if(this.isDead&&this.event===event.at)return;
  this.reset();
  this.king=king;this.event=event.at;this.isDead=true;
  king.root.position.set(event.x,elevation(event.x,event.z),event.z);
  king.root.rotation.y=event.angle;
  this.pose=createFallPose(king);
  const group=this.group=new T.Group();
  group.name='Tarcit - Sacred Ascension';king.root.add(group);
  this.spirit=guardian(group);
  this.fx=particles(group);
  this.light=radiance(group);
  // Local action drives the procedural pose; never run a mixer on the live rig.
  const proxy=this.proxy=new T.Object3D();
  this.mixer=new T.AnimationMixer(proxy);
  const track=new T.NumberKeyframeTrack('.position[x]',[0,4],[0,4]);
  const clip=new T.AnimationClip('Fallen Sovereign',4,[track]);
  this.action=this.mixer.clipAction(clip);
  this.action.setLoop(T.LoopOnce,1);this.action.clampWhenFinished=true;this.action.play();
  this.update(0);
 }
 update(dt){
  if(!this.isDead||!this.group||!Number.isFinite(dt))return;
  const previous=this.time,t=this.time=Math.min(endTime,previous+Math.max(0,dt));
  const lids=this.king.root.userData.tarcitLids;
  if(lids)lids.value=smooth(t,.12,.45);
  if(previous<4){
   this.mixer.update(t-previous);
   this.pose.sample(this.proxy.position.x);
  }
  const weapon=this.king.sword.getObjectByName('Greatsword');
  if(weapon?.material){
   if(!this.weapon){this.weapon=weapon.material;this.baseGlow=this.weapon.emissiveIntensity}
   this.weapon.emissiveIntensity=this.baseGlow*(1-smooth(t,2.5,4));
  }
  if(t>=endTime){this.release();return}
  const rise=smooth(t,4,5.45),up=smooth(t,5.5,endTime);
  const alpha=smooth(t,4,4.86)*(1-smooth(t,5.65,endTime));
  const dog=this.spirit.root;
  dog.position.set(-.42-.18*rise,.08+.34*rise+1.92*up,-.52);
  dog.rotation.set(-.23*up,-1.12+.23*up,0,'YXZ');
  this.spirit.pose(t,alpha*1.52);
  this.fx.clock.value=t;
  const blade=this.fx.blade.value;
  blade.set(0,-1,0).applyQuaternion(this.king.sword.quaternion);
  blade.multiplyScalar(this.king.sword.position.y/Math.max(.5,-blade.y)).add(this.king.sword.position);
  blade.y=.025;
  const {mesh,power}=this.light;
  if(t<1.2){
   mesh.position.set(0,2.36,.36);mesh.scale.set(3.8,3.8,1);
   power.value=3.2*Math.exp(-5.4*t);
  }else if(t<4){
   mesh.position.copy(blade);mesh.position.y=.09;mesh.scale.set(2,2,1);
   power.value=2.7*Math.exp(-6*Math.abs(t-2.1));
  }else{
   mesh.position.copy(dog.position);mesh.position.y+=1.1;
   mesh.scale.set(4.8,4.8,1);power.value=.55*alpha;
  }
 }
 release(){
  if(!this.group)return;
  this.spirit.dispose();this.fx.dispose();this.light.dispose();
  this.group.removeFromParent();this.group.clear();
  this.mixer.stopAllAction();this.mixer.uncacheRoot(this.proxy);
  this.group=this.spirit=this.fx=this.light=this.mixer=this.action=this.proxy=null;
 }
 reset(){
  this.release();
  if(this.weapon)this.weapon.emissiveIntensity=this.baseGlow;
  const lids=this.king?.root.userData.tarcitLids;
  if(lids)lids.value=0;
  this.pose?.restore();
  this.pose=this.king=this.weapon=null;
  this.isDead=false;this.time=0;this.event=null;
 }
 dispose(){this.reset()}
}

function createFallPose(king) {
  const root = king.root ?? king;
  const spine = root.getObjectByName('Spine'), head = spine.getObjectByName('Head');
  const cape = spine.getObjectByName('Mantle'), sword = root.getObjectByName('Runic greatsword');
  const sides = [-1, 1].map((s, i) => ({
    s, joints: ['Upper arm', 'Vambrace', 'Gauntlet', 'Cuisses', 'Greaves', 'Sabatons']
      .map(name => root.children.filter(o => o.name === name)[i])
  }));
  const saved = [spine, head, cape, sword, ...sides.flatMap(a => a.joints)].map(o =>
    ({o, p:o.position.clone(), q:o.quaternion.clone(), scale:o.scale.clone()}));
  const vectors=Array.from({length:32},()=>new T.Vector3());
  const rotations=Array.from({length:8},()=>new T.Quaternion());
  let vi=0,qi=0;
  const euler=new T.Euler();
  const v=(x,y,z)=>vectors[vi++].set(x,y,z);
  const rot=(x,y,z)=>rotations[qi++].setFromEuler(euler.set(x,y,z));
  const down=new T.Vector3(0,-1,0),axis=new T.Vector3(),segment=new T.Vector3();
  function chain(a,b,start,end,pole,length) {
    axis.subVectors(end,start);
    const d = Math.max(.0001,axis.length());
    axis.divideScalar(d);
    pole.addScaledVector(axis,-pole.dot(axis)).normalize();
    a.position.copy(start);
    b.position.copy(start).addScaledVector(axis,d*.5)
      .addScaledVector(pole,Math.sqrt(Math.max(0,length*length-d*d*.25)));
    a.quaternion.setFromUnitVectors(down,segment.subVectors(b.position,start).normalize());
    b.quaternion.setFromUnitVectors(down,segment.subVectors(end,b.position).normalize());
    a.scale.y = b.scale.y = Math.max(1,d/(2*length));
  }
  function restore() {
    for (const {o,p,q,scale} of saved) {
      o.position.copy(p); o.quaternion.copy(q); o.scale.copy(scale);
    }
  }
  function sample(t) {
    vi=qi=0;restore();
    if (t <= 0) return;
    const ease = (a,b) => T.MathUtils.smoothstep(t,a,b);
    const blend = ease(0,.32), recoil = 1-ease(.36,1.2);
    const kneel = ease(1.2,2.29), plant = ease(1.85,2.25);
    const slump = ease(2.5,3.1), fall = ease(2.95,3.83);
    const settle = Math.sin(Math.PI*ease(3.83,4));
    spine.position.set(-.08*recoil-.17*slump,1.68-.81*kneel-.24*slump,-.12*recoil-.09*kneel)
      .lerp(v(.06,.32+.035*settle,.06),fall);
    spine.quaternion.copy(rot(-.39*recoil+.34*kneel+.57*slump,.1*recoil,-.09*recoil+.38*slump))
      .slerp(rot(-Math.PI/2,0,Math.PI/2),fall);
    head.rotation.set(-.4*recoil+.35*kneel-.29*fall,-.28*fall,.08*slump);
    cape.rotation.set(.13+.39*recoil+.39*kneel-.54*fall,0,-.08*recoil);
    sword.position.set(.13+.84*kneel,2.02+.21*kneel-.42*plant,.81+.035*kneel);
    sword.rotation.set(-.87*recoil-.28*(1-plant)-.115*plant,-.72*recoil,0);
    for (const {s,joints:[upper,arm,hand,thigh,calf,foot]} of sides) {
      const hip = v(s*.209,0,0).applyQuaternion(rot(0,Math.PI*.5*fall,0)).add(spine.position);
      foot.position.set(s*.356,.166,s*.123)
        .lerp(s<0 ? v(-.39,.19,-.76) : v(.39,.166,.68),kneel)
        .lerp(v(1.61,.165,.06-s*.37),fall);
      foot.rotation.set(s<0 ? 1.01*kneel : 0,s*.19,0);
      foot.quaternion.slerp(rot(-Math.PI/2,s*.21,Math.PI/2),fall);
      chain(thigh,calf,hip,foot.position,v(s*.2,.02,1).lerp(v(0,1,-s*.25),fall),.792);
      const shoulder = v(s*.449,.651,0).applyQuaternion(spine.quaternion).add(spine.position);
      const release = s<0 ? ease(.47,1.44) : ease(2.5,2.98);
      const loose = v(0,0,0).copy(shoulder).add(v(.08*s,-.89,.26+.08*slump));
      loose.y = Math.max(.14,loose.y);
      loose.lerp(v(.22,.15,.06-s*.66),fall);
      hand.position.set(0,s<0 ? -.141 : .129,0).applyQuaternion(sword.quaternion)
        .add(sword.position).lerp(loose,release);
      chain(upper,arm,shoulder,hand.position,v(.67*s,-.9,-.52).lerp(v(0,-.25,-s),fall),.52);
      hand.quaternion.copy(arm.quaternion);
    }
    if (blend < 1) for (const {o,p,q,scale} of saved) {
      o.position.lerp(p,1-blend); o.quaternion.slerp(q,1-blend); o.scale.lerp(scale,1-blend);
    }
  }
  return {sample,restore};
}

