import * as T from 'three';
import {terrainHeight} from './world-geometry.js';

// Shared by the sky dome, environment capture and ocean reflections.
export const daylight=`
const vec3 sunVector=vec3(-31.,18.,-17.);
vec3 skyLight(vec3 d){
 float mu=max(dot(d,normalize(sunVector)),0.);
 float air=exp(-4.2*max(d.y,0.));
 vec3 sky=mix(vec3(.058,.205,.49),vec3(.68,.79,.86),air);
 sky+=vec3(1.,.58,.22)*(.64*pow(mu,9.)+.9*pow(mu,65.));
 vec2 p=d.xz/max(.055,d.y+.09)*.126+time*vec2(.0018,.0006);
 float n=.59*textureLod(surfaces,vec3(p,0.),0.).a;
 n+=.26*textureLod(surfaces,vec3(p*2.41,0.),0.).a;
 n+=.11*textureLod(surfaces,vec3(p*5.7,0.),0.).a;
 n+=.04*textureLod(surfaces,vec3(p*14.,0.),0.).a;
 float veil=smoothstep(.47,.63,n)*smoothstep(.01,.19,d.y);
 vec3 cloud=mix(vec3(1.28,1.18,1.04),vec3(.34,.435,.57),smoothstep(.49,.72,n));
 cloud+=vec3(2.,1.33,.71)*pow(mu,7.)*(1.-smoothstep(.5,.63,n));
 sky=mix(sky,cloud,veil);
 sky+=vec3(1.,.76,.47)*(4.*pow(mu,850.)+14.*smoothstep(.99991,.99997,mu))*(1.-.93*veil);
 return mix(vec3(.105,.17,.2),sky,smoothstep(-.16,.005,d.y));
}`;

export function ocean(atlas,time,level){
 const geo=new T.PlaneGeometry(384,288,256,192).rotateX(-Math.PI/2);
 const positions=geo.attributes.position,water=new Float32Array(positions.count);
 for(let i=0;i<water.length;i++){
  const x=positions.getX(i)+39,z=positions.getZ(i)+24;
  water[i]=level-terrainHeight(x,z);
 }
 geo.setAttribute('waterDepth',new T.BufferAttribute(water,1));
 const sea=new T.Mesh(geo,new T.ShaderMaterial({
  uniforms:{surfaces:atlas,time},
  vertexShader:`attribute float waterDepth;
  uniform float time;
  varying vec3 site; varying float column;
  void main(){
   site=(modelMatrix*vec4(position,1.)).xyz;
   column=waterDepth;
   float swell=.058*sin(dot(site.xz,vec2(.35,1.24))-time*1.84)
              +.037*sin(dot(site.xz,vec2(-.82,.68))-time*1.54);
   site.y+=swell*smoothstep(-.08,.45,column);
   gl_Position=projectionMatrix*viewMatrix*vec4(site,1.);
  }`,
  fragmentShader:`varying vec3 site; varying float column;
  uniform highp sampler2DArray surfaces;uniform float time;
  ${daylight}
  void main(){
   vec2 p=site.xz;
   vec3 eye=normalize(cameraPosition-site);
   float dist=distance(cameraPosition,site);
   vec4 a=texture(surfaces,vec3(p*vec2(.044,.121)-time*vec2(.006,.037),0.));
   vec4 b=texture(surfaces,vec3(p.yx*vec2(.24,.107)+time*vec2(-.047,.026),0.));
   vec2 slope=vec2(.35,1.24)*.058*cos(dot(p,vec2(.35,1.24))-time*1.84)
             +vec2(-.82,.68)*.037*cos(dot(p,vec2(-.82,.68))-time*1.54);
   slope+=(a.gb+b.bg-1.)*.32+.036*sin(p.yx*vec2(8.,4.)-time*3.);
   vec3 normal=normalize(vec3(-slope.x,1.,-slope.y));
   vec3 reflected=reflect(-eye,normal);
   float fresnel=.024+.976*pow(1.-clamp(dot(normal,eye),0.,1.),5.);
   vec3 body=mix(vec3(.047,.279,.221),vec3(.004,.047,.08),smoothstep(.02,.62,column));
   vec3 color=mix(body,skyLight(reflected),fresnel);
   float spec=pow(max(dot(reflected,normalize(sunVector)),0.),370.);
   color+=vec3(2.7,1.84,.85)*spec;
   float wash=column+.043*sin(time*2.+p.x*1.7)+.095*(a.a-.5);
   float foam=(1.-smoothstep(.01,.155,wash))*smoothstep(.61,1.08,a.a+b.a);
   color=mix(color,vec3(.78,.91,.88),foam);
   gl_FragColor=vec4(mix(color,vec3(.26,.42,.54),smoothstep(26.,78.,dist)),1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`
 }));
 sea.position.set(39,level,24);sea.renderOrder=20;
 return sea;
}