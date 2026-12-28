import * as T from 'three';
import {pos,landHeight} from './world-geometry.js';
import {lootConfig} from '../../shared/loot.js';

const vertex=`
 varying vec2 v;
 void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`;
const floorShader=`
 varying vec2 v;
 uniform float t,rings;
 uniform vec3 tint;
 float ring(float d,float a,float n){
  float line=exp(-abs(d)*105.);
  float marks=pow(max(0.,cos(a*n)),14.)*exp(-abs(d)*24.);
  return line+marks;
 }
 void main(){
  vec2 q=2.*v-1.;
  float r=length(q),a=atan(q.y,q.x);
  float b=exp(-r*r*10.)*(.65+.14*sin(t));
  if(rings>0.)b+=ring(r-.69-.055*sin(t),a+t*.18,12.);
  if(rings>1.)b+=ring(r-.91+.03*sin(t),a-t*.12,20.);
  gl_FragColor=vec4(tint,b*smoothstep(0.,.07,1.-r));
 }
`;
const beamShader=`
 varying vec2 v;
 uniform vec3 tint;
 uniform float t,core;
 void main(){
  float h=v.y,x=abs(v.x*2.-1.)/(.64+.36*h);
  float haze=exp(-x*x*6.)*(.37+.08*sin(t+h*4.));
  float ray=exp(-x*24.)*core;
  float orb=exp(-x*x*8.-pow(abs(h-.20)*8.,2.));
  gl_FragColor=vec4(mix(tint,vec3(1.,.97,.76),min(1.,ray)),(haze+ray+orb)*(1.-smoothstep(.08,1.,h)));
 }
`;
const stars=`
 uniform float t,height;
 attribute float seed;
 varying float intensity;
 void main(){
  float f=fract(position.y+t*(.055+seed*.035));
  vec3 p=vec3(position.x+.06*sin(seed*50.+t),f*height+.025,position.z);
  vec4 mv=modelViewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*mv;
  gl_PointSize=clamp((60.+seed*64.)/max(.1,-mv.z),3.,20.);
  intensity=sin(f*3.14159)*(.66+.34*sin(t*2.+seed*57.));
 }
`;
const starFragment=`
 uniform vec3 tint;
 varying float intensity;
 void main(){
  vec2 q=abs(gl_PointCoord*2.-1.);
  float glow=exp(-dot(q,q)*8.)+exp(-min(q.x,q.y)*24.)*(1.-length(q));
  gl_FragColor=vec4(tint,glow*intensity);
 }
`;
function makeGlow(drop){
 const p=lootConfig.profiles[drop.rank],root=new T.Group();
 const [x,h,z]=pos(drop.position.x,drop.position.y);
 root.position.set(x,h,z);
 const uniforms={t:{value:0},rings:{value:p.rings},core:{value:drop.rank===5?1.45:.28},
  height:{value:p.height*.72+.5},tint:{value:new T.Color(p.color)}};
 function add(geometry,fragmentShader,points=false){
  const material=new T.ShaderMaterial({uniforms,fragmentShader,vertexShader:points?stars:vertex,
   transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending});
  material.forceSinglePass=true;
  const obj=points?new T.Points(geometry,material):new T.Mesh(geometry,material);
  obj.frustumCulled=!points;root.add(obj);return obj;
 }
 // Drape the full footprint over the same terrain function as the player.
 const size=.55+p.width*2.7;
 const floor=new T.PlaneGeometry(size,size,10,10).rotateX(-Math.PI/2);
 const coords=floor.attributes.position;
 for(let i=0;i<coords.count;i++)coords.setY(i,landHeight(x+coords.getX(i),z+coords.getZ(i))-h+.026);
 add(floor,floorShader);
 const beam=p.beam?add(new T.PlaneGeometry(p.width*2,p.height).translate(0,p.height/2,0),beamShader):null;
 const particles=new T.BufferGeometry(),xyz=[],seed=[];
 for(let i=0;i<p.particles;i++){
  const angle=i*2.39996,r=(.2+Math.random()*.8)*size*.34;
  xyz.push(r*Math.sin(angle),Math.random(),r*Math.cos(angle));seed.push(Math.random());
 }
 particles.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
 particles.setAttribute('seed',new T.Float32BufferAttribute(seed,1));
 add(particles,starFragment,true);
 return {root,rank:drop.rank,beam,uniforms,next:0};
}
function dispose(g){
 g.root.removeFromParent();
 for(const o of g.root.children){o.material.dispose();o.geometry.dispose()}
 g.root.clear();
}
export class LootEffects{
 constructor(scene){this.scene=scene;this.active=new Map()}
 sync(drops=[]){
  const ids=new Set(drops.map(d=>d.dropId));
  for(const [id,g] of this.active)if(!ids.has(id)){dispose(g);this.active.delete(id)}
  for(const d of drops){
   const old=this.active.get(d.dropId);
   if(old?.rank===d.rank)continue;
   if(old)dispose(old);
   const glow=makeGlow(d);this.active.set(d.dropId,glow);this.scene.add(glow.root);
  }
 }
 update(now,camera){
  for(const g of this.active.values()){
   if(now<g.next)continue;
   const dist=g.root.position.distanceTo(camera.position);
   g.next=now+(dist>32?125:0);
   g.uniforms.t.value=now*.001*lootConfig.profiles[g.rank].pulse;
   if(g.beam)g.beam.rotation.y=Math.atan2(camera.position.x-g.root.position.x,camera.position.z-g.root.position.z);
  }
 }
 dispose(){this.sync([])}
}
export function playDrop(audio,rank){
 const sound=lootConfig.profiles[rank].sound;
 if(!sound||!audio||audio.state!=='running')return;
 const bell=sound==='bell',start=audio.currentTime;
 for(const [i,hz] of (bell?[523,1048,1422,2119]:[710,1173,1840]).entries()){
  const o=audio.createOscillator(),g=audio.createGain(),at=start+i*(bell?.035:.06);
  o.frequency.value=hz;
  if(!bell)o.frequency.exponentialRampToValueAtTime(hz*1.35,at+.35);
  g.gain.setValueAtTime(.001,at);g.gain.exponentialRampToValueAtTime(.065/(1+i),at+.015);
  g.gain.exponentialRampToValueAtTime(.0001,at+(bell?2.1:.68));
  o.connect(g).connect(audio.destination);o.start(at);o.stop(at+(bell?2.2:.75));
 }
}
