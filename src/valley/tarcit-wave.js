import { prepareGround, groundY } from '../boss/TarcitGround.js';
import * as T from 'three'


// Low horizontal glow and a vertical sheet of branching arcs share the hit radii.
const segments = 1152
const vertexShader = `
 varying vec2 coord;
 varying vec2 world;
 void main(){
   coord=uv;
   world=position.xz;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`
const fragmentShader = `
 varying vec2 coord;
 varying vec2 world;
 uniform float time, fade;
 float hash(vec2 p){return fract(sin(dot(p,vec2(17.13,91.7)))*17341.7);}
 float noise2(vec2 p){
   vec2 i=floor(p), f=fract(p);
   return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
              mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
 }
 float glow(float x,float w){
   float aa=max(.0001,fwidth(x));
   return (1.-smoothstep(w*.3,w+aa,abs(x)))*min(1.,2.*w/aa);
 }
 void main(){
   vec2 p=world*1.7+time*vec2(1.3,-.92);
   float n=noise2(p)*.68+noise2(p*3.)*.23+noise2(p*9.)*.09;
   float y=coord.y;
   #ifdef ARC
     float h=.045+.92*n*n;
     float line=glow(y-h,.026)+.62*glow(y-.09-.38*noise2(p*2.2),.016);
     float halo=glow(y-h,.17)*.27+pow(1.-y,5.)*.53;
     float mask=1.-smoothstep(.86,1.,y);
   #else
     float d=y-.5;
     float line=glow(d,.048)+.72*glow(d-(n-.5)*.78,.012);
     float halo=pow(max(0.,1.-2.*abs(d)),2.)*(.6+n*.55);
     float mask=1.-smoothstep(.39,.5,abs(d));
   #endif
   vec3 light=vec3(1.,.43,.075)*halo+vec3(1.,.82,.4)*line;
   gl_FragColor=vec4(light,fade*mask);
 }`

export function createWave(scene){
 const root=new T.Group()
 root.visible=false
 root.name='Tarcit impact'
 scene.add(root)
 const uniforms={time:{value:0},fade:{value:0}}
 const dirs=new Float32Array((segments+1)*2)
 for(let i=0;i<=segments;i++){
   const a=i*Math.PI*2/segments
   dirs[i*2]=Math.cos(a)
   dirs[i*2+1]=Math.sin(a)
 }
 function sheet(arc){
   const geo=new T.PlaneGeometry(1,1,segments,arc?1:8)
   const pos=geo.attributes.position.setUsage(T.DynamicDrawUsage)
   const mat=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,
     defines:arc?{ARC:1}:{},side:T.DoubleSide,transparent:true,
     depthWrite:false,blending:T.AdditiveBlending,toneMapped:false})
   mat.forceSinglePass=true
   const mesh=new T.Mesh(geo,mat)
   mesh.frustumCulled=false
   prepareGround(mesh)
   root.add(mesh)
   return (inner,outer)=>{
     mesh.visible=outer>inner
     if(!mesh.visible)return
     for(let j=0,k=0;j<=(arc?1:8);j++){
       const radius=arc?(inner+outer)*.5:outer-(outer-inner)*j/8
       for(let i=0;i<=segments;i++,k++){
         const x=dirs[i*2]*radius,z=dirs[i*2+1]*radius
         const y=groundY(x,z)
         pos.setXYZ(k,x,y+(arc && !j ? .55 : .088),z)
       }
     }
     pos.needsUpdate=true
   }
 }
 const ground=sheet(false), arc=sheet(true)
 let seed=763
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 // Broken tapered strips remain after the flash.
 const cracks=[]
 for(let i=0;i<17;i++){
   let a=(i+random()*.73)*Math.PI*2/17,x=0,z=0
   for(let j=0;j<9;j++){
     const b=a+(random()-.5)*1.24, length=.1+random()*.43
     const dx=Math.cos(b),dz=Math.sin(b),w=.006*(9-j)
     const nx=x+dx*length,nz=z+dz*length
     cracks.push(x-dz*w,0,z+dx*w,x+dz*w,0,z-dx*w,nx+dz*w*.7,0,nz-dx*w*.7,
       x-dz*w,0,z+dx*w,nx+dz*w*.7,0,nz-dx*w*.7,nx-dz*w*.7,0,nz+dx*w*.7)
     x=nx;z=nz
   }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(cracks,3))
 const scar=new T.Mesh(geo,new T.MeshBasicMaterial({color:0x20150e,transparent:true,
   side:T.DoubleSide,depthWrite:false}))
 prepareGround(scar,3)
 scar.position.y=groundY(0,0)+.022
 scar.material.forceSinglePass=true
 root.add(scar)
 const dummy=new T.Object3D()
 function batch(geometry,material,count){
   const mesh=new T.InstancedMesh(geometry,material,count)
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
   mesh.frustumCulled=false
   root.add(mesh)
   return mesh
 }
 const rocks=batch(new T.DodecahedronGeometry(1),new T.MeshStandardMaterial({color:0x665341,roughness:1}),36)
 const shadow=batch(new T.CircleGeometry(1,9).rotateX(-Math.PI/2),
   new T.MeshBasicMaterial({color:0x120e0a,transparent:true,depthWrite:false}),rocks.count)
 prepareGround(shadow,3)
 const sparks=batch(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:0xffb837,
   blending:T.AdditiveBlending,transparent:true,depthWrite:false,toneMapped:false}),84)
 const dust=batch(new T.PlaneGeometry(),new T.ShaderMaterial({
   transparent:true,depthWrite:false,uniforms,
   vertexShader:`
     varying vec2 v;
     void main(){
       v=uv*2.-1.;
       vec4 c=modelViewMatrix*instanceMatrix[3];
       c.xy+=position.xy*vec2(instanceMatrix[0][0],instanceMatrix[1][1]);
       gl_Position=projectionMatrix*c;
     }`,
   fragmentShader:`
     varying vec2 v;
     uniform float time;
     void main(){
       float a=max(0.,1.-dot(v,v));
       float flash=exp(-12.*time);
       gl_FragColor=vec4(mix(vec3(.59,.49,.37),vec3(1.,.76,.32),flash),
         a*a*(.15+.45*flash)*(1.-smoothstep(.18,1.45,time)));
     }`}),28)
 const particles=Array.from({length:rocks.count+sparks.count+dust.count},()=>{
   const a=random()*Math.PI*2
   return {x:Math.cos(a),z:Math.sin(a),speed:1+random()*4,size:.035+random()**2*.14,
     life:.4+random()*.84,spin:random()*16-8}
 })
 function put(mesh,i,x,y,z,w,h,d,angle=0){
   dummy.position.set(x,y,z)
   dummy.scale.set(w,h,d)
   dummy.rotation.set(angle*.74,angle,angle*.32)
   dummy.updateMatrix()
   mesh.setMatrixAt(i,dummy.matrix)
 }
 function debris(age){
   let k=0
   for(let i=0;i<rocks.count;i++){
     const p=particles[k++], t=Math.min(age,p.life),r=.23+p.speed*t
     const x=p.x*r,z=p.z*r,h=4.905*t*(p.life-t),s=p.size*Math.min(1,(4.2-age)*2)
     put(rocks,i,x,35.014+h+s*.62,z,s,s*.67,s*1.34,t*p.spin)
     put(shadow,i,x,groundY(x,z)+.018,z,s*1.45,1,s*1.12)
   }
   rocks.instanceMatrix.needsUpdate=shadow.instanceMatrix.needsUpdate=true
   for(let i=0;i<sparks.count;i++){
     const p=particles[k++], t=age/p.life,r=p.speed*age*1.4,s=Math.max(0,1-t)
     put(sparks,i,p.x*r,35.04+6*t*s,p.z*r,.024*s,.119*s,.024*s,p.spin)
   }
   sparks.instanceMatrix.needsUpdate=true
   for(let i=0;i<dust.count;i++){
     const p=particles[k++], r=.22+p.speed*(1-Math.exp(-age*2)),s=.7+age*1.6
     put(dust,i,p.x*r,35.2+p.size*age*4,p.z*r,s,s*.77,1)
   }
   dust.instanceMatrix.needsUpdate=true
 }
 return {
   update(age,rInner,rOuter){
     root.visible=age>=0&&age<=4.2
     if(!root.visible)return
     uniforms.time.value=age
     uniforms.fade.value=Math.min(1,(4.2-age)*5)
     scar.material.opacity=.88*Math.min(1,4.2-age)
     shadow.material.opacity=.44*Math.min(1,4.2-age)
     sparks.visible=age<1.25
     dust.visible=age<1.45
     ground(rInner,rOuter)
     arc(rInner,rOuter)
     debris(age)
   },
   dispose(){
     root.removeFromParent()
     for(const mesh of root.children){
       if(mesh.isInstancedMesh)mesh.dispose()
       mesh.geometry.dispose()
       mesh.material.dispose()
     }
     root.clear()
   }
 }
}

