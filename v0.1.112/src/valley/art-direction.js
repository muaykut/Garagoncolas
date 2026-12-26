import {fishing as F} from '../../shared/fishing.js';
import {atlasBytes} from '../atlas.js';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const declarations=`
uniform float breeze;
uniform vec2 anchor;
uniform highp sampler2DArray surfaces;
varying vec3 vSite;
varying vec3 vTile;
`;

function sceneryShader(shader,atlas,time,depth,anchor){
 shader.uniforms.anchor=anchor;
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
 mat4 siteMatrix=modelMatrix;
 #ifdef USE_INSTANCING
  siteMatrix=modelMatrix*instanceMatrix;
 #endif
 vSite=(siteMatrix*vec4(position,1.)).xyz;
 if(vTile.z>=9.5 && vTile.z<12.5){
  float gust=sin(breeze*1.34+vSite.z*.81+vSite.x*.46)+.43*cos(vSite.x*2.1+breeze*2.1);
  transformed.x+=vTile.y*(vTile.z>11.5?.052:.026)*gust;
 }
 `);
 shader.fragmentShader=declarations+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
 #include <clipping_planes_fragment>
 float kind=floor(vTile.z+.5);
 bool cutout=kind>=10. && kind<=12.;
 vec4 grain=texture(surfaces,vTile);
 if(cutout && grain.a < (kind==11.?.29:.42))discard;
 `);
 if(depth)return;
 shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
 #include <color_fragment>
 float fleck=texture(surfaces,vec3(vSite.xz*.065+vSite.y*.05,0.)).a;
 float tone=grain.r*2.;
 if(cutout){
   diffuseColor.rgb*=mix(.48,1.21,vTile.y)*mix(.42,1.34,grain.r);
   diffuseColor.rgb*=mix(vec3(.56,.81,.92),vec3(1.18,.96,.68),smoothstep(.22,.74,fleck));
   if(kind==11.)diffuseColor.rgb*=.8+.33*sin(vSite.y*5.+fleck*6.);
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
  vec4 fine=texture(surfaces,vec3(vTile.xy*4.27,9.));
  float crevice=smoothstep(.19,.54,grain.r);
  float wet=smoothstep(.44,.69,fleck+.18*(fine.a-.5));
  diffuseColor.rgb*=mix(.63,1.09,crevice)*(.79+.41*fine.r);
  if(kind==2.||kind==8.||kind==9.){
   diffuseColor.rgb*=mix(vec3(.84,.94,1.06),vec3(.42,.61,.69),wet);
   diffuseColor.rgb+=vec3(.048,.039,.024)*smoothstep(.55,.78,fine.r)*crevice;
  }
  if(kind==3.||kind==4.){
   diffuseColor.rgb*=mix(vec3(.47,.52,.56),vec3(.98,.84,.68),grain.a);
   diffuseColor.rgb*=.58+.42*smoothstep(.06,.86,vSite.y);
  }
  if(kind==1.)diffuseColor.rgb*=.59+.75*texture(surfaces,vec3(vSite.xz*.36,0.)).a;
  if(kind==1.||kind==8.){
   vec2 offset=vSite.xz-anchor;
   diffuseColor.rgb*=1.-.68*exp(-dot(offset,offset)*3.9);
   diffuseColor.rgb*=mix(vec3(.56,.72,.83),vec3(1.02,.92,.71),smoothstep(.28,.69,fleck));
  }
  // Hareketli bulut gölgeleri arazi ve yapılarda aynı yönde ilerler.
  float cloud=texture(surfaces,vec3(vSite.xz*.022+breeze*vec2(.003,.001),0.)).a;
  diffuseColor.rgb*=mix(vec3(.42,.59,.77),vec3(1.19,1.06,.92),smoothstep(.31,.64,cloud));
  if(kind==4.)diffuseColor.rgb*=.55+.52*grain.a;
  if(kind==7.)totalEmissiveRadiance+=vec3(1.94,.65,.098)*tone*(.95+.05*sin(breeze*3.1+vSite.x));
 }
 `).replace('#include <roughnessmap_fragment>',`
 #include <roughnessmap_fragment>
 float dampness=smoothstep(.42,.72,fleck);
 roughnessFactor=kind==6.?.31+.24*grain.r:(kind==8.||kind==9.?mix(.85,.32,dampness):.91-.22*dampness);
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
 normal=normalize(normal+(slope.x*t+slope.y*b)*scale*1.19);
 if(cutout){
  normal=normalize(mat3(viewMatrix)*vec3(.13,1.,.14));
  totalEmissiveRadiance+=diffuseColor.rgb*.22;
 }
 `).replace('#include <opaque_fragment>',`
 // Görüş ışını üzerindeki dört örnek, bulut aralıklarından düşen ışığı yakalar.
 vec3 ray=vSite-cameraPosition;
 float path=min(length(ray),38.);
 vec3 sunDir=normalize(vec3(-31.,18.,-17.));
 float forward=pow(max(0.,dot(normalize(ray),sunDir)),3.);
 float shaft=0.;
 for(int i=0;i<4;i++){
  vec3 q=cameraPosition+normalize(ray)*path*(float(i)+.5)*.25;
  vec2 projected=q.xz-q.y*sunDir.xz/sunDir.y;
  float light=textureLod(surfaces,vec3(projected*.035+breeze*.002,0.),2.).a;
  shaft+=smoothstep(.5,.71,light)*exp(-.23*max(q.y,0.));
 }
 outgoingLight+=vec3(1.,.56,.23)*shaft*path*(.00056+.004*forward);
 #include <opaque_fragment>
 `);
}

function skyline(scene,atlas,time){
 const sky=new T.Mesh(new T.SphereGeometry(181,48,24),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,uniforms:{surfaces:atlas,time},
  vertexShader:`varying vec3 ray;
  void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 ray;uniform float time;uniform highp sampler2DArray surfaces;
  void main(){
   vec3 d=normalize(ray);
   float glow=max(dot(d,normalize(vec3(-.7,.41,-.38))),0.);
   vec3 sky=mix(vec3(.74,.65,.5),vec3(.018,.085,.162),smoothstep(-.1,.55,d.y));
   vec2 p=d.xz/max(.06,d.y+.12)*.16+time*vec2(.0018,.0006);
   float n=texture(surfaces,vec3(p,0.)).a*.8+texture(surfaces,vec3(2.3*p,0.)).a*.2;
   sky=mix(sky,mix(vec3(.29,.4,.51),vec3(1.,.68,.36),glow*glow),smoothstep(.38,.66,n)*smoothstep(.0,.17,d.y)*.8);
   sky+=vec3(1.,.72,.38)*(.85*pow(glow,17.)+3.*pow(glow,480.)+5.*smoothstep(.99945,.99965,glow));
   sky=mix(vec3(.054,.063,.049),sky,smoothstep(-.15,.01,d.y));
   gl_FragColor=vec4(sky,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`
 }));
 sky.renderOrder=30;sky.frustumCulled=false;scene.add(sky);
 // Distant ridges follow the horizon and stay beyond the playable terrain.
 const ridges=new T.Group();
 for(let j=0;j<3;j++){
  let v=[],color=[],indices=[],N=960,steps=18;
  let top=new T.Color([0x9eb0c2,0x688496,0x284957][j]),haze=new T.Color(0x92adbb);
  for(let i=0;i<=N;i++){
   let a=i/N*Math.PI*2;
   let relief=10+.46*Math.sin(219*a)+.35*Math.sin(407*a)+6*Math.sin(5*a+j*3)+3*Math.sin(11*a-j)+2*Math.sin(19*a+j*7)+1.4*Math.cos(47*a)+.7*Math.sin(a*133);
   for(let l=0;l<=steps;l++){
    let t=l/steps,r=140-j*27+5*Math.sin(13*a+j)+t*6;
    let y=-39+(39+relief*(1.76-j*.46)-j*2)*t;
    v.push(Math.cos(a)*r,y,Math.sin(a)*r);
    const fold=a+.056*Math.sin(8*a+j)*(1-t);
    const rock=.045*Math.sin(i*37+l*23)+.068*Math.sin(116*fold+l*.31);
    let shade=.83+.11*Math.cos(19*fold+l*.21)+rock+.06*Math.sin(75*fold);
    if(j===0&&y>15+2*Math.sin(75*a))shade+=.22*t;
    if(j===2&&l===steps)v[v.length-2]+=.86*Math.sin(417*a);
    color.push(...top.clone().multiplyScalar(shade).lerp(haze,1-Math.min(.91,Math.max(0,(y+2)/16))).toArray());
    if(i&&l){let k=i*(steps+1)+l,s=steps+1;indices.push(k-s-1,k-s,k,k,k-1,k-s-1)}
   }
  }
  let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(v,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(color,3));geo.setIndex(indices);
  ridges.add(new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false,toneMapped:false})));
 }
 scene.add(ridges);return {sky,ridges};
}

// Toz noktaları kameranın çevresinde, dünya koordinatlarında kalır.
function motes(scene,time){
 const geometry=new T.BufferGeometry(),xyz=[];
 for(let i=0;i<380;i++)xyz.push(Math.sin(i*176.3)*12,(i*.681)%7,Math.cos(i*57.17)*12);
 geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
 const dust=new T.Points(geometry,new T.ShaderMaterial({
  uniforms:{time},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`uniform float time; varying float fade;
   void main(){
    vec3 p=position;
    p.x+=sin(p.z+time*.36);
    p.y+=.44*sin(time*.57+p.x);
    p=mod(p-cameraPosition+vec3(12.,4.,12.),vec3(24.,8.,24.))-vec3(12.,4.,12.);
    vec4 mv=modelViewMatrix*vec4(p,1.);
    fade=(1.-smoothstep(6.,12.,length(p)))*(1.-smoothstep(2.6,4.,abs(p.y)))*smoothstep(.5,2.,-mv.z);
    gl_Position=projectionMatrix*mv;
    gl_PointSize=clamp(19./max(.5,-mv.z),1.,6.);
   }`,
  fragmentShader:`varying float fade;
   void main(){
    float a=1.-smoothstep(.04,.5,length(gl_PointCoord-.5));
    gl_FragColor=vec4(1.,.77,.42,fade*a*.57);
   }`
 }));
 dust.frustumCulled=false;
 scene.add(dust);
 return dust;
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
 let atlas={value:initial},time={value:0},anchor={value:new T.Vector2(1e4,1e4)};
 const loaded=atlasBytes.then(bytes=>{
  if(bytes.byteLength!==256*256*15*4)throw Error('Yüzey paketi eksik');
  let tex=new T.DataArrayTexture(new Uint8Array(bytes),256,256,15);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.minFilter=T.LinearMipmapLinearFilter;
  tex.magFilter=T.LinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;
  atlas.value=tex;initial.dispose();return true;
 }).catch(err=>{console.warn('Ayrıntı dokuları yüklenemedi',err);return false});
 let terrain=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,shadowSide:T.DoubleSide});
 let depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide});
 terrain.onBeforeCompile=s=>sceneryShader(s,atlas,time,false,anchor);
 depth.onBeforeCompile=s=>sceneryShader(s,atlas,time,true,anchor);
 const {sky,ridges}=skyline(scene,atlas,time),lamps=firelight(scene),dust=motes(scene,time);
 let sea=new T.Mesh(new T.PlaneGeometry(650,650),new T.ShaderMaterial({
  uniforms:{surfaces:atlas,time},vertexShader:`varying vec3 site;
  void main(){site=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(site,1.);}`,
  fragmentShader:`varying vec3 site;uniform highp sampler2DArray surfaces;uniform float time;
  void main(){
   vec2 uv=site.xz*vec2(.052,.18);
   vec2 ripple=texture(surfaces,vec3(uv+time*.009,0.)).gb+texture(surfaces,vec3(uv.yx*.44-time*.014,0.)).gb-1.;
   vec3 n=normalize(vec3(ripple.x,1.,ripple.y));
   vec3 eye=normalize(cameraPosition-site);
   float light=pow(max(0.,dot(reflect(-eye,n),normalize(vec3(-.7,.41,-.38)))),95.);
   float horizon=pow(1.-max(dot(n,eye),0.),3.);
   vec3 sea=mix(vec3(.007,.057,.077),vec3(.14,.31,.36),horizon)+ripple.x*.32+vec3(1.,.78,.48)*light;
   gl_FragColor=vec4(mix(sea,vec3(.21,.35,.44),smoothstep(29.,85.,distance(cameraPosition,site))),1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`
 }));
 sea.rotation.x=-Math.PI/2;sea.position.set(90,F.seaLevel,30);sea.renderOrder=20;scene.add(sea);
 return {terrain,depth,loaded,atlas,reflections(renderer){
  // Göğü ve uzak sırtları bir kez yakala. Yakındaki oyuncuları yansımaya sabitleme.
  const backdrop=new T.Scene();
  backdrop.add(new T.Mesh(sky.geometry,sky.material));
  for(const ridge of ridges.children)backdrop.add(new T.Mesh(ridge.geometry,ridge.material));
  const pmrem=new T.PMREMGenerator(renderer);
  try{return pmrem.fromScene(backdrop,.035,.1,230)}
  finally{pmrem.dispose()}
 },update(camera,seconds,x,z){
  if(x!==undefined)anchor.value.set(x,z);
  dust.position.copy(camera.position);
  time.value=seconds;sky.position.copy(camera.position);ridges.position.set(camera.position.x,0,camera.position.z);
  lamps.group.visible=Math.hypot(camera.position.x+12,camera.position.z)<46;
  lamps.fall(seconds);
  lamps.bloom.opacity=.69+.055*Math.sin(seconds*5.5)+.025*Math.sin(seconds*12);
 }};
}

export function dress(mesh,atlas){
 const cape=mesh.name==='Cape';
 if(cape){
  // The cape shares its source material with face wrap and trim.
  mesh.material=mesh.material.clone();
  mesh.receiveShadow=false;
 }
 const mat=mesh.material;
 if(!mat||!['linen','cape','leather','dark','bronze','skin','eye','staff','gem'].includes(mat.name))return;
 if(!mesh.geometry.attributes.normal)mesh.geometry.computeVertexNormals();
 mat.flatShading=false;
 if(mat.name==='gem'){mat.emissive.setHex(0xff8e24);mat.emissiveIntensity=1.2;return}
 if(mat.name==='eye'||mat.name==='skin')return;
 let layer=['linen','cape'].includes(mat.name)?13:mat.name==='bronze'?6:mat.name==='staff'?3:14;
 mat.roughness=layer===6?.46:layer===13?.94:.73;mat.metalness=layer===6?.52:0;
 const tints={linen:0xacc7ca,cape:0x64989b,leather:0xb57949,dark:0x596475,bronze:0xffc679,staff:0x946446};
 mat.color.setHex(tints[mat.name]);
 mat.customProgramCacheKey=()=> 'warden-surface-'+layer+(cape?'-cape':'');
 mat.onBeforeCompile=s=>{
  if(cape)s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',
   'outgoingLight=mix(diffuseColor.rgb*0.62,outgoingLight,0.38);\n#include <opaque_fragment>');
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
    diffuseColor.rgb*=.88+.19*cloth;
    // Pelerindeki işlemeyi bind pozunda tut, kemiklerle birlikte bükülsün.
    vec2 crest=vec2(abs(garment.x),garment.y-1.05);
    float edge=abs(crest.x*1.85+abs(crest.y)-.244);
    float fir=abs(crest.y+.13+crest.x*1.32-.108*floor((crest.y+.13)/.108));
    float stitch=min(edge,abs(edge-.024));
    if(crest.y>-.13&&crest.y<.17&&crest.x<.102-.22*(crest.y+.13)){
     stitch=min(stitch,min(abs(fir-.094),crest.x));
    }
    float gold=1.-smoothstep(.004,.006+fwidth(stitch),stitch);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.59,.344,.102)*(.47+fabric.r),gold);
    float hem=garment.y+.015*sin(garment.x*13.);
    float braid=abs(fract(hem*5.)-.5);
    if(hem<.59 && braid<.072)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.46,.233,.065),.68);
    diffuseColor.rgb+=vec3(.049,.032,.019)*(1.-smoothstep(.18,.64,hem))*fabric.r;
   }
  `.replaceAll('LAYER',String(layer))).replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   normal=normalize(normal+vec3(fabric.gb-.5,0.)*.46);
  `);
 };
 mat.needsUpdate=true;
}

export function actorSurface(atlas){
 const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.87});
 mat.onBeforeCompile=s=>{
  s.uniforms.surfaces=atlas;
  s.vertexShader='varying vec3 localSite;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   localSite=position;
  `);
  s.fragmentShader='varying vec3 localSite;uniform highp sampler2DArray surfaces;\n'+s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 st=vec2(localSite.x+.67*localSite.z,localSite.y);
   vec4 hide=texture(surfaces,vec3(st*4.,diffuseColor.r>.62?13.:14.));
   diffuseColor.rgb*=.46+1.03*hide.r;
   diffuseColor.rgb*=mix(vec3(.47,.52,.57),vec3(.95,1.,1.04),smoothstep(.01,.68,localSite.y));
  `).replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   normal=normalize(normal+vec3(hide.gb-.5,0.)*.37);
  `);
 };
 return mat;
}

// Sırt sadağını tek geometri olarak göğüs kemiğine bağla.
export function quiver(root){
 const chest=root.getObjectByName('Chest');
 if(!chest)return;
 const parts=[];
 function piece(g,hex,x,y,z){
  g.translate(x,y,z);
  const color=new T.Color(hex),data=new Float32Array(g.attributes.position.count*3);
  for(let i=0;i<data.length;i+=3)color.toArray(data,i);
  g.setAttribute('color',new T.BufferAttribute(data,3));
  parts.push(g);
 }
 piece(new T.CylinderGeometry(.102,.071,.61,12),0x643322,0,0,0);
 for(const y of [-.286,-.22,.217,.294]){
  const r=y<0?.08:.106;
  piece(new T.CylinderGeometry(r,r,.026,12),0xd5984d,0,y,0);
 }
 for(let j=0;j<7;j++){
  const x=.064*Math.cos(j*2.4),z=.065*Math.sin(j*2.4),h=.29+j*.022;
  piece(new T.CylinderGeometry(.008,.009,h,5),0xad7739,x,.3+h*.5,z);
  piece(new T.BoxGeometry(.034,.105,.009).rotateY(j*2.4),j%2?0xc46438:0xffdc9c,x,.24+h,z);
 }
 const mesh=new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({vertexColors:true,roughness:.66}));
 mesh.position.set(-.212,-.15,-.307);
 mesh.rotation.z=.32;
 mesh.castShadow=mesh.receiveShadow=true;
 chest.add(mesh);
}
