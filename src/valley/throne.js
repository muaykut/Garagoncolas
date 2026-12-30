import * as T from 'three'
import {throne as plan,nave} from './path.js'
import {spire} from './spire.js'

// Cut each course into radial stones. Shared arc samples keep the bevels tangent.
function staircase(mesh,stone){
 const xyz=[],uv=[],colors=[],indices=[]
 const {radius,steps,rise,run,z}=plan
 function row(r,h,a,tint){
  const x=Math.sin(a)*r,d=Math.cos(a)*r
  xyz.push(x,35+h,z+d)
  uv.push(x+.32*h,d+.55*h)
  colors.push(tint,tint*.99,tint*.96)
 }
 for(let j=0;j<steps;j++){
  const outer=radius-run*j,top=rise*(j+1)
  const rings=j===steps-1?Math.ceil(outer/run):1
  for(let k=0;k<rings;k++){
   const r=outer-k*run,inner=Math.max(0,r-run),n=Math.max(6,Math.round(Math.PI*r/1.08))
   const profile=[[r-.035,top-.07,.5],[r,top-.045,.82],[r,top-.022,.92],[r-.032,top,1],[inner,top,.81]]
   if(!k)profile.unshift([r-.035,top-rise-.01,.38])
   else profile.splice(0,4,[r,top-.018,.58],[r-.018,top,1])
   for(let i=0;i<n;i++){
    const tint=.76+.18*Math.sin(738*i+43*j+12*k)
    for(let t=0;t<=4;t++){
     const a=-Math.PI/2+Math.PI*(i+t/4)/n
     for(let p=0;p<profile.length;p++){
      const [rad,y,c]=profile[p],edge=t===0||t===4
      const v=xyz.length/3,w=v-profile.length
      row(rad,y-(edge?.019:0),a,c*tint*(edge?.68:1))
      if(t&&p)indices.push(w-1,v-1,v,w-1,v,w)
     }
    }
    // Flat ends close the exposed edges of the half-circle.
    if((i===0||i===n-1)&&!k){
     const a=i===0?-Math.PI/2:Math.PI/2,b=xyz.length/3
     row(r,0,a,.48);row(r,top,a,.7);row(inner,top,a,.62);row(inner,0,a,.46)
     indices.push(b,b+1,b+2,b,b+2,b+3)
    }
   }
  }
 }
 const geo=new T.BufferGeometry()
 for(const [name,arr,n] of [['position',xyz,3],['uv',uv,2],['color',colors,3]])geo.setAttribute(name,new T.Float32BufferAttribute(arr,n))
 geo.setIndex(indices);geo.computeVertexNormals()
 const mat=stone.clone();mat.vertexColors=true;mat.side=T.DoubleSide
 mesh(geo,mat).name='Yarım daire sunak merdiveni'
}

export function buildThrone(parts){
 const {add,mesh,box,brass,cone}=parts
 // Cool limestone under the north gallery, with diffuse sky fill in the recesses.
 const stone=parts.stone.clone()
 stone.onBeforeCompile=parts.stone.onBeforeCompile
 stone.color.setRGB(1.48,1.76,2.01)
 stone.envMapIntensity=1.8
 stone.aoMapIntensity=.55
 stone.emissiveMap=stone.map
 stone.emissive.setRGB(.075,.1,.135)
 staircase(mesh,stone)
 spire({...parts,stone})
 const ash=0xb1b7ba,light=0xe7e5d8,edge=0xfff7df,dark=0x555963,shade=0x34353f,moss=0x858961
 const shaft=new T.CylinderGeometry(1,1,1,8)
 const finial=new T.OctahedronGeometry(1)
 const torus=new T.TorusGeometry(1,.115,5,28)
 const peak=new T.ConeGeometry(1,1,4).rotateY(Math.PI/4)
 const block=(x,y,z,w,h,d,col=ash,rz=0)=>add(box,stone,x,y,z,w,h,d,0,col,rz)
 const post=(x,y,z,r,h,col)=>add(shaft,stone,x,y,z,r,h,r,0,col)
 const ring=(x,y,z,r,col)=>add(torus,stone,x,y,z,r,r,r,0,col)
 function bar(x,y,X,Y,z,w,d,col){
  block((x+X)/2,(y+Y)/2,z,w,Math.hypot(X-x,Y-y)+.018,d,col,-Math.atan2(X-x,Y-y))
 }
 // Two mirrored quadratic arcs form a lancet. Each moulding has a real reveal.
 function arch(x,y,z,r,h,w,d,col,n=9){
  for(const s of [-1,1]){
   let u=x+s*r,v=y
   for(let i=1;i<=n;i++){
    const t=i/n,a=x+s*r*(1-t*t),b=y+h*t*(1.48-.48*t)
    bar(u,v,a,b,z,w,d,col);u=a;v=b
   }
  }
 }
 const lancet=new T.Shape()
 lancet.moveTo(-1,0);lancet.lineTo(1,0);lancet.lineTo(1,.6)
 lancet.quadraticCurveTo(1,.88,0,1);lancet.quadraticCurveTo(-1,.88,-1,.6);lancet.closePath()
 const relief=new T.ExtrudeGeometry(lancet,{depth:1,bevelEnabled:false,curveSegments:7})
 function panel(x,y,z,r,h,depth,col){add(relief,stone,x,y,z,r,h,depth,0,col)}
 function cusp(x,y,z,r,h,col){
  panel(x,y,z,r,h,.08,shade)
  for(const s of [-1,1])post(x+s*r,y+h*.3,z+.1,r*.108,h*.6,col)
  arch(x,y+h*.6,z+.1,r,h*.4,r*.17,.12,col,6)
 }
 function pinnacle(x,z,y,r,h){
  block(x,y+.18*h,z,r*1.45,h*.36,r*1.45,ash)
  block(x,y+.35*h,z,r*1.76,.14,r*1.76,light)
  cusp(x,y+.04,z+r*.73,r*.47,.38*h,light)
  add(peak,stone,x,y+.625*h,z,r*1.15,h*.56,r*1.15,0,ash)
  for(const s of [-1,1]){
   bar(x+s*r*.82,y+.35*h,x,y+.91*h,z+r*.27,.075,.13,light)
   bar(x+s*r*.84,y+.28*h,x,y+.51*h,z+r*.84,.13,.22,light)
  }
  post(x,y+h*.91,z,.065,.45,light)
  add(finial,brass,x,y+h,z,.135,.24,.135,0,0x94805b)
 }
 // Solid nave, a stepped gable, recessed tracery and clustered columns.
 block(0,40.55,-51.1,5.4,11.1,4.5,ash)
 for(const y of [45.65,45.94,46.08])block(0,y,-51.1,5.59,.12,4.62,light)
 const depth=nave.front-nave.back,mid=(nave.front+nave.back)/2
 block(0,37.95,mid-.07,nave.halfWidth*2-.12,5.9,depth-.14,ash)
 block(0,40.85,mid,nave.halfWidth*2+.08,.4,depth,light)
 // Stepped stonework joins the tower to the gallery cornice.
 const rear=(-53.26+nave.back)/2,span=-53.26-nave.back
 block(0,42.46,rear,5.4,3.14,span,ash)
 block(0,43.98,rear,5.68,.34,span,light)
 block(0,44.25,rear,5.85,.2,span,ash)
 block(0,44.41,rear,6,.13,span,light)
 block(0,36.03,-49.9,10,2.06,1.8,moss)
 for(let j=0;j<22;j++){
  const t=(j+.5)/22
  block(0,41.05+5.82*t,-49.04,8.26*(1-t)+.08,5.82/22+.012,.58,ash)
 }
 panel(0,36.95,-48.79,3.22,7.68,.16,0x262531)
 for(let i=0;i<4;i++){
  const r=2.46+i*.222,z=-48.44+i*.185,col=[ash,light,dark,edge][i]
  arch(0,41.1,z,r,r*1.12,.24,.38,col,13)
  for(const s of [-1,1]){
   post(s*r,39.04,z,.14,4.16,col)
   post(s*r,41.07,z,.22,.18,light)
   post(s*r,37.28,z,.21,.55,dark)
  }
 }
 for(const s of [-1,1]){
  bar(0,46.94,s*4.22,41.05,-48.48,.32,.76,light)
  bar(0,46.63,s*4.1,40.93,-48.06,.105,.14,edge)
  cusp(s*1.03,37.12,-48.61,.95,5.0,ash)
  for(const j of [.54,1.49])cusp(s*j,37.1,-48.47,.42,4.47,dark)
 }
 for(const [y,r,z] of [[42.55,.72,-48.32],[45.34,.49,-48.35]]){
  ring(0,y,z,r,light)
  for(let i=0;i<4;i++)ring(Math.sin(i*Math.PI/2)*r*.42,y+Math.cos(i*Math.PI/2)*r*.42,z+.04,r*.34,ash)
 }
 pinnacle(0,-48.59,46.7,.29,1.43)
 // Buttresses, open side arches and torch baskets.
 for(const s of [-1,1]){
  const x=s*3.93,X=s*9.9
  // Retaining wall behind the stair ends. A stone cap follows the rising treads.
  for(let j=0;j<8;j++){
   const u=s*(plan.radius-(j+.5)*plan.run),h=(j+1)*plan.rise
   block(u,35+h/2,-49.19,plan.run,h,.38,ash)
   block(u,35+h+.08,-49.19,plan.run,.16,.51,light)
  }
  for(const y of [37.13,40.56,41.03])block(s*4.35,y,mid,.42,.16,depth,light)
  for(const z of [-50.16,-52.52,-54.88,-57.24]){
   post(s*4.34,38.8,z,.226,3.45,light)
   post(s*4.34,37.4,z,.33,.58,moss)
   post(s*4.34,40.38,z,.34,.26,light)
  }
  for(const [a,b,h,w] of [[x,-48.55,7.8,1.4],[X,-49.32,6.2,1.22]]){
   block(a,35+h/2,b,w,h,1.8,ash)
   block(a,35.98,b,w+.5,1.96,2.27,moss)
   for(const [offset,k] of [[1.96,1.35],[2.18,1.18],[h-.33,1.15],[h-.1,1.33]]){
    block(a,35+offset,b,w*k,.22,1.9*k,offset<2?ash:light)
   }
   for(const sign of [-1,1])post(a+sign*w*.42,35+(h+1.8)/2,b+.9,.098,h-2.3,light)
   pinnacle(a,b,35+h,w*.58,a===x?5.05:3.72)
  }
  for(let j=0;j<3;j++){
   let u=X,v=40.31+j*.22
   for(let i=1;i<=12;i++){
    const t=i/12,a=X+(x-X)*t*t,b=40.31+j*.22+3.15*(1.6*t-.6*t*t)
    bar(u,v,a,b,-49.5,[.21,.42,.16][j],[1.3,1,1.45][j],j===1?ash:light)
    u=a;v=b
   }
  }
  bar(x,44.1,X,41.13,-49.5,.25,1.54,light)
  block(x,39.96,-47.58,.32,.98,.12,dark)
  add(box,brass,x,39.95,-47.29,.12,.14,.67,0,0x483f39)
  add(cone,brass,x,40.13,-46.99,.342,.58,.342,0,0x4a4036,Math.PI)
  post(x,40.42,-46.99,.35,.096,dark)
  for(let i=0;i<6;i++){
   const a=i*Math.PI/3
   post(x+.29*Math.sin(a),40.42,-46.99+.29*Math.cos(a),.036,.38,dark)
  }
 }
 // Raised seat, carved arcades, projecting arm rests, high pointed backrest.
 block(0,37.12,-47.34,4.65,.25,3.62,light)
 block(0,37.36,-47.46,4.17,.23,3.12,ash)
 block(0,37.92,-47.22,2.89,.92,1.85,ash)
 block(0,38.44,-47.22,3.22,.19,2.12,edge)
 block(0,38.57,-47.19,2.74,.095,1.86,moss)
 for(let j=-2;j<=2;j++)cusp(j*.5,37.48,-46.31,.204,.76,light)
 panel(0,38.55,-48.27,1.53,4.13,.54,light)
 cusp(0,38.6,-47.74,1.33,3.84,edge)
 for(const i of [-1,0,1])cusp(.766*i,38.64,-47.63,.347,2.87,light)
 ring(0,41.8,-47.57,.31,edge)
 for(const s of [-1,1]){
  const x=1.44*s
  block(x,38.34,-47.15,.46,1.72,2.15,ash)
  block(x,39.24,-47.12,.57,.19,2.38,edge)
  post(x,38.33,-46.06,.208,1.68,light)
  for(const y of [37.66,38.98])post(x,y,-46.06,.275,.16,ash)
  add(finial,stone,x,39.18,-45.94,.268,.29,.24,0,light)
  post(x,39.9,-47.64,.16,2.2,edge)
  pinnacle(x,-47.78,40.92,.23,1.08)
 }
}
