import {atlasBytes} from '../atlas.js';
import * as T from 'three';

const declarations=`
uniform float breeze;
uniform highp sampler2DArray surfaces;
varying vec3 vSite;
varying vec3 vTile;
`;

function sceneryShader(shader,atlas,time,depth){
 shader.uniforms.surfaces=atlas;
 shader.uniforms.breeze=time;
 shader.vertexShader=`
 attribute vec3 surfaceUV;
 varying vec3 vTile;
 varying vec3 vSite;
 uniform float breeze;
 `+shader.vertexShader.replace('#include <begin_vertex>',`
 #include <begin_vertex>
 vTile=surfaceUV;
 if(vTile.z>=9.5 && vTile.z<12.5){
  transformed.x+=vTile.y*(.036*sin(1.9*breeze+position.z*1.9)+.023*cos(position.x*2.7+breeze));
 }
 vSite=transformed;
 `);
 shader.fragmentShader=declarations+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
 #include <clipping_planes_fragment>
 float kind=floor(vTile.z+.5);
 bool cutout=kind>=10. && kind<=12.;
 vec4 grain=texture(surfaces,vTile);
 if(cutout && grain.a < .39)discard;
 `);
 if(depth)return;
 shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
 #include <color_fragment>
 float fleck=texture(surfaces,vec3(vSite.xz*.065+vSite.y*.05,0.)).a;
 float tone=grain.r*2.;
 if(cutout){
   diffuseColor.rgb*=mix(.52,1.19,vTile.y)*mix(.32,1.44,grain.r);
 }else{
   diffuseColor.rgb*=tone*(.49+.87*fleck);
  if(kind==2. || kind==8.){
   float damp=grain.a*clamp(2.9*fleck-.57,0.,1.);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.099,.033)*tone,damp*.78);
   if(kind==2.) diffuseColor.rgb*=.52+.48*smoothstep(-.05,1.2,vSite.y);
   if(kind==8.){
    float d=length(vSite.xz+vec2(12.,0.));
    float moss=texture(surfaces,vec3(vSite.xz*.119,0.)).a;
    float patches=smoothstep(.49,.74,moss+.35*(fleck-.5));
    diffuseColor.rgb*=mix(vec3(1.),vec3(.45,.57,.29),patches*.85);
    diffuseColor.rgb*=.87-.39*smoothstep(11.,14.2,d);
    float inlay=abs(d-3.4);
    if(inlay<.26) diffuseColor.rgb*=inlay<.15?vec3(.49,.52,.53):vec3(1.13,.96,.68);
   }
  }
  if(kind==1.){
   diffuseColor.rgb*=mix(vec3(.64,.73,.51),vec3(1.34,1.06,.79),grain.a);
   float along=vSite.x-.8;
   float bank=abs(vSite.z-(5.3+along*.34+2.*sin(along*.08)));
   float track=(1.-smoothstep(.83,1.99,bank+.94*(grain.a-.5)+.59*(fleck-.5)))*smoothstep(-.7,.2,along)*(1.-smoothstep(204.,208.,along));
   float rut=1.-.24*exp(-42.*pow(abs(bank-.69),2.));
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.248,.15)*tone*rut*(.7+.59*fleck),track);
  }
  // Hareketli bulut gölgeleri arazi ve yapılarda aynı yönde ilerler.
  float cloud=texture(surfaces,vec3(vSite.xz*.022+breeze*vec2(.003,.001),0.)).a;
  diffuseColor.rgb*=mix(vec3(.56,.68,.76),vec3(1.12,1.04,.94),smoothstep(.31,.64,cloud));
  if(kind==4.)diffuseColor.rgb*=.55+.52*grain.a;
  if(kind==7.)totalEmissiveRadiance+=vec3(1.55,.61,.125)*tone;
 }
 `).replace('#include <roughnessmap_fragment>',`
 #include <roughnessmap_fragment>
 roughnessFactor=kind==6.?.39:(kind==8.?.67:.84);
 `).replace('#include <metalnessmap_fragment>',`
 #include <metalnessmap_fragment>
 metalnessFactor=kind==6.?.48:0.;
 `).replace('#include <normal_fragment_maps>',`
 #include <normal_fragment_maps>
 vec3 dp1=dFdx(-vViewPosition),dp2=dFdy(-vViewPosition);
 vec2 du=dFdx(vTile.xy),dv=dFdy(vTile.xy);
 vec3 U=cross(dp2,normal),V=cross(normal,dp1);
 vec3 t=U*du.x+V*dv.x,b=U*du.y+V*dv.y;
 vec2 slope=grain.gb*2.-1.;
 float scale=inversesqrt(max(1.e-14,max(dot(t,t),dot(b,b))));
 normal=normalize(normal+(slope.x*t+slope.y*b)*scale*.86);
 if(cutout){
  normal=normalize(mat3(viewMatrix)*vec3(.13,1.,.14));
  totalEmissiveRadiance+=diffuseColor.rgb*.14;
 }
 `);
}

function skyline(scene,atlas){
 const sky=new T.Mesh(new T.SphereGeometry(181,48,24),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,uniforms:{surfaces:atlas},
  vertexShader:`varying vec3 ray;
  void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 ray;uniform highp sampler2DArray surfaces;
  void main(){
   vec3 d=normalize(ray);
   float glow=max(dot(d,normalize(vec3(-.7,.41,.38))),0.);
   vec3 sky=mix(vec3(1.,.74,.46),vec3(.046,.18,.22),smoothstep(-.1,.55,d.y));
   vec2 p=d.xz/max(.06,d.y+.12)*.16;
   float n=texture(surfaces,vec3(p,0.)).a*.8+texture(surfaces,vec3(2.3*p,0.)).a*.2;
   sky=mix(sky,vec3(.76,.72,.60),smoothstep(.38,.66,n)*smoothstep(.0,.17,d.y)*.8);
   sky+=vec3(1.,.72,.38)*(.85*pow(glow,17.)+3.*pow(glow,480.)+5.*smoothstep(.99945,.99965,glow));
   gl_FragColor=vec4(sky,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`
 }));
 sky.renderOrder=30;sky.frustumCulled=false;scene.add(sky);
 // Distant ridges follow the horizon and stay beyond the playable terrain.
 const ridges=new T.Group();
 for(let j=0;j<3;j++){
  let v=[],color=[],indices=[],N=384,steps=7;
  let top=new T.Color([0x9baeb1,0x758d91,0x486c6b][j]),haze=new T.Color(0xb8c5c0);
  for(let i=0;i<=N;i++){
   let a=i/N*Math.PI*2;
   let relief=13+6*Math.sin(5*a+j*3)+3*Math.sin(11*a-j)+2*Math.sin(19*a+j*7)+1.4*Math.cos(47*a)+.7*Math.sin(a*133);
   for(let l=0;l<=steps;l++){
    let t=l/steps,r=140-j*27+5*Math.sin(13*a+j)+t*6;
    let y=-39+(39+relief*(1.76-j*.46)-j*2)*t;
    v.push(Math.cos(a)*r,y,Math.sin(a)*r);
    let shade=.93+.08*Math.cos(19*a+l*.21)+.055*Math.sin(75*a);
    color.push(...top.clone().multiplyScalar(shade).lerp(haze,1-Math.min(1,Math.max(0,(y+4)/17))).toArray());
    if(i&&l){let k=i*(steps+1)+l,s=steps+1;indices.push(k-s-1,k-s,k,k,k-1,k-s-1)}
   }
  }
  let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(v,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(color,3));geo.setIndex(indices);
  ridges.add(new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false,toneMapped:false})));
 }
 scene.add(ridges);return {sky,ridges};
}

// Meydanda tek çizim çağrısıyla rüzgârda süzülen yapraklar.
function autumnLeaves(group){
 const shape=new T.Shape();
 shape.moveTo(0,-.08);
 shape.quadraticCurveTo(.079,.016,0,.08);
 shape.quadraticCurveTo(-.079,.016,0,-.08);
 const leaves=new T.InstancedMesh(new T.ShapeGeometry(shape,3),
  new T.MeshLambertMaterial({side:T.DoubleSide}),150);
 const leaf=new T.Object3D();
 leaves.instanceMatrix.setUsage(T.DynamicDrawUsage);
 leaves.frustumCulled=false;
 group.add(leaves);
 for(let i=0;i<leaves.count;i++){
  leaves.setColorAt(i,new T.Color([0xcc6627,0xcca140,0x914121][i%3]));
 }
 return time=>{
  if(!group.visible)return;
  for(let i=0;i<leaves.count;i++){
   const phase=time+i*2.399,fall=(time*(.42+.05*(i%7))+i*3.71)%10;
   leaf.position.set(-12+11*Math.sin(i*47)+fall*.44+Math.cos(phase),10-fall,
    12*Math.sin(i*17)+Math.sin(phase*.8));
   leaf.rotation.set(phase*2,phase*.7,phase);
   leaf.scale.setScalar(Math.min(1,fall,10-fall));
   leaf.updateMatrix();
   leaves.setMatrixAt(i,leaf.matrix);
  }
  leaves.instanceMatrix.needsUpdate=true;
 };
}

function firelight(scene){
 let c=document.createElement('canvas');c.width=c.height=96;
 let brush=c.getContext('2d'),g=brush.createRadialGradient(48,48,0,48,48,48);
 for(let [t,a] of [[0,1],[.13,.62],[.38,.17],[1,0]])g.addColorStop(t,'rgba(255,174,75,'+a+')');
 brush.fillStyle=g;brush.fillRect(0,0,96,96);
 let texture=new T.CanvasTexture(c),group=new T.Group();
 let bloom=new T.SpriteMaterial({map:texture,transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity:.69});
 let pool=new T.MeshBasicMaterial({map:texture,transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity:.31});
 let disk=new T.PlaneGeometry(4.7,4.7);
 for(let [x,z] of [[-15,-2],[-9,-3],[-16,4],[-8,3]]){
  let halo=new T.Sprite(bloom);halo.position.set(x,2.18,z);halo.scale.setScalar(1.85);group.add(halo);
  let light=new T.Mesh(disk,pool);light.position.set(x,.061,z);light.rotation.x=-Math.PI/2;group.add(light);
 }
 scene.add(group);return {group,bloom,fall:autumnLeaves(group)};
}

export function landscape(scene){
 const empty=new Uint8Array(15*4);for(let i=0;i<15;i++)empty.set([128,128,128,i>=10?255:0],i*4);
 let initial=new T.DataArrayTexture(empty,1,1,15);initial.needsUpdate=true;
 let atlas={value:initial},time={value:0};
 const loaded=atlasBytes.then(bytes=>{
  if(bytes.byteLength!==256*256*15*4)throw Error('Yüzey paketi eksik');
  let tex=new T.DataArrayTexture(new Uint8Array(bytes),256,256,15);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.minFilter=T.LinearMipmapLinearFilter;
  tex.magFilter=T.LinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;
  atlas.value=tex;initial.dispose();return true;
 }).catch(err=>{console.warn('Ayrıntı dokuları yüklenemedi',err);return false});
 let terrain=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,shadowSide:T.DoubleSide});
 let depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide});
 terrain.onBeforeCompile=s=>sceneryShader(s,atlas,time,false);
 depth.onBeforeCompile=s=>sceneryShader(s,atlas,time,true);
 const {sky,ridges}=skyline(scene,atlas),lamps=firelight(scene);
 let sea=new T.Mesh(new T.PlaneGeometry(650,650),new T.ShaderMaterial({
  uniforms:{surfaces:atlas,time},vertexShader:`varying vec3 site;
  void main(){site=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(site,1.);}`,
  fragmentShader:`varying vec3 site;uniform highp sampler2DArray surfaces;uniform float time;
  void main(){
   vec2 uv=site.xz*vec2(.052,.18);
   vec2 ripple=texture(surfaces,vec3(uv+time*.009,0.)).gb+texture(surfaces,vec3(uv.yx*.44-time*.014,0.)).gb-1.;
   vec3 n=normalize(vec3(ripple.x,1.,ripple.y));
   vec3 eye=normalize(cameraPosition-site);
   float light=pow(max(0.,dot(reflect(-eye,n),normalize(vec3(-.7,.41,.38)))),95.);
   float horizon=pow(1.-max(dot(n,eye),0.),3.);
   vec3 sea=mix(vec3(.024,.115,.12),vec3(.19,.33,.35),horizon)+ripple.x*.32+vec3(1.,.78,.48)*light;
   gl_FragColor=vec4(mix(sea,vec3(.37,.43,.41),smoothstep(29.,85.,distance(cameraPosition,site))),1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`
 }));
 sea.rotation.x=-Math.PI/2;sea.position.set(90,-.58,30);sea.renderOrder=20;scene.add(sea);
 return {terrain,depth,loaded,atlas,update(camera,seconds){
  time.value=seconds;sky.position.copy(camera.position);ridges.position.set(camera.position.x,0,camera.position.z);
  lamps.group.visible=Math.hypot(camera.position.x+12,camera.position.z)<46;
  lamps.fall(seconds);
  lamps.bloom.opacity=.69+.055*Math.sin(seconds*5.5)+.025*Math.sin(seconds*12);
 }};
}

export function dress(mesh,atlas){
 const mat=mesh.material;
 if(!mat||!['linen','cape','leather','dark','bronze','skin','eye','staff','gem'].includes(mat.name))return;
 if(!mesh.geometry.attributes.normal)mesh.geometry.computeVertexNormals();
 mat.flatShading=false;
 if(mat.name==='gem'){mat.emissive.setHex(0xff8e24);mat.emissiveIntensity=1.2;return}
 if(mat.name==='eye'||mat.name==='skin')return;
 let layer=['linen','cape'].includes(mat.name)?13:mat.name==='bronze'?6:mat.name==='staff'?3:14;
 mat.roughness=layer===6?.46:layer===13?.94:.73;mat.metalness=layer===6?.52:0;
 mat.color.setScalar(layer===13?.78:.69);
 mat.customProgramCacheKey=()=> 'warden-surface-'+layer;
 mat.onBeforeCompile=s=>{
  s.uniforms.surfaces=atlas;
  s.vertexShader='varying vec3 garment;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n garment=position;');
  s.fragmentShader='varying vec3 garment;uniform highp sampler2DArray surfaces;\n'+s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 p=vec2(garment.x+garment.z*.68,garment.y);
   vec4 fabric=texture(surfaces,vec3(p*3.8, LAYER.));
   diffuseColor.rgb*=.26+1.49*fabric.r;
   diffuseColor.rgb*=.89+.23*texture(surfaces,vec3(p*1.2,0.)).a;
   if(LAYER.==13.){
    float fold=sin(garment.x*66.+garment.z*18.+1.4*sin(garment.y*6.));
    float wrap=sin(garment.y*172.+1.8*sin(garment.x*14.));
    float cloth=mix(fold,wrap,smoothstep(1.38,1.52,garment.y)*(1.-smoothstep(1.62,1.69,garment.y)));
    diffuseColor.rgb*=.89+.15*cloth;
   }
  `.replaceAll('LAYER',String(layer)));
 };
 mat.needsUpdate=true;
}
