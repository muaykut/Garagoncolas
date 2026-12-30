import { CylinderGeometry, BufferGeometry, Float32BufferAttribute } from 'three'

// Half of each pointed arch follows a quadratic curve. The outer archivolt
// widens into the steep triangular gable above the two smaller lancets.
function tracery(){
 const vertices=[],uv=[]
 function quad(a,b,c,d){
  for(const p of [a,d,b,b,d,c]){
   vertices.push(...p)
   uv.push(p[0]+p[2],p[1]+p[2]*.25)
  }
 }
 function arch(x,y,r,h,thickness,z,depth,gable){
  const path=[]
  for(let i=-5;i<=5;i++){
   const t=1-Math.abs(i)/5,side=Math.sign(i)
   const u=side*(1-t*t),v=t*(1.35-.35*t)
   const inner=[x+r*u,y+h*v,z]
   const outer=[x+(r+thickness)*u,y+(gable?.31+(gable-.31)*t*t:(h+thickness)*v),z]
   const back=p=>[p[0],p[1],p[2]-depth]
   path.push([inner,back(inner),back(outer),outer])
  }
  for(let i=1;i<path.length;i++){
   for(let j=0;j<4;j++){
    const k=(j+1)%4
    quad(path[i-1][j],path[i][j],path[i][k],path[i-1][k])
   }
  }
 }
 arch(0,48.36,.62,.93,.18,2.01,.56,1.59)
 arch(0,48.36,.59,.89,.09,2.07,.13)
 for(const side of [-1,1])arch(side*.295,48.28,.258,.54,.046,1.88,.15)
 const g=new BufferGeometry()
 g.setAttribute('position',new Float32BufferAttribute(vertices,3))
 g.setAttribute('uv',new Float32BufferAttribute(uv,2))
 g.computeVertexNormals()
 return g
}

export function spire({add,box,cone,stone,slab,brass}){
 const {PI,sin,cos,hypot,atan2}=Math, step=PI/4, z=-51.1
 const octagon=new CylinderGeometry(1,1,1,8),windows=tracery()
 const trim=0xe6e3d8,shadow=0x585861
 function ring(y,r,h,color,material=slab){
  add(octagon,material,0,y,z,r,h,r,step/2,color)
 }
 ring(46.16,2.39,.14,shadow)
 ring(46.29,2.44,.14,trim)
 ring(46.4,2.29,.1,0xa7a69f)
 ring(46.49,2.22,.09,trim)
 ring(47.87,1.29,2.72,0x151928,stone)
 ring(48.99,1.84,.48,shadow)
 add(cone,stone,0,51.5,z,1.96,5.1,1.96,step/2,0x969895)
 for(let i=0;i<8;i++){
  const a=i*step,b=a+step/2
  function detail(angle,r,y,w,h,d,color,tilt=0,shape=box){
   add(shape,slab,r*sin(angle),y,z+r*cos(angle),w,h,d,angle,color,0,tilt)
  }
  add(windows,slab,0,0,z,1,1,1,a,trim)
  detail(a,1.81,47.405,.082,1.77,.17,trim)
  detail(a,1.81,48.28,.14,.085,.21,trim)
  detail(a,1.81,48.92,.062,.48,.09,trim)
  detail(a,1.81,46.61,1.48,.13,.39,trim)
  for(const side of [-1,1]){
   const angle=atan2(.8,1.28)
   add(box,slab,.4*side*cos(a)+2.03*sin(a),49.31,z+2.03*cos(a)-.4*side*sin(a),
    .09,hypot(.8,1.28)+.07,.18,a,trim,side*angle)
  }
  detail(b,1.94,47.64,.34,2.28,.52,0xb8b7ac)
  detail(b,2.17,47.51,.145,1.93,.18,trim)
  detail(b,2.03,46.7,.42,.34,.52,trim)
  detail(b,2.04,48.36,.4,.14,.52,trim)
  detail(b,2.06,48.8,.23,.81,.29,0xbabbb7)
  detail(b,2.06,49.19,.31,.095,.36,trim)
  detail(b,2.06,49.62,.168,.82,.168,trim,0,cone)
  detail(b,.98,51.5,.085,hypot(1.96,5.1),.095,trim,-atan2(1.96,5.1))
  for(let j=1;j<=5;j++){
   const y=49.3+.74*j
   detail(b,1.96*(54.05-y)/5.1+.06,y,.105,.094,.2,trim,-.38)
  }
 }
 for(let j=1;j<=5;j++){
  const y=49.3+.74*j
  ring(y,1.96*(54.05-y)/5.1+.026,.054,0x777972)
 }
 ring(53.8,.24,.105,trim)
 ring(53.98,.102,.32,0xffffff,brass)
 ring(54.09,.18,.08,trim)
 add(cone,brass,0,54.3,z,.12,.4,.12)
}

