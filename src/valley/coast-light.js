import * as T from 'three';
import {terrainHeight} from './world-geometry.js';

// Shared by the sky dome, environment capture and ocean reflections.
export const daylight=`
const vec3 sunVector=vec3(-31.,18.,-17.);
vec3 skyLight(vec3 d){
 float mu=max(dot(d,normalize(sunVector)),0.);
 float air=exp(-4.2*max(d.y,0.));
 vec3 sky=mix(vec3(.24,.29,.34),vec3(.62,.69,.74),air);
 sky+=vec3(.35,.36,.37)*(.46*pow(mu,9.)+.26*pow(mu,65.));
 vec2 p=d.xz/max(.055,d.y+.09)*.126+time*vec2(.0018,.0006);
 float n=.59*textureLod(surfaces,vec3(p,0.),0.).a;
 n+=.26*textureLod(surfaces,vec3(p*2.41,0.),0.).a;
 n+=.11*textureLod(surfaces,vec3(p*5.7,0.),0.).a;
 n+=.04*textureLod(surfaces,vec3(p*14.,0.),0.).a;
 float veil=smoothstep(.22,.51,n)*smoothstep(.01,.19,d.y);
 vec3 cloud=mix(vec3(.85,.88,.91),vec3(.27,.31,.35),smoothstep(.49,.72,n));
 cloud+=vec3(.32,.33,.34)*pow(mu,7.)*(1.-smoothstep(.5,.63,n));
 sky=mix(sky,cloud,veil);
 sky+=vec3(.3,.31,.32)*pow(mu,180.)*(1.-.93*veil);
 return mix(vec3(.105,.17,.2),sky,smoothstep(-.16,.005,d.y));
}`;

export function ocean(atlas,time,level,fog){
 const geo=new T.PlaneGeometry(384,288,256,192).rotateX(-Math.PI/2);
 const positions=geo.attributes.position,water=new Float32Array(positions.count);
 for(let i=0;i<water.length;i++){
  const x=positions.getX(i)+39,z=positions.getZ(i)+24;
  water[i]=level-terrainHeight(x,z);
 }
 geo.setAttribute('waterDepth',new T.BufferAttribute(water,1));
 const sea=new T.Mesh(geo,new T.ShaderMaterial({
  uniforms:{surfaces:atlas,time,mist:{value:fog.color},density:{value:fog.density}},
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
  uniform highp sampler2DArray surfaces;uniform float time;uniform vec3 mist;uniform float density;
  ${daylight}
  float seaNoise(vec2 p){
   vec2 f=fract(p),i=floor(p);
   f=f*f*(3.-2.*f);
   vec4 v=vec4(dot(i,vec2(37.,119.)))+vec4(0.,37.,119.,156.);
   vec4 randomValue=fract(sin(v)*17391.31);
   return mix(mix(randomValue.x,randomValue.y,f.x),mix(randomValue.z,randomValue.w,f.x),f.y);
  }
  void main(){
   vec2 p=site.xz;
   vec3 eye=normalize(cameraPosition-site);
   float dist=distance(cameraPosition,site);
   vec4 a=texture(surfaces,vec3(p*vec2(.044,.121)-time*vec2(.006,.037),0.));
   vec4 b=texture(surfaces,vec3(p.yx*vec2(.24,.107)+time*vec2(-.047,.026),0.));
   vec2 slope=vec2(.35,1.24)*.058*cos(dot(p,vec2(.35,1.24))-time*1.84)
             +vec2(-.82,.68)*.037*cos(dot(p,vec2(-.82,.68))-time*1.54);
   vec2 crossSea=mat2(.8,.6,-.6,.8)*p;
   vec4 ripple=texture(surfaces,vec3(crossSea*vec2(.39,.72)+time*vec2(.046,-.084),0.));
   float detail=1.-smoothstep(7.,40.,dist);
   slope+=(a.gb+b.bg-1.)*.22+(ripple.gb-.5)*.19*detail;
   slope+=vec2(.035,.023)*sin(crossSea*vec2(6.,10.)-time*vec2(2.7,3.4))*detail;
   float chop=seaNoise(crossSea*vec2(2.3,8.)+time*vec2(.27,-1.1));
   float chop2=seaNoise(p*vec2(4.1,12.)+time*vec2(-.46,1.52));
   slope+=vec2(chop-.5,chop2-.5)*.17*detail;
   slope*=mix(.48,1.,smoothstep(.01,.21,column));
   vec3 normal=normalize(vec3(-slope.x,1.,-slope.y));
   vec3 reflected=reflect(-eye,normal);
   float fresnel=.024+.976*pow(1.-clamp(dot(normal,eye),0.,1.),5.);
   float depth=smoothstep(.015,.48,column+.04*(b.a-.5));
   vec3 body=mix(vec3(.052,.137,.119),vec3(.008,.041,.057),depth);
   body*=.82+.32*a.a;
   vec3 skylight=skyLight(reflected)*vec3(.38,.52,.55);
   vec3 color=mix(body,skylight,.075+.69*fresnel);
   float glint=pow(max(dot(reflected,normalize(sunVector)),0.),148.);
   color+=vec3(.47,.52,.55)*glint;
   float wash=column+.043*sin(time*2.+p.x*1.7)+.115*(a.a-.5);
   float eddy=seaNoise(p*2.9+vec2(chop,chop2)+time*.33);
   float bubbles=seaNoise(p*26.+eddy*3.+time*.77);
   wash+=.115*(eddy-.5)+.061*(chop2-.5);
   float lace=smoothstep(.33,.69,.56*eddy+.29*bubbles+.15*chop);
   float breaker=1.-smoothstep(.012,.081,abs(wash-.145-.044*sin(1.7*time+p.x*.61)));
   float foam=clamp((1.-smoothstep(.01,.162,wash))*(.08+.79*lace)+breaker*lace*.58,0.,1.);
   color=mix(color,vec3(.64,.75,.73),foam);
   float haze=1.-exp(-density*density*dist*dist);
   gl_FragColor=vec4(mix(color,mist,haze),1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`
 }));
 sea.position.set(39,level,24);sea.renderOrder=20;
 return sea;
}