import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {buildThrone} from './throne.js'
import { path,elevation,mosaicRadius,gallery,landings,landingSize,stairCenter } from './path.js'
import { atmosphere } from './island-sky.js'
import { mosaic } from './island-mosaic.js'

const {sin,cos,PI,hypot}=Math, tau=2*PI
export function createIsland(scene,renderer){
 const updateSky=atmosphere(scene,renderer)
 const root=new T.Group()
 scene.add(root)
 let seed=875
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const textureLoader=new T.TextureLoader(),textures=new Set()
 function surface(name,color,scale=4,options={}){
  function load(suffix){
   const t=textureLoader.load('/assets/masonry/'+name+'_'+suffix+'.jpg')
   t.wrapS=t.wrapT=T.RepeatWrapping
   t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
   t.repeat.setScalar(1/scale)
   if(suffix==='Diffuse')t.colorSpace=T.SRGBColorSpace
   textures.add(t)
   return t
  }
  const arm=load('arm')
  const mat=new T.MeshStandardMaterial({color,map:load('Diffuse'),normalMap:load('nor_gl'),
   roughnessMap:arm,aoMap:arm,aoMapIntensity:.74,normalScale:new T.Vector2(.76,.76),...options})
  // Match texel density on instances with different dimensions.
  mat.onBeforeCompile=s=>{
   s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',`
   #ifdef USE_INSTANCING
    vec3 dims=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
    vec3 axis=abs(normal);
    vec2 scaled=uv*(axis.y>.7?dims.xz:(axis.x>.7?dims.zy:dims.xy));
    #define uv scaled
   #endif
   #include <uv_vertex>
   #ifdef USE_INSTANCING
    #undef uv
   #endif`)
  }
  return mat
 }
 const stone=surface('stone_wall_05',0xd7dbe0,5)
 const slab=surface('cobblestone_floor_03',0xd8d9d6,4)
 const rock=surface('mossy_rock',0xc3cad4,7,{vertexColors:true})
 const lawn=surface('sparse_grass',0xb9bc7b,7,{vertexColors:true})
 const bark=surface('tree_bark_03',0xb39b7f,3)
 const brass=stone.clone();brass.color.set(0xe0ab58);brass.metalness=.53;brass.roughness=.8
 const pine=bark.clone();pine.side=T.DoubleSide;pine.color.set(0xffffff)
 const cube=new RoundedBoxGeometry(1,1,1,1,.026)
 const box=new T.BoxGeometry()
 const cylinder=new T.CylinderGeometry(1,1,1,32)
 const cone=new T.ConeGeometry(1,1,8)
 const batches=new Map(),dummy=new T.Object3D()
 const gateway=new T.Group(),tunnel=new T.Group()
 root.add(gateway,tunnel)
 function add(g,m,x,y,z,width,height,depth,ry=0,color=0xffffff,rz=0,rx=0,parent=root){
  // The gallery is always over 20 m from the combat ring.
  // Group the near bevels by stair landing and the distant bays by octant.
  if(g===cube&&z<55&&m===stone&&Math.hypot(x,z)>52)g=box
  const sector=g===cube?Math.floor(z/27):g===box&&m===stone?Math.floor(Math.atan2(x,z)*4/PI):0
  const key=sector+'/'+g.id+'/'+m.id+'/'+parent.id
  if(!batches.has(key))batches.set(key,{g,m,parent,list:[]})
  dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz,'YXZ')
  dummy.scale.set(width,height,depth);dummy.updateMatrix()
  batches.get(key).list.push([dummy.matrix.clone(),new T.Color(color)])
 }
 function mesh(g,m,cast=true){
  const o=new T.Mesh(g,m)
  o.castShadow=cast;o.receiveShadow=true;root.add(o)
  return o
 }
 const centre=stairCenter
 const radius=a=>72+2.3*sin(7*a)+1.6*sin(12*a+2)+1.8*cos(a*19)
 // Split the upper terrace into a grass rim and a stone disk, recessing the south stair.
 function terrace(min,max,rings,m){
  const points=[],uv=[],indices=[],colors=[]
  const steps=288
  for(let j=0;j<=rings+(max?0:1);j++){
   for(let i=0;i<=steps;i++){
    const a=tau*i/steps,r=min+(max||radius(a)-min)*Math.min(j,rings)/rings
    const x=r*sin(a),z=r*cos(a),edge=Math.abs(x-centre(z))
    let y=max?35:32+.43*sin(x*.45)*cos(z*.69)+.38*rand()
    if(z>53&&edge<4.4)y=Math.min(y,elevation(x,z)-.22+Math.max(0,edge-2.8)*1.9)
    if(j>rings)y=-2
    points.push(x,y,z);uv.push(x,j>rings?z-30:z)
    const tint=new T.Color(0x777059).lerp(new T.Color(0xfff9dc),.52+.22*cos(x*.46)*sin(z*.36)+rand()*.2)
    colors.push(tint.r,tint.g,tint.b)
    if(j&&i){
     const k=points.length/3-1,l=k-steps-1
     indices.push(k,l,l-1,k,l-1,k-1)
    }
   }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(indices);g.computeVertexNormals();mesh(g,m,false)
 }
 terrace(0,60,30,slab)
 terrace(56,null,17,lawn)
 const art=mosaic()
 textures.add(art)
 const tiles=slab.clone()
 tiles.color.set(0xffffff);tiles.normalScale.setScalar(.38)
 tiles.onBeforeCompile=s=>{
  s.uniforms.inlay={value:art}
  s.fragmentShader='uniform sampler2D inlay;\n'+s.fragmentShader.replace('#include <map_fragment>',`
   vec4 pattern=texture2D(inlay,vMapUv*4.);
   diffuseColor.rgb*=pattern.rgb*(.52+texture2D(map,vMapUv*87.).rgb*2.);
  `)
  s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',`
   #include <uv_vertex>
   vNormalMapUv*=87.;vRoughnessMapUv*=87.;vAoMapUv*=87.;
  `)
 }
 tiles.polygonOffset=true;tiles.polygonOffsetFactor=-1;tiles.polygonOffsetUnits=-1
 const disk=mesh(new T.CircleGeometry(mosaicRadius,192).rotateX(-PI/2),tiles,false)
 disk.position.y=35.012
 // Individual erosion profiles give the cliff crown an irregular silhouette.
 const crags=[]
 for(let k=0;k<6;k++){
  const g=new T.CylinderGeometry(.83,1,1,7,4,false).toNonIndexed()
  const pos=g.attributes.position,colors=[]
  for(let i=0;i<pos.count;i++){
   const x=pos.getX(i),z=pos.getZ(i),y=pos.getY(i)
   const d=.96+.12*sin(x*8+z*4+k)+.07*cos(y*9+z*2+k)
   pos.setXYZ(i,x*d+y*.15,y-.04*sin(z*4+x*2+k),z*d)
   const c=new T.Color(0x686c75).lerp(new T.Color(0xffffed),.54+y*.9)
   if(y>.4)c.lerp(new T.Color(0xb5b76b),.55)
   colors.push(c.r,c.g,c.b)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.computeVertexNormals();crags.push(g)
 }
 function cliff(x,z,w,h,d,angle=0,lean=0){
  add(crags[Math.floor(rand()*6)],rock,x,h*.5-2,z,w,h+4,d,angle,rand()<.4?0xacaeb6:0xe4e1d8,lean)
 }
 for(let i=0;i<122;i++){
  const a=i*tau/122,r=radius(a)-3,x=r*sin(a),z=r*cos(a)
  const access=z>50&&Math.abs(x)<11
  cliff(x,z,5+rand()*2,access?elevation(x,z+8)-3:29+rand()*2.35,7,a,.085*(rand()-.5))
  const dist=r+7+rand()*6
  if(!access)cliff(dist*sin(a),dist*cos(a),3+rand()*5,3+rand()*21,5,a,(rand()-.5)*.48)
 }
 for(let i=0;i<140;i++){
  const a=rand()*tau,r=78+rand()*19
  if(cos(a)>.92)continue
  cliff(r*sin(a),r*cos(a),1+rand()*4,rand()**3*9,1+rand()*4,a,.22)
 }
 const [,dockEnd,dockY]=path[0],dockStart=path[1][1],dockLen=dockEnd-dockStart,dockMid=(dockEnd+dockStart)/2
 const [,archZ,archY]=landings[0]
 // Keep the gallery's decorative seed independent of the shorter approach.
 const approachSeed=seed
 for(let z=69;z<dockStart;z+=3.1){
  const h=elevation(centre(z),z)
  cliff(centre(z),z,6,h-4.7,5)
  for(const side of [-1,1]){
   const offset=8.6+rand()*2
   cliff(centre(z)+side*offset,z,4.3,h-3+rand()*3.5,5,rand()*.5)
   cliff(centre(z)+side*(offset+5),z,4.6,h*.62,5,rand(),side*.2)
  }
 }

 // The dock rests on paired piers with stone lintels and weathered capstones.
 const ash=0x969899,trim=0xffedc5,iron=0x575964
 add(box,stone,0,dockY-.33,dockMid,6,.59,dockLen,0,iron)
 for(let i=0;i<dockLen;i++){
  for(let j=0;j<3;j++){
   add(cube,slab,-2+j*2,dockY-.26,dockEnd-.5-i,1.99,.52,.994,0,rand()<.3?0xc9c2b0:0xffffff)
  }
 }
 for(const s of [-1,1]){
  const x=2.8*s
  add(box,stone,x,dockY-.64,dockMid,.52,.52,dockLen,0,iron)
  for(let j=0;j<3;j++){
   const z=dockEnd-.5-5*j,h=j%2===0?1.42:.45
   add(cube,stone,x,(dockY-2)/2,z,1.1,dockY+2,1.3,0,ash)
   add(cube,stone,x,dockY+h/2,z,.68,h,.7)
   add(cube,slab,x,dockY+.03+h,z,.89,.21,.89,0,trim)
   add(cube,stone,x,dockY-.17+h,z,.78,.12,.78,0,iron)
   if(j!==2)for(const side of [-1,1])add(cube,stone,x,dockY-1.23,z-2.5+side*1.46,.48,.4,1.75,0,ash,-0,side*.58)
  }
 }
 // Square landings with flush coping and a continuous foundation under the joints.
 const half=landingSize/2,tile=landingSize/4
 for(const [x,z,y] of landings){
  add(box,stone,x,y-3.5075,z,landingSize,6.985,landingSize,0,ash)
  if(z===landings[1][1])for(const side of [-1,1]){
   add(box,stone,side*3.58,y-2.54,z,1.4,5,1.54,0,ash)
   add(cube,stone,side*3.58,y-.15,z,1.63,.3,1.79,0,trim)
  }
  for(let u=0;u<4;u++)for(let v=0;v<4;v++){
   add(cube,slab,x+(u-1.5)*tile,y-.12,z+(v-1.5)*tile,tile-.006,.24,tile-.006,0,(u+v)%2?0xeee8da:0xfffceb)
  }
  for(const s of [-1,1]){
   add(cube,stone,x+s*(half-.21),y+.045,z,.42,.34,landingSize,0,ash)
   for(const end of [-1,1])add(cube,stone,x+s*(half-.48),y+.045,z+end*(half-.22),.54,.34,.44,0,ash)
  }
 }
 // Rectangular treads meet both landing edges at right angles.
 for(let k=2;k<path.length-1;k++){
  const [x,z,y]=path[k-1],[,bz,by]=path[k]
  if(landings.some(([lx,lz])=>lx===x&&lz===(z+bz)/2))continue
  const lower=z>path[6][1]
  const len=z-bz,n=Math.ceil(Math.max((by-y)/(lower?.215:.17),len/.68)),d=len/n

  const span=4.8,side=.53
  for(let i=0;i<n;i++){
   const t=(i+.5)/n,xx=x,zz=z-len*t,yy=y+(by-y)*t
   add(box,stone,xx,yy-3.59,zz,span,6.8,d,0,ash)
   add(cube,slab,xx,yy-.13,zz,span,.26,d,0,rand()<.25?0xd6cebd:0xfffceb)
   if(lower)continue
   for(const s of [-1,1]){
    const px=xx+s*(span/2-side/2)
    add(cube,stone,px,yy-.12,zz,side,.59,d,0,ash)
    if(i%14===6&&i<n-3){
     add(cube,stone,px,yy+.48,zz,.62,.96,.69,0)
     add(cube,slab,px,yy+.99,zz,.76,.16,.83,0,trim)
    }
   }
  }
 }
 // Carved sea arch straddling the first landing.
 for(const s of [-1,1]){
  cliff(s*5.8,archZ,2.8,archY+9.2,4,0,-s*.08)
  add(crags[2],rock,s*3.8,archY+9.15,archZ,2.2,5.7,3.1,0,0xddd8c5,s*.76,0,tunnel)
 }
 add(crags[3],rock,0,archY+11.08,archZ,3.5,2.72,3.2,0,0xddd8c5,0,0,tunnel)
 seed=approachSeed
 // Original random draws: 16 rock groups, dock tiles, lower and upper steps, arch.
 for(let i=0;i<16*20+66+181+21+4;i++)rand()
 // Select a local radial frame once for each gallery bay.
 function radial(angle,radius){
  const sa=sin(angle),ca=cos(angle)
  return (g,m,x,y,z,w,h,d,color=0xffffff,rz=0,parent=root)=>
   add(g,m,sa*(radius+z)+ca*x,y,ca*(radius+z)-sa*x,w,h,d,angle,color,rz,0,parent)
 }
 const count=gallery.count, span=2*gallery.radius*Math.tan(PI/count)
 for(let i=0;i<count;i++){
  const a=i*tau/count,put=radial(a,gallery.radius),gate=i===0
  const top=gate?45:43.5,base=gate?32:35
  for(const [y,w,h,d,col] of [[33.1,span+.25,3.7,2,ash],[35.34,span+.14,.74,2.1,ash],[35.84,span+.14,.26,gallery.depth,trim]]){
   if(!gate)put(box,stone,0,y,0,w,h,d,col)
  }
  put(cube,stone,-span/2,(base+40.2)/2,0,1.25,40.2-base,1.58)
  for(const [y,w,h,col] of [[35.69,1.9,1.22,ash],[36.35,1.72,.22,trim],[39.72,1.44,.18,ash],[39.96,1.76,.32,trim]]){
   put(cube,stone,-span/2,y,0,w,h,w+.27,col)
  }
  const parent=gate?gateway:root
  const rr=gate?3.95:3.43,cy=gate?41:40
  for(let j=0;j<15;j++){
   const b=PI*((j+.5)/15-.5)
   put(cube,stone,rr*sin(b),cy+rr*cos(b),0,rr*.24,j===7?1.24:.84,j===7?2.06:1.75,j===7?trim:0xe3ddd5,-b,parent)
   if(!gate&&Math.abs(b)>.36){
    const low=cy+rr*cos(b)+.26
    put(box,stone,rr*sin(b),(low+43.68)/2,0,.74,43.68-low,1.38,ash,0,parent)
   }
  }
  put(box,stone,0,top+.39,0,span+.2,1.32,1.87,0xd5cdbc,0,parent)
  put(box,stone,0,top+1.07,0,span+.22,.26,2.16,trim,0,parent)
  for(let j=0;j<8;j++)put(box,stone,(j-3.5)*span/8,top+1.95,0,.27,1.61,.48,ash,0,parent)
  put(box,stone,0,top+2.8,0,span+.2,.31,.73,trim,0,parent)
  put(cube,stone,-span/2,top+1.93,0,.78,1.89,.98)
  if(gate)for(const side of [-1,1]){
   put(cube,stone,side*4.08,38.55,.62,1.78,13.1,2.35)
   for(const y of [32.5,33.5,40.5,44.9,46.25])put(cube,slab,side*4.08,y,.62,2.28,.54,2.72,trim)
   put(cone,stone,side*4.08,47.04,.62,.98,1.92,.98)
  }
 }
 buildThrone({add,mesh,box,cylinder,cone,stone,slab,brass})

 // Broken evergreen boughs, shared among all trees.
 const branches=[]
 for(let j=0;j<3;j++){
  const points=[]
  for(let i=0;i<22;i++){
   const a=tau*i/22,b=a+.48,h=rand()*.4-.52,r=.67+.33*rand()
   points.push(0,.5,0,r*sin(a),h,r*cos(a),.89*sin(b),h+.12,.89*cos(b))
   points.push(.15*sin(a),.23,.15*cos(a),r*sin(a),h,r*cos(a),.57*sin(a-.31),h+.21,.57*cos(a-.31))
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  const uv=[];for(let i=0;i<points.length;i+=9)uv.push(.5,1,0,0,1,0);geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();branches.push(geo)
 }
 function tree(x,y,z,h){
  add(cylinder,bark,x,y+h*.42,z,.035*h,h*.89,.035*h)
  for(let j=0;j<9;j++){
   const r=h*(.26-.022*j)
   add(branches[j%3],pine,x,y+h*(.28+.077*j),z,r,h*.33,r,rand()*tau,[0x203c32,0x345541,0x486b47][Math.floor(j/3)])
  }
 }
 for(let i=0;i<85;i++){
  const a=rand()*tau,r=62+rand()*5
  if(cos(a)>.91&&Math.abs(sin(a))<.18)continue
  tree(r*sin(a),31.42,r*cos(a),3+rand()**2*10)
 }
 const flames=[],lamps=[]
 const flareCanvas=document.createElement('canvas')
 flareCanvas.width=flareCanvas.height=128
 const c=flareCanvas.getContext('2d'),gradient=c.createRadialGradient(64,64,0,64,64,64)
 gradient.addColorStop(0,'#ffefa4');gradient.addColorStop(.2,'#ff8b2288');gradient.addColorStop(1,'#ff420000')
 c.fillStyle=gradient;c.fillRect(0,0,128,128)
 const flare=new T.CanvasTexture(flareCanvas)
 textures.add(flare)
 const glow=new T.SpriteMaterial({map:flare,blending:T.AdditiveBlending,depthWrite:false,transparent:true})
 const fire=new T.MeshStandardMaterial({color:0x823513,emissive:0xff7a21,emissiveIntensity:4.1,roughness:1})
 const sparks=new T.BufferGeometry(),seeds=[]
 const embers=new T.ShaderMaterial({
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{clock:{value:0}},
  vertexShader:`uniform float clock;varying float fade;
   void main(){
    float seed=float(gl_VertexID)*36.57;
    float f=fract(clock*(.46+.12*sin(seed))+seed);
    vec3 q=position+vec3(.22*sin(seed+f*5.)+.32*f,1.85*f,.2*cos(seed+f*6.));
    vec4 v=modelViewMatrix*vec4(q,1.);gl_Position=projectionMatrix*v;
    gl_PointSize=clamp(35./max(.5,-v.z),1.,4.);
    fade=sin(f*3.14159)*smoothstep(0.,.02,1./max(.5,-v.z));
   }`,
  fragmentShader:`varying float fade;void main(){gl_FragColor=vec4(1.,.41,.09,fade*(1.-smoothstep(.1,.5,length(gl_PointCoord-.5))));}`
 })
 const flameShape=new T.OctahedronGeometry(1,1)
 function torch(x,y,z){
  add(cube,stone,x,y+.74,z,1.11,1.48,1.11,0,ash)
  add(cube,slab,x,y+1.51,z,1.38,.24,1.38,0,trim)
  add(cone,brass,x,y+1.93,z,.78,.69,.78,0,0xffffff,PI)
  flameAt(x,y,z)
 }
 function flameAt(x,y,z,size=1){
  const flame=mesh(flameShape,fire,false)
  flame.position.set(x,y+2.78,z);flame.userData.size=size
  const sprite=new T.Sprite(glow)
  sprite.raycast=()=>{}
  sprite.position.copy(flame.position);sprite.scale.setScalar(3.2*size);root.add(sprite)
  flames.push(flame);for(let i=0;i<15;i++)seeds.push(x,y+2.9,z)
 }
 for(const s of [-1,1]){
  torch(s*3.83,32,62.35)
  flameAt(s*3.93,38.04,-46.99,.55)
  torch(s*3.47,dockY-.1,dockStart)
  torch(s*3.68,landings[1][2],landings[1][1])
 }
 sparks.setAttribute('position',new T.Float32BufferAttribute(seeds,3));root.add(new T.Points(sparks,embers))
 for(let i=0;i<3;i++){
  const lamp=new T.PointLight(0xff8129,29,9)
  root.add(lamp);lamps.push(lamp)
 }
 for(const {g,m,parent,list} of batches.values()){
  const batch=new T.InstancedMesh(g,m,list.length)
  list.forEach(([matrix,tint],i)=>{batch.setMatrixAt(i,matrix);batch.setColorAt(i,tint)})
  batch.receiveShadow=true;batch.castShadow=true
  batch.computeBoundingSphere()
  parent.add(batch)
 }
 batches.clear()
 function update(time,player,camera){
  updateSky(time,player,camera);embers.uniforms.clock.value=time
  gateway.visible=!(camera.position.z>57&&camera.position.z<64&&Math.abs(camera.position.x)<5)
  tunnel.visible=!(Math.abs(camera.position.z-archZ)<5&&Math.abs(camera.position.x)<6)
  for(let i=0;i<flames.length;i++){
   const f=flames[i],t=time*9+i*11
   f.scale.set(.39,.84+.13*sin(t)+.11*cos(t*2.4),.38).multiplyScalar(f.userData.size)
   f.rotation.z=.16*sin(t)
  }
  for(let i=0;i<lamps.length;i++){
   const lamp=lamps[i]
   let distance=Infinity
   for(const flame of flames){
    if((i>0&&lamps[0].position.equals(flame.position))||(i>1&&lamps[1].position.equals(flame.position)))continue
    const d=flame.position.distanceToSquared(player)
    if(d<distance){distance=d;lamp.position.copy(flame.position)}
   }
   lamp.intensity=26+4*sin(time*9+i)+3*sin(time*17)
  }
 }
 update.dispose=()=>{
  const resources=new Set(textures)
  root.traverse(o=>{
   if(o.isInstancedMesh)o.dispose()
   if(o.geometry&&!o.isSprite)resources.add(o.geometry)
   if(o.material)resources.add(o.material)
  })
  for(const item of resources)item.dispose()
  root.removeFromParent()
  updateSky.dispose()
 }
 return update
}

