import { prepareGround, placeGround } from './TarcitGround.js';
import {turnToward} from './TarcitMotion.js';
import * as T from 'three';
import {createSpirit} from './kangal-spirit.js';
import {elevation} from '../valley/path.js';

const smooth=T.MathUtils.smoothstep;
const vert=`
 varying vec2 v;
 uniform float time;
 void main(){
  v=uv;vec3 q=position;
  #ifdef FIRE
   float a=uv.x*6.283185;
   float s=sin(7.*a+5.*uv.y-3.*time)+.47*sin(11.*a+time*5.);
   q.xz*=1.+uv.y*(.24+.12*s);
   q.y+=.36*uv.y*uv.y*s;
  #endif
  gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);
 }`;
const frag=`
 varying vec2 v;
 uniform float time,power,progress;
 void main(){
  float core=0.,glow=0.;
  #ifdef FIRE
   float h=v.y,a=6.283185*v.x;
   float s=.5+.5*sin(a*12.+h*9.+2.*sin(a*5.-time*3.+h*6.));
   float intensity=pow(s,5.)*(.7+.3*cos(15.*h-time*4.+a*9.));
   float flame=(.64+.23*sin(a*8.+time*2.)+.14*cos(a*17.-time*3.));
   float mask=smoothstep(0.,.19,h)*(1.-smoothstep(flame-.38,flame+.02,h));
   glow=mask*(.22+.95*intensity);
   core=.58*intensity;
  #endif
  #ifdef WARNING
   float r=length(2.*v-1.);
   float rim=1.-smoothstep(.006,.023,abs(r-.982));
   core=rim+exp(-abs(r-.975*progress)*52.);
   glow=(.13+.14*progress+core*.84)*(1.-smoothstep(.99,1.,r));
  #endif
  #ifdef DUST
   vec2 q=2.*gl_PointCoord-1.;
   core=1.-smoothstep(.0,.65,length(q));
   glow=(core+.24*(1.-smoothstep(.0,1.,length(q))))*v.x;
  #endif
  vec3 light=mix(vec3(1.,.41,.045),vec3(1.,.97,.76),clamp(core,0.,1.));
  gl_FragColor=vec4(light,power*glow);
  #include <colorspace_fragment>
 }`;
const mantleVertex=`
 varying vec2 v;
 void main(){
  v=uv;
  vec3 right=normalize(vec3(viewMatrix[0].x,0.,viewMatrix[2].x));
  vec3 away=cross(right,vec3(0.,-1.,0.));
  vec3 q=modelMatrix[3].xyz+right*position.x+vec3(0.,position.y,0.)+away*.42;
  gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);
 }`;
const bladeVertex=`
 varying vec2 v;
 void main(){
  v=uv;
  vec3 eye=(modelViewMatrix*vec4(0.,position.y,0.,1.)).xyz;
  vec2 tangent=modelViewMatrix[1].xy;
  vec2 side=normalize(vec2(tangent.y,-tangent.x)+vec2(.00001));
  eye.xy+=position.x*side;
  eye.z+=.055;
  gl_Position=projectionMatrix*vec4(eye,1.);
 }`;
const holyFragment=`
 varying vec2 v;
 uniform float time,power;
 float hash(vec2 p){
  vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
 }
 float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
 }
 float stroke(float d,float width){
  float aa=max(.0004,fwidth(d)*.66);
  return 1.-smoothstep(width-aa,width+aa,abs(d));
 }
 void main(){
  float a=0.,hot=0.;
  #ifdef MANTLE
   vec2 p=vec2((v.x-.5)*3.8,v.y*4.42);
   vec2 q=p*vec2(4.3,1.9)-vec2(0.,time*1.72);
   float n=noise(q)+.48*noise(q*2.2+time*.43)+.22*noise(q*4.9);
   float w=.9-.24*smoothstep(.4,1.9,p.y)+.10*smoothstep(1.8,2.4,p.y)
           -.45*smoothstep(2.38,2.94,p.y)-.28*smoothstep(2.95,3.9,p.y);
   float d=abs(p.x+.065*sin(p.y*7.-time*3.)+.23*(n-.85))-w;
   float edge=d+.11*sin(q.y*2.2+n*6.);
   float filament=exp(-abs(edge)*42.)+.58*exp(-abs(edge-.17-.14*(n-.7))*55.);
   float veil=exp(-max(d,0.)*4.8)*(.21+n*.36);
   float mask=smoothstep(.04,.73,p.y)*(1.-smoothstep(3.05,4.39,p.y+.48*(.83-n)));
   a=(veil+filament*.61+exp(-abs(d)*12.)*.42)*mask*smoothstep(-.74,-.13,d);
   hot=.14+.6*filament+.24*exp(-abs(d)*8.);
  #endif
  #ifdef EDGE
   float x=(v.x-.5)*.94,h=v.y;
   float w=.128*smoothstep(.025,.185,h)*(1.-.29*smoothstep(.25,.95,h));
   float d=abs(x)-w;
   float flow=.044*sin(17.*h-5.*time+noise(vec2(x*7.,h*6.-time))*6.);
   float flame=exp(-abs(d-.055-flow)*93.);
   a=(.87*exp(-abs(d)*74.)+.46*exp(-abs(d)*11.)+.38*flame+.15*exp(-abs(x)*5.))
     *smoothstep(0.,.055,h)*(1.-smoothstep(.855,1.,h));
   hot=.3+.64*exp(-abs(d)*43.)+.3*flame;
  #endif
  #ifdef SEAL
   vec2 p=v*2.-1.;
   float r=length(p),ang=atan(p.y,p.x);
   float circle=min(min(abs(r-.76),abs(r-.795)),min(abs(r-.59),abs(r-.55)));
   circle=min(circle,min(abs(r-.248),abs(r-.19)));
   float sector=mod(ang+.392699,.785398)-.392699;
   vec2 u=vec2(cos(sector),abs(sin(sector)))*r;
   float star=abs(u.x-.63)+u.y*1.8-.34;
   float stud=length(u-vec2(.68,0.))-.069;
   float lines=max(stroke(circle,.005),max(stroke(star,.007),stroke(stud,.008)));
   float signId=(ang+time*.052)*8.9126768;
   float id=floor(signId);
   vec2 g=vec2((fract(signId)-.5)*.076,r-.675);
   float glyph=min(abs(g.x+.018),abs(g.y+g.x*(mod(id,2.)*2.-1.)));
   if(mod(id,3.)<1.)glyph=min(glyph,abs(g.x-.018));
   if(mod(id,5.)<2.)glyph=min(glyph,abs(g.y-.027));
   float runes=stroke(glyph,.0045)*(1.-smoothstep(.032,.039,abs(g.y)))
     *(1.-smoothstep(.023,.033,abs(g.x)))*smoothstep(.085,.107,u.y);
   hot=max(lines,runes);
   a=.9*hot+.34*exp(-circle*50.)+.22*exp(-abs(star)*41.)+.12*exp(-abs(r-.64)*6.);
  #endif
  gl_FragColor=vec4(mix(vec3(1.,.37,.028),vec3(1.,.86,.49),clamp(hot,0.,1.)),power*clamp(a,0.,1.));
  #include <colorspace_fragment>
 }`;
const sparks=`
 varying vec2 v;
 uniform float time;
 void main(){
  float t=fract(position.z+time*.47);
  float a=position.x+time*.86;
  vec3 q=vec3(cos(a)*position.y,.26+t*3.65,sin(a)*position.y);
  vec4 eye=modelViewMatrix*vec4(q,1.);
  v=vec2(sin(t*3.14159),0.);
  gl_Position=projectionMatrix*eye;
  gl_PointSize=clamp(50.*v.x/max(1.,-eye.z),1.,8.);
 }`;

export class TarcitKangalSkill {
 constructor(scene,king){
  this.king=king;this.clock={value:0};
  this.group=new T.Group();this.group.name='Kutsal Kangal';
  scene.add(this.group);
  this.spirit=createSpirit(this.group);
  // Keep the shared spirit geometry and apply the companion's pose on the GPU.
  const skin=this.spirit.root.children[0].material;
  this.motion=skin.uniforms.motion={value:new T.Vector3()};
  skin.vertexShader='uniform vec3 motion;\n'+skin.vertexShader
   .replace('float angle=','float angle=motion.x*')
   .replace('vec4 mv=',`
     float neck=smoothstep(1.3,3.4,p.z)*smoothstep(1.9,3.,p.y);
     p.y-=motion.y*neck;
     p.z+=.34*motion.y*neck;
     vec4 mv=`);
  skin.fragmentShader='uniform vec3 motion;\n'+skin.fragmentShader.replace('vec3 N=',`
    float edgeHeight=p.y+.23*sin(11.*p.z+time*5.)+.1*sin(21.*p.x+8.*p.y);
    float cut=motion.z*5.8-.48;
    if(edgeHeight<cut)discard;
    vec3 N=`).replace('vec4(gold,','vec4(gold+vec3(1.,.84,.55)*(1.-smoothstep(0.,.32,edgeHeight-cut)),');
  this.halo=new T.Group();this.group.add(this.halo);
  this.owned=[];
  const add=(parent,geometry,mode,points=false)=>{
   const holy=mode==='MANTLE'||mode==='EDGE'||mode==='SEAL';
   const material=new T.ShaderMaterial({defines:{[mode]:1},
    uniforms:{time:this.clock,power:{value:0},progress:{value:0}},vertexShader:points?sparks:mode==='MANTLE'?mantleVertex:mode==='EDGE'?bladeVertex:vert,
    fragmentShader:holy?holyFragment:frag,
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide});
   material.forceSinglePass=true;
   const m=points?new T.Points(geometry,material):new T.Mesh(geometry,material);
   parent.add(m);this.owned.push(m);return m;
  };
  const fire=new T.CylinderGeometry(.89,.54,3.52,64,14,true);
  fire.translate(0,1.83,0);
  this.fire=add(this.group,fire,'FIRE');
  this.mantle=add(this.halo,new T.PlaneGeometry(3.8,4.42).translate(0,2.21,0),'MANTLE');
  this.seal=add(this.group,new T.PlaneGeometry(4.04,4.04,24,24).rotateX(-Math.PI/2),'SEAL');
  prepareGround(this.seal);
  this.edge=add(this.halo,new T.PlaneGeometry(.94,1.87).translate(0,-1.145,0),'EDGE');
  const seeds=new Float32Array(96*3);
  for(let i=0;i<96;i++){
   seeds[3*i]=i*2.39996;seeds[3*i+1]=.54+(i*31%83)*.009;seeds[3*i+2]=i/96;
  }
  const dust=new T.BufferGeometry();
  dust.setAttribute('position',new T.BufferAttribute(seeds,3));
  dust.boundingSphere=new T.Sphere(new T.Vector3(0,2,0),3);
  this.dust=add(this.halo,dust,'DUST',true);
  this.warning=add(this.group,new T.PlaneGeometry(2,2,32,32).rotateX(-Math.PI/2),'WARNING');
  prepareGround(this.warning);
  this.embers=add(this.group,dust.clone(),'DUST',true);
  this.reset();
 }
 sync(f,now,pose){
  const event=f?.kangal;
  if(!event){if(this.event)this.reset();return}
  this.group.visible=true;
  this.event=event;
  this.time=Math.max(0,(now-event.start)*.001);
  this.phaseTime=event.phase==='dead'&&event.deadAt ? Math.max(0,(now-event.deadAt)*.001) : (event.phaseTime||0);
 }
 update(dt){
  const event=this.event;
  if(!event)return;
  const t=this.clock.value=this.time;
  this.time+=dt;
  this.halo.position.copy(this.king.root.position);
  this.mantle.material.uniforms.power.value=.86+.05*Math.sin(4*t);
  placeGround(this.seal,this.halo.position.x,this.halo.position.z);
  this.seal.material.uniforms.power.value=.93;
  this.edge.visible=!!this.king.sword;
  if(this.edge.visible){
   this.edge.material.uniforms.power.value=.87;
   this.edge.position.copy(this.king.sword.position).applyQuaternion(this.king.root.quaternion);
   this.edge.quaternion.multiplyQuaternions(this.king.root.quaternion,this.king.sword.quaternion);
  }
  this.dust.material.uniforms.power.value=1.3;

  const {phase,x,z,angle,ex,ez}=event;
  const p=T.MathUtils.clamp(this.phaseTime/(event.duration||.8),0,1);
  this.phaseTime+=dt;
  const spawn=phase==='spawn',dead=phase==='dead',run=phase==='flank';
  const leap=phase==='pounce',roar=phase==='roar',bite=phase==='bite';
  const root=this.spirit.root;
  this.fire.visible=spawn;
  this.warning.visible=roar||leap;
  this.embers.visible=!dead||p<1;
  if(dead&&p>=1){root.visible=false;return}
  const y=elevation(x,z),jump=leap?.85*Math.sin(Math.PI*p):0;
  const pitch=leap?-.32*Math.sin(2*Math.PI*p):0;
  const snap=bite?smooth(p,.56,.93):0;
  const head=bite?1.28*snap-.32*Math.sin(Math.PI*p):roar?-.8*smooth(p,0,.6):leap?.85*p:0;
  this.motion.value.set(run?1:leap?.28:.055,head,dead?p:0);
  const follow=run&&this.tracking&&dt<.2&&Math.hypot(x-root.position.x,z-root.position.z)<2.5;
  this.tracking=run;
  const blend=follow?1-Math.exp(-26*dt):1;
  root.rotation.set(pitch,follow?turnToward(root.rotation.y,angle,dt,28,12):angle,0,'YXZ');
  root.scale.set(.48,.48*(1-.11*snap+.015*Math.sin(t*5)),.48);
  const height=y+.045+jump+(run?.065*Math.abs(Math.sin(t*12)):0);
  root.position.set(root.position.x+(x-root.position.x)*blend,root.position.y+(height-root.position.y)*blend,
   root.position.z+(z-root.position.z)*blend);
  this.spirit.pose(t,spawn?smooth(p,0,.7):dead?1-smooth(p,.55,1):1);
  this.embers.position.set(root.position.x,y+jump,root.position.z);
  this.embers.scale.set(.78,dead?.7+p:.68,1.32);
  this.embers.rotation.y=angle;
  this.embers.material.uniforms.power.value=dead?3*(1-p):spawn||leap?1.7:.52;
  if(spawn){
   this.fire.position.set(x,y,z);
   this.fire.material.uniforms.power.value=1.45*Math.sin(Math.PI*p);
  }
  if(this.warning.visible){
   const cx=leap?ex:x,cz=leap?ez:z;
   placeGround(this.warning,cx,cz,roar?3.6:1.9);
   this.warning.material.uniforms.progress.value=p;
   this.warning.material.uniforms.power.value=.8+.35*p;
  }
 }
 reset(){
  this.tracking=false;this.event=null;this.group.visible=false;this.time=this.clock.value=0;
 }
 dispose(){
  this.reset();this.spirit.dispose();this.group.removeFromParent();
  for(const m of this.owned){m.geometry.dispose();m.material.dispose()}
  this.owned.length=0;this.group.clear();
 }
}
