import {Group,Mesh,PlaneGeometry,ShaderMaterial,AdditiveBlending,InstancedMesh,
 DodecahedronGeometry,MeshStandardMaterial,Object3D,Vector3} from 'three';
import {grab} from './TarcitGrab.js';
import {createSpirit} from './kangal-spirit.js';
import {groundY,prepareGround,placeGround} from './TarcitGround.js';
import {ease} from './TarcitMotion.js';

const vertexShader=`
 varying vec2 v;
 void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`;
const fragmentShader=`
 varying vec2 v;
 uniform float progress;
 void main(){
  float r=length(v)*5.8;
  float a=atan(v.y,v.x);
  float ray=sin(13.*a+sin(5.*a)+sin(9.*r)*.3);
  float fissure=pow(abs(ray),34.)*(1.-smoothstep(.3,2.3,r));
  float front=abs(r-progress*5.4+.055*sin(19.*a+progress*6.));
  float ring=exp(-front*9.)+.32*exp(-front*2.);
  float flash=exp(-r*1.55-progress*6.);
  vec3 gold=mix(vec3(1.,.45,.055),vec3(1.,.96,.74),clamp(ring+flash,0.,1.));
  gl_FragColor=vec4(gold,(ring+fissure+flash*3.)*(1.-smoothstep(.66,1.,progress)));
  #include <colorspace_fragment>
 }`;
const crater=`
 varying vec2 v;
 uniform float progress;
 void main(){
  float a=atan(v.y,v.x),r=length(v)*5.8;
  float edge=r+.11*sin(9.*a)+.05*sin(24.*a);
  float crack=pow(abs(sin(13.*a+sin(5.*a)+sin(9.*r)*.3)),12.);
  float shade=.7*(1.-smoothstep(.6,1.1,edge))+.8*crack*(1.-smoothstep(.9,2.6,r));
  gl_FragColor=vec4(.065,.036,.02,shade*(1.-smoothstep(.48,1.,progress)));
 }`;

export class TarcitGrabFX {
 root=new Group();
 hand=new Vector3();
 temp=new Object3D();
 progress={value:0};
 constructor(scene){
  this.spirit=createSpirit(this.root,true);
  const layer=(fragmentShader,order)=>{
   const material=new ShaderMaterial({uniforms:{progress:this.progress},vertexShader,fragmentShader,
    transparent:true,depthWrite:false});
   const mesh=prepareGround(new Mesh(new PlaneGeometry(2,2,48,48).rotateX(-Math.PI/2),material),order);
   this.root.add(mesh);return mesh;
  };
  this.lane=layer(`
   varying vec2 v;
   void main(){
    float x=abs(v.x);
    float rail=1.-smoothstep(.01,.055,abs(x-.91));
    float chevron=1.-smoothstep(.025,.065,abs(fract(v.y*2.5-x*.48)-.5));
    float alpha=(.14+.68*rail+.46*chevron*(1.-smoothstep(.4,.54,x)))*(1.-smoothstep(.94,1.,x));
    gl_FragColor=vec4(1.,.62,.12,alpha);
    #include <colorspace_fragment>
   }`,5);
  this.lane.material.blending=AdditiveBlending;
  this.pit=layer(crater,5);
  this.wave=layer(fragmentShader,6);
  this.wave.material.blending=AdditiveBlending;
  this.rocks=new InstancedMesh(new DodecahedronGeometry(1),new MeshStandardMaterial({color:0x655343,roughness:.95}),38);
  this.rocks.frustumCulled=false;
  this.root.add(this.rocks);scene.add(this.root);this.reset();
 }
 reset(){
  this.root.visible=this.lane.visible=this.wave.visible=this.pit.visible=this.rocks.visible=false;
  this.progress.value=0;this.spirit.root.children[0].material.uniforms.bite.value=0;
  this.spirit.pose(0,0);
 }
 update(e,now,arm){
  if(!e||e.missed||e.type!=='grab'&&e.type!=='lunge'||!arm){
   if(this.root.visible)this.reset();
   return;
  }
  const t=(now-e.start)*.001,age=t-e.impact;
  if(t<0||age>=grab.recover){this.reset();return}
  this.root.visible=true;
  this.wave.visible=this.pit.visible=this.rocks.visible=!!e.struck&&age>=0;
  this.lane.visible=!e.pinned&&!e.struck&&t<=e.catchAt+.16;
  if(this.lane.visible){
   const r=Math.hypot(e.px-e.x,e.pz-e.z)*.5;
   placeGround(this.lane,(e.x+e.px)*.5,(e.z+e.pz)*.5,1.15,r,e.angle,.09);
  }
  if(!e.pinned&&!this.wave.visible){this.spirit.pose(0,0);return}
  if(!this.wave.visible){
   arm.getWorldPosition(this.hand);
   const agePin=t-e.catchAt,u=ease(agePin/.15),fade=ease(agePin/.075)*(1-ease((agePin-.25)/.37));
   const size=.22+.56*u,head=this.spirit.root;
   head.rotation.y=e.angle;
   head.scale.setScalar(size);
   head.position.set(this.hand.x+(e.px-this.hand.x)*u-3.72*size*Math.sin(e.angle),
    this.hand.y+(groundY(e.px,e.pz)+1.55+ease(agePin/(e.impact-e.catchAt-grab.slam))-this.hand.y)*u-3.56*size,
    this.hand.z+(e.pz-this.hand.z)*u-3.72*size*Math.cos(e.angle));
   this.spirit.pose(t,fade*1.65);
   this.spirit.root.children[0].material.uniforms.bite.value=ease((agePin-.06)/.15);
   return;
  }
  this.spirit.pose(0,0);
  const u=this.progress.value=age/grab.recover;
  placeGround(this.pit,e.px,e.pz,5.8,5.8,0,.055);
  placeGround(this.wave,e.px,e.pz,5.8,5.8,0,.092);
  for(let i=0;i<this.rocks.count;i++){
   const a=i*2.39996,r=(.45+u*2.9)*(.52+.48*(i%9)/8);
   const x=e.px+r*Math.cos(a),z=e.pz+r*Math.sin(a),m=this.temp;
   m.position.set(x,groundY(x,z)+.08+4*u*(1-u)*(.38+.22*(i%7)),z);
   m.rotation.set(a+u*7,u*9,a);
   m.scale.setScalar((.055+.021*(i%6))*(1-ease((u-.68)/.32)));
   m.updateMatrix();this.rocks.setMatrixAt(i,m.matrix);
  }
  this.rocks.instanceMatrix.needsUpdate=true;
 }
 dispose(){
  this.reset();this.root.removeFromParent();this.spirit.dispose();
  for(const mesh of [this.lane,this.pit,this.wave,this.rocks]){
   mesh.geometry.dispose();mesh.material.dispose();
  }
  this.rocks.dispose();this.root.clear();
 }
}
