import * as T from 'three'

const noise = `
float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.005837))));}
float n(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float waves(vec2 p){
 mat2 r=mat2(1.62,1.23,-1.23,1.62);
 return .54*n(p)+.27*n(r*p)+.13*n(r*r*p)+.06*n(r*r*r*p);
}
`
export function atmosphere(scene,renderer){
 const light = new T.Vector3(-58,83,42)
 const sun = new T.DirectionalLight(0xffe3b3,3.05)
 const fogColor = new T.Color(0xb8d7df)
 scene.fog=new T.FogExp2(fogColor,.00295)
 const fill=new T.HemisphereLight(0xd2edff,0xb69b79,.78)
 scene.add(sun,sun.target,fill)
 sun.castShadow=true
 const shadow=sun.shadow, size=Math.min(renderer.capabilities.maxTextureSize,2048)
 shadow.mapSize.set(size,size)
 Object.assign(shadow.camera,{left:-45,right:45,top:45,bottom:-45,near:1,far:210})
 shadow.camera.updateProjectionMatrix()
 shadow.bias=-.0002
 shadow.normalBias=.036
 const w=light.clone().normalize(),u=new T.Vector3().crossVectors(sun.up,w).normalize()
 const v=new T.Vector3().crossVectors(w,u),pixel=90/size
 const sky=new T.Mesh(new T.SphereGeometry(1,32,16),new T.ShaderMaterial({
  uniforms:{sunDir:{value:w},horizon:{value:fogColor}},
  side:T.BackSide,depthWrite:false,
  vertexShader:`varying vec3 dir;
   void main(){dir=position; gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;}`,
  fragmentShader:`varying vec3 dir;uniform vec3 sunDir,horizon;
   ${noise}
   void main(){
    vec3 d=normalize(dir);
    float glare=max(0.,dot(d,sunDir));
    vec3 col=mix(horizon,vec3(.051,.25,.52),pow(clamp(d.y*1.3,0.,1.),.7));
    vec2 p=d.xz/max(.035,d.y)*2.2;
    float c=waves(p)+.17*waves(p*4.);
    col=mix(col,vec3(1.4,1.36,1.24)*(.67+.46*c),smoothstep(.54,.8,c)*smoothstep(.015,.19,d.y));
    col+=vec3(1.,.84,.53)*(.45*pow(glare,15.)+4.*pow(glare,500.));
    gl_FragColor=vec4(col,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 }))
 sky.frustumCulled=false
 const envScene=new T.Scene()
 envScene.add(sky)
 const pmrem=new T.PMREMGenerator(renderer)
 const env=pmrem.fromScene(envScene,.035)
 pmrem.dispose()
 scene.environment=env.texture
 scene.environmentIntensity=.52
 scene.add(sky)
 const time={value:0}
 const sea=new T.Mesh(new T.PlaneGeometry(1600,1600).rotateX(-Math.PI/2),new T.ShaderMaterial({
  uniforms:{time,horizon:{value:fogColor},sunDir:{value:w}},
  vertexShader:`varying vec3 pos;
  void main(){pos=position;gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);}`,
  fragmentShader:`varying vec3 pos;uniform float time;uniform vec3 horizon,sunDir;
  ${noise}
  void main(){
   vec2 p=pos.xz;
   vec3 eye=normalize(cameraPosition-pos);
   float range=length(cameraPosition-pos);
   vec2 m=vec2(p.x*.46,p.y*1.12);
   float h=waves(m+time*.34)+waves(.57*m-time*.23);
   vec2 drift=vec2(time*.24,-time*.21);
   vec2 slope=vec2(n(m+drift),n(m*.72-drift+18.))-.5;
   slope+=.35*vec2(sin(p.x*1.15+p.y*.72+time),cos(p.y*1.43-time*1.12));
   vec3 normal=normalize(vec3(slope.x*.155,1.,slope.y*.19));
   normal=normalize(mix(normal,vec3(0,1,0),smoothstep(15.,135.,range)*.89));
   float r=min(length(p)-79.,length((p-vec2(0.,93.))*vec2(1.3,.74))-21.);
   float shallow=1.-smoothstep(-4.,29.,r+h*4.);
   vec3 water=mix(vec3(.009,.09,.145),vec3(.025,.22,.23),shallow)*(.55+.45*h);
   float fres=pow(1.-clamp(dot(normal,eye),0.,1.),4.);
   water=mix(water,vec3(.25,.43,.52),.68*fres);
   water+=vec3(3.,2.7,2.)*pow(max(0.,dot(reflect(-eye,normal),sunDir)),96.);
   float foam=1.-smoothstep(.5,3.4,abs(r+2.2*h+sin(time*1.7)));
   float swell=sin(1.85*r+time*1.2+3.*h);
   foam=max(foam,.67*smoothstep(.68,1.,swell)*(1.-smoothstep(1.,14.,abs(r))));
   water+=.034*vec3(.35,.69,.77)*(h-.75)+vec3(.016,.032,.041)*swell*shallow;
   water=mix(water,vec3(.79,.94,.96),foam*smoothstep(.72,1.18,h));
   gl_FragColor=vec4(mix(water,horizon,smoothstep(65.,510.,range)),1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`
 }))
 scene.add(sea)
 function update(t,player,camera){
  time.value=t
  const c=sun.target.position.copy(player)
  for(const axis of [u,v]){
   const d=c.dot(axis)
   c.addScaledVector(axis,Math.round(d/pixel)*pixel-d)
  }
  sun.position.copy(c).add(light)
  sea.position.y=0
 }
 update.dispose=()=>{
  scene.remove(sky,sea,sun,sun.target,fill)
  for(const o of [sky,sea]){o.geometry.dispose();o.material.dispose()}
  env.dispose();sun.shadow.dispose();scene.environment=null;scene.fog=null
 }
 return update
}
