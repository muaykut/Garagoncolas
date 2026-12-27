import {insideObstacle,lampAt,skimLamp} from '../../shared/lamps.js';
import settlement from '../../shared/settlement.json' with {type:'json'};


import {inPasture,bounds,trees} from './life-config.js';
import {fishing as F} from '../../shared/fishing.js';
export {trailZ,noise2};
// Scan the casting direction, stopping at a bank or a structure.
export function fishingSpot(p,yaw){
 if(!Number.isFinite(yaw)||p.zone!=='findikli')return null;
 const x=p.x/20-30,z=p.y/20-18;
 const inWater=terrainHeight(x,z)<=F.seaLevel;
 const dx=Math.sin(yaw),dz=Math.cos(yaw);
 let spot=null,wet=inWater;
 for(let i=1;i<=F.castMaxDistance*2;i++){
  const a=x+dx*i/2,b=z+dz*i/2,X=(a+30)*20,Y=(b+18)*20;
  if(wallBlocked(X,Y)||X<0||X>bounds.width||Y>bounds.height)break;
  const depth=F.seaLevel-terrainHeight(a,b);
  if(depth<=0){if(wet||i/2>=F.shoreRange)break;continue}
  wet=true;
  if(i/2>=F.castMinDistance&&depth>=F.minDepth)spot={x:X,y:Y};
 }
 return spot;
}
// The terrain lattice never changes. Keep exact double values in a bounded,
 // direct-mapped cache and check both coordinates on wraparound.
const lattice=new Float64Array(256*256).fill(NaN);
const latticeX=new Float64Array(lattice.length),latticeZ=new Float64Array(lattice.length);
function vertexHeight(x,z){
 const i=((x/1.5)&255)|(((z/1.5)&255)<<8);
 if(latticeX[i]===x&&latticeZ[i]===z&&!Number.isNaN(lattice[i]))return lattice[i];
 latticeX[i]=x;latticeZ[i]=z;
 return lattice[i]=landHeight(x,z);
}
// Match the diagonal and spacing used by coloredQuad.
export function terrainHeight(x,z){
 const a=Math.floor(x/1.5)*1.5,b=Math.floor(z/1.5)*1.5,u=(x-a)/1.5,v=(z-b)/1.5;
 return vertexHeight(a,b)*(1-Math.max(u,v))+vertexHeight(a+1.5,b+1.5)*Math.min(u,v)
  +Math.abs(u-v)*(u>v?vertexHeight(a+1.5,b):vertexHeight(a,b+1.5));
}
const add=(a,b)=>a.map((v,i)=>v+b[i]);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const mul=(a,k)=>a.map(v=>v*k);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>mul(a,1/(Math.hypot(...a)||1));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smoothstep=(a,b,v)=>{let t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)};
function hash2(x,z){let n=Math.sin(x*127.1+z*311.7)*43758.5453123;return n-Math.floor(n)}
function noise2(x,z){
 let ix=Math.floor(x),iz=Math.floor(z),u=x-ix,v=z-iz;u=u*u*(3-2*u);v=v*v*(3-2*v);
 let a=hash2(ix,iz),b=hash2(ix+1,iz),c=hash2(ix,iz+1),d=hash2(ix+1,iz+1);
 return (a+(b-a)*u)*(1-v)+(c+(d-c)*u)*v;
}
function landHeight(x,z){
 let n=noise2(x*.035,z*.035)*.65+noise2(x*.085+12,z*.085)*.27+noise2(x*.19,z*.19+6)*.08;
 let h=.55+(n-.48)*4.6;
 let coast=smoothstep(-19,-12,z+Math.sin(x*.13)*1.2);
 h=-1.1+(h+1.1)*coast;
 let city=smoothstep(18,26,Math.hypot(x+12,z));
 return h*city;
}
const pos=(x,y)=>{let a=x/20-30,b=y/20-18;return [a,landHeight(a,b),b]};
const wallPoints=Array.from({length:8},(_,i)=>[15.5*Math.cos(i*Math.PI/4),15.5*Math.sin(i*Math.PI/4)]);
const cityHomes=[[-8,4,.8],[-3,9,.75],[5,8,.7],[8,-4,.8],[0,-10,.7]];
function wallBlocked(x,y){
 let a=(x-360)/20,b=(y-360)/20;
 if(Math.hypot(a,b)>18)return false;
 for(let i=0;i<settlement.obstacles.length;i++){
  const o=settlement.obstacles[i];
  if(insideObstacle(o,x,y))return true;
 }
 for(let i=0;i<8;i++){
  let [x1,y1]=wallPoints[i],[x2,y2]=wallPoints[(i+1)%8],dx=x2-x1,dy=y2-y1;
  if(Math.hypot(a-x1,b-y1)<1.8)return true;
  let t=clamp(((a-x1)*dx+(b-y1)*dy)/(dx*dx+dy*dy),0,1);
  if(i===0&&Math.abs(t-.5)*Math.hypot(dx,dy)<1.55)continue;
  if(Math.hypot(a-x1-t*dx,b-y1-t*dy)<.78)return true;
 }
 return false;
}
export function predictPosition(x,y,dx,dy,out={}){
 let steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/8));
 for(let i=0;i<steps;i++){
  let X=clamp(x+dx/steps,20,bounds.maxX),Y=clamp(y+dy/steps,20,bounds.maxY);
  if(!wallBlocked(X,Y)){x=X;y=Y}
  else{
   const pole=lampAt(settlement.obstacles,X,Y);
   if(pole){skimLamp(out,pole,x,y,dx/steps,dy/steps);x=out.x;y=out.y}
   else{if(!wallBlocked(X,y))x=X;if(!wallBlocked(x,Y))y=Y}
  }
 }
 out.x=x;out.y=y;return out;
}
const colorCache=new Map();
function rgb(hex){
 if(!colorCache.has(hex)){let h=parseInt(hex.replace('#',''),16);colorCache.set(hex,[(h>>16&255)/255,(h>>8&255)/255,(h&255)/255])}
 return colorCache.get(hex);
}
// Geometry contains position, color, material and a surface normal.
const MAT={plain:0,earth:1,stone:2,wood:3,roof:4,leaf:5,metal:6,glow:7,paving:8};
class Mesh{
 constructor(){this.v=[];this.material=MAT.plain}
 tri(a,b,c,col,ns=null){
  let k=rgb(col),n=ns?null:norm(cross(sub(b,a),sub(c,a)));
  for(let [i,p] of [a,b,c].entries())this.v.push(...p,...k,this.material,...(ns?ns[i]:n));
 }
 quad(a,b,c,d,col,ns=null){
  this.tri(a,b,c,col,ns?[ns[0],ns[1],ns[2]]:null);
  this.tri(a,c,d,col,ns?[ns[0],ns[2],ns[3]]:null);
 }
 box(x,y,z,w,h,d,col){
  let a=[x-w/2,y,z-d/2],b=[x+w/2,y,z-d/2],c=[x+w/2,y,z+d/2],e=[x-w/2,y,z+d/2];
  let up=p=>[p[0],p[1]+h,p[2]],A=up(a),B=up(b),C=up(c),E=up(e);
  this.quad(a,b,B,A,col);this.quad(b,c,C,B,col);this.quad(c,e,E,C,col);this.quad(e,a,A,E,col);this.quad(A,B,C,E,col);
 }
 cone(x,y,z,r1,r2,h,col,n=7){
  for(let i=0;i<n;i++){
   let a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n;
   let p=[x+Math.cos(a)*r1,y,z+Math.sin(a)*r1],q=[x+Math.cos(b)*r1,y,z+Math.sin(b)*r1];
   let P=[x+Math.cos(a)*r2,y+h,z+Math.sin(a)*r2],Q=[x+Math.cos(b)*r2,y+h,z+Math.sin(b)*r2];
   let N=t=>norm([Math.cos(t),(r1-r2)/(h||1),Math.sin(t)]);
   this.quad(p,q,Q,P,col,[N(a),N(b),N(b),N(a)]);if(r2)this.tri([x,y+h,z],P,Q,col);
  }
 }
 limb(a,b,r1,r2,col,n=7){
  let axis=norm(sub(b,a)),u=norm(cross(axis,Math.abs(axis[1])>.9?[1,0,0]:[0,1,0])),v=cross(axis,u);
  const point=(p,r,t)=>add(p,add(mul(u,Math.cos(t)*r),mul(v,Math.sin(t)*r)));
  for(let i=0;i<n;i++){
   let t=i*2*Math.PI/n,s=(i+1)*2*Math.PI/n;
   let N=q=>norm(add(add(mul(u,Math.cos(q)),mul(v,Math.sin(q))),mul(axis,(r1-r2)/(Math.hypot(...sub(b,a))||1))));
   this.quad(point(a,r1,t),point(a,r1,s),point(b,r2,s),point(b,r2,t),col,[N(t),N(s),N(s),N(t)]);
   this.tri(b,point(b,r2,t),point(b,r2,s),col);
  }
 }
 ball(x,y,z,rx,ry,rz,col){
  for(let j=0;j<4;j++)for(let i=0;i<7;i++){
   const pt=(u,v)=>[x+rx*Math.cos(v)*Math.cos(u),y+ry*Math.sin(v),z+rz*Math.cos(v)*Math.sin(u)];
   let a=i*2*Math.PI/7,b=(i+1)*2*Math.PI/7,c=-Math.PI/2+j*Math.PI/4,d=c+Math.PI/4;
   const N=(u,v)=>norm([Math.cos(v)*Math.cos(u)/(rx||1),Math.sin(v)/(ry||1),Math.cos(v)*Math.sin(u)/(rz||1)]);
   this.quad(pt(a,c),pt(b,c),pt(b,d),pt(a,d),col,[N(a,c),N(b,c),N(b,d),N(a,d)]);
  }
 }
 disk(x,y,z,r,col){this.cone(x,y,z,r,r,.008,col,12)}
}
function random(seed){return ()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}}
function surface(m,material,build){let previous=m.material;m.material=material;try{return build()}finally{m.material=previous}}
// Crossed cutouts use the same geometry in the colour and shadow passes.
function spray(m,kind,base,tip,width,a,color){
 let x=width*Math.cos(a),z=width*Math.sin(a),v=m.v.length;
 let edge=(p,k)=>[p[0]+x*k,p[1],p[2]+z*k];
 m.quad(edge(base,-1),edge(base,1),edge(tip,1),edge(tip,-1),color);
 for(let i=0;i<6;i++)m.v[v+10*i+6]=kind+[0,.1,.2,0,.2,.3][i];
}
function meadow(m,x,y,z,size,r){
 if(m.instances){m.instances.grass.push(x,y,z,size,r()<.5?0:1,r()<.5?0:1);return}
 for(let k=0;k<2;k++)spray(m,12,[x,y-.055,z],[x+.09*size,y+size,z],.64*size,k*1.57+x+z,
  r()<.5?'#88994b':'#677b36');
}
function woodland(m,x,z,s,conifer,detail,r){
 let height=(conifer?6.5:4.7)*s,lean=(r()-.5)*.4*s;
 surface(m,MAT.wood,()=>{
  m.limb([x,-.24,z],[x+lean,height*.68,z],.185*s,.079*s,'#624735',detail?7:4);
  m.limb([x+lean,height*.65,z],[x+lean,height*.95,z],.08*s,.015*s,'#564230',4);
 });
 if(conifer){
  let levels=detail?9:5,branches=detail?5:4;
  for(let k=0;k<levels;k++){
   let t=k/levels,y=height*(.21+.77*t),R=s*(1.85-1.52*t);
   for(let j=0;j<branches;j++){
    let a=j*Math.PI*2/branches+k*2.2+r()*.32,d=R*(.87+r()*.23);
    let X=x+lean*(.3+t*.7),Y=y+s*(.47+r()*.23);
    spray(m,11,[X,Y,z],[X+Math.cos(a)*d,y-s*.26,z+Math.sin(a)*d],
     R*.67,a+1.57,['#203f33','#28543c','#326344','#4b7344'][Math.floor(t*4)]);
   }
  }
  for(let j=0;j<3;j++)spray(m,11,[x+lean,height*.76,z],[x+lean,height*1.09,z],.39*s,j*1.047,'#4d784c');
 }else{
  const leaves=Math.sin(x*.72+z*.28)>.12
   ? ['#70381e','#a75221','#cc8026','#e9b449']
   : ['#263f30','#436040','#698044','#acaa53'];
  for(let j=0;j<(detail?10:6);j++){
   let a=j*2.399+r()*.45,t=j/(detail?10:6),d=(1.27-t)*s;
   let X=x+lean+Math.cos(a)*d,Z=z+Math.sin(a)*d,y=height*(.55+.44*t),R=(.83+r()*.42)*s;
   if(detail)surface(m,MAT.wood,()=>m.limb([x+lean*.76,height*.4,z],[X,y,Z],.074*s,.018*s,'#614733',4));
   for(let k=0;k<(detail?3:2);k++){
    let b=a+k*1.25,tilt=k===2?.94:.38;
    spray(m,10,[X-R*Math.sin(b)*tilt,y-R*(1-tilt*.64),Z+R*Math.cos(b)*tilt],
     [X+R*Math.sin(b)*tilt,y+R*(1-tilt*.64),Z-R*Math.cos(b)*tilt],R,b,
     leaves[Math.floor(t*4)]);
   }
  }
 }
}
function home(m,x,z,s){
 surface(m,MAT.stone,()=>{
  m.box(x,.03,z,3.7*s,.24,3.1*s,'#71756b');
  for(let side of [-1,1])for(let j=0;j<5;j++)
   m.box(x+(-1.45+j*.72)*s,.08,z+side*1.56*s,.68*s,.15,.09*s,j%2?'#85877a':'#777d70');
 });
 surface(m,MAT.stone,()=>m.box(x,.27,z,3.3*s,2.16*s,2.7*s,'#969486'));
 let y=2.17*s+.27, w=1.9*s,d=1.6*s,h=1.05*s;
 let a=[x-w,y,z-d],b=[x+w,y,z-d],c=[x+w,y,z+d],e=[x-w,y,z+d],l=[x-w,y+h,z],r=[x+w,y+h,z];
 surface(m,MAT.roof,()=>{
  m.quad(a,b,r,l,'#a56647');m.quad(l,r,c,e,'#bc7950');
 });
 surface(m,MAT.wood,()=>{
  m.tri(a,l,e,'#94714b');m.tri(b,c,r,'#94714b');
  m.box(x,.28,z+1.36*s,.65*s,1.4*s,.07*s,'#60442f');
  for(let side of [-1,1]){
   let zz=z+side*1.39*s;
   for(let dx of [-1.55,-.39,.39,1.55])m.box(x+dx*s,.3,zz,.12*s,1.85*s,.13*s,'#715238');
   m.box(x,1.86*s,zz,3.3*s,.13*s,.14*s,'#715238');
   m.box(x,y-.12*s,z+side*d,2*w+.14*s,.14*s,.16*s,'#69482f');
   for(let dx of [-1.05,1.05]){
    let X=x+dx*s,Z=z+side*1.42*s;
    m.box(X,1.00*s,Z,.68*s,.74*s,.10*s,'#60452d');
    surface(m,MAT.glow,()=>m.box(X,1.10*s,Z+side*.06*s,.48*s,.53*s,.04*s,'#d9ad65'));
    m.box(X,1.09*s,Z+side*.09*s,.045*s,.55*s,.04*s,'#745438');
    m.box(X,1.35*s,Z+side*.09*s,.51*s,.045*s,.04*s,'#745438');
    m.box(X,.99*s,Z+side*.06*s,.75*s,.09*s,.22*s,'#80603e');
   }
  }
  for(let side of [-1,1]){
   let X=x+side*w;
   let edge=x+side*1.655*s;
   for(let t of [-1.3,0,1.3])m.box(edge,.25,z+t*s,.16*s,2.16*s,.134*s,'#4d3423');
   for(let t of [0,.82,2.06])m.box(edge,.25+t*s,z,.13*s,.12*s,2.8*s,'#513425');
   for(let t of [-1,1]){
    m.limb([edge,.34,z+t*1.28*s],[edge,y-.21*s,z],.067*s,.067*s,'#563821',5);
    m.limb([X,y+.04,z+t*1.46*s],[X,y+.04,z],.067*s,.067*s,'#5d402a',5);
   }
   m.limb([X,y,z],[X,y+h,z],.075*s,.075*s,'#523a2b',5);
   m.limb([X,y,z-d],[X,y+h,z],.085*s,.085*s,'#68472e',5);
   m.limb([X,y+h,z],[X,y,z+d],.085*s,.085*s,'#68472e',5);
  }
  m.box(x,y+h-.06*s,z,2*w+.1*s,.13*s,.15*s,'#765036');
 });
 surface(m,MAT.stone,()=>{
  m.box(x-1.1*s,y+.25*s,z-.35*s,.4*s,1.13*s,.4*s,'#806852');
  m.box(x-1.1*s,y+1.38*s,z-.35*s,.52*s,.095*s,.52*s,'#604d40');
 });
}
function lantern(m,x,z){
 surface(m,MAT.metal,()=>{
  const iron='#414942',edge='#71664e';
  m.cone(x,.03,z,.25,.20,.13,iron,8);m.cone(x,.16,z,.16,.095,.4,edge,8);
  m.cone(x,.56,z,.09,.06,1.28,iron,8);m.cone(x,1.70,z,.10,.16,.12,edge,8);
  m.cone(x,1.82,z,.16,.25,.12,iron,8);
  for(let i=0;i<6;i++){
   let a=i*Math.PI/3,dx=Math.cos(a),dz=Math.sin(a);
   m.limb([x+dx*.18,1.94,z+dz*.18],[x+dx*.24,2.40,z+dz*.24],.025,.025,iron,5);
  }
  m.cone(x,2.39,z,.29,.29,.07,edge,8);m.cone(x,2.46,z,.30,.06,.22,iron,8);
  m.cone(x,2.68,z,.065,0,.12,edge,6);
 });
 surface(m,MAT.glow,()=>m.cone(x,1.96,z,.15,.18,.39,'#ffc775',8));
}
const mix=(a,b,t)=>a+(b-a)*t;
const mixColor=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
function trailZ(x){return 5.3+(x-.8)*.34+2*Math.sin((x-.8)*.08)}
function groundColor(x,z){
 let n=noise2(x*.09,z*.09)*.55+noise2(x*.31+9,z*.31)*.3+noise2(x*.018,z*.018)*.15;
 let c=mixColor(rgb('#425e38'),rgb('#81935b'),n);
 let rock=smoothstep(.66,.87,noise2(x*.055+30,z*.055-10));
 c=mixColor(c,rgb('#737a65'),rock*.58);
 let shore=1-smoothstep(-17,-11,z+Math.sin(x*.13)*1.2);
 return mixColor(c,rgb('#a39878'),shore*.86);
}
function vertex(m,p,c,n){m.v.push(...p,...c,m.material,...n)}
function coloredQuad(m,a,b,c,d,ca,cb,cc,cd){
 let n=norm(cross(sub(b,a),sub(c,a)));if(n[1]<0)n=mul(n,-1);
 for(let [p,col] of [[a,ca],[b,cb],[c,cc],[a,ca],[c,cc],[d,cd]])vertex(m,p,col,n);
}
function onLand(m,x,z,build){
 let start=m.v.length,h=landHeight(x,z);build();
 for(let i=start;i<m.v.length;i+=10)m.v[i+1]+=h;
}
function transformMesh(m,local,x,z,angle){
 let c=Math.cos(angle),s=Math.sin(angle);
 for(let i=0;i<local.v.length;i+=10){
  let a=local.v[i],b=local.v[i+2];
  let nx=local.v[i+7],nz=local.v[i+9];
  m.v.push(x+c*a-s*b,local.v[i+1],z+s*a+c*b,local.v[i+3],local.v[i+4],local.v[i+5],local.v[i+6],
   c*nx-s*nz,local.v[i+8],s*nx+c*nz);
 }
}
function cask(m,x,z,h=1){
 surface(m,MAT.wood,()=>{
  m.cone(x,.045,z,.32*h,.39*h,.48*h,'#89562f',12);
  m.cone(x,.045+.48*h,z,.39*h,.32*h,.44*h,'#91613c',12);
 });
 surface(m,MAT.metal,()=>{
  for(let [a,r] of [[.1,.345],[.32,.378],[.67,.374],[.86,.34]]){
   // Open bands keep the wood top visible.
   for(let j=0;j<12;j++){
    let P=(n,l)=>[x+r*h*Math.cos(n*Math.PI/6),.045+(l+a)*h,z+r*h*Math.sin(n*Math.PI/6)];
    m.quad(P(j,0),P(j+1,0),P(j+1,.05),P(j,.05),'#463d34');
   }
  }
 });
}
function standard(m,x,y,z,s){
 surface(m,MAT.metal,()=>m.limb([x-s*.73,y,z],[x+s*.73,y,z],.047,.047,'#a28246',6));
 const P=(t,v)=>[x+s*t,y-s*(v+Math.abs(t)*-.5*v/2.6),z+s*(Math.sin(t*15+v)*.044+.06)];
 surface(m,13,()=>{
  for(let i=0;i<12;i++){
   let a=i/12-.5,b=(i+1)/12-.5;
   for(let [lo,hi] of [[.01,.15],[.15,2.35],[2.35,2.44],[2.44,2.56]])
    m.quad(P(a,lo),P(b,lo),P(b,hi),P(a,hi),i===0||i===11||lo===2.35||lo===.01?'#c89c52':'#842d28');
  }
 });
 let point=(u,v)=>[x+u*s,y-v*s,z+.117*s];
 surface(m,MAT.metal,()=>m.quad(point(0,.54),point(.225,1.1),point(0,1.67),point(-.225,1.1),'#e4bd73'));
}
function hall(m,x,z){
 const post='#573825',cut='#a39a84';
 m.box(x,0,z,6.38,.48,5.28,'#6a685d');m.box(x,.48,z,5.9,4.62,4.8,'#97917e');
 for(let side of [-1,1]){
  for(let l of [-2.85,2.85])m.box(x+l,0,z+side*2.32,.47,5.22,.54,cut);
  for(let h of [.54,2.66,4.96])m.box(x,h,z,6.16,.17,5.03,cut);
  surface(m,MAT.wood,()=>{
   for(let q of [-2.6,-1,1,2.6])m.box(x+q,2.76,z+side*2.49,.16,2.27,.2,post);
   for(let q of [-1.95,-1,0,1,1.95])m.box(x+side*3,2.77,z+q,.18,2.28,.14,post);
   for(let j=0;j<4;j++){
    let a=z-1.98+j*.99;
    m.limb([x+side*3.04,j%2?4.87:2.9,a],[x+side*3.04,j%2?2.9:4.87,a+.99],.074,.074,post,5);
   }
  });
  for(let q of [-1.79,0,1.79]){
   let X=x+q,Z=z+side*2.53;
   surface(m,MAT.wood,()=>m.box(X,3.12,Z,.88,1.33,.15,post));
   surface(m,MAT.glow,()=>m.box(X,3.22,Z+side*.09,.66,1.09,.04,'#eca350'));
   surface(m,MAT.wood,()=>{
    for(let dx of [-.19,.19])m.box(X+dx,3.21,Z+side*.13,.055,1.16,.075,post);
    for(let h of [3.55,4.03])m.box(X,h,Z+side*.14,.75,.075,.08,post);
    m.box(X,3.04,Z,.99,.13,.44,post);
   });
  }
  standard(m,x+side*1.91,2.73,z+2.57,.83);
  m.box(x+side*2.35,5.1,z-.85,.62,2.32,.66,'#836f5b');
  m.box(x+side*2.35,7.38,z-.85,.78,.19,.81,cut);
 }
 for(let i=0;i<3;i++)m.box(x,.05+i*.132,z+2.95-i*.21,2.4-i*.2,.16,.6,cut);
 surface(m,MAT.wood,()=>{
  m.box(x,.43,z+2.51,1.56,2.08,.19,post);
  for(let i=0;i<8;i++)m.box(x-.616+i*.176,.46,z+2.626,.155,1.94,.065,'#815233');
  for(let i of [-1,1])m.box(x+i*.84,.42,z+2.58,.16,2.2,.29,'#432e21');
  m.box(x,2.42,z+2.56,1.92,.24,.39,post);
  for(let h of [5.05,5.23])m.box(x,h,z,h===5.05?6.54:6.96,.2,h===5.05?5.48:5.95,post);
 });
 surface(m,MAT.metal,()=>{
  for(let h of [.73,1.89])m.box(x,h,z+2.69,1.49,.102,.054,'#392f28');
  for(let q of [-.16,.16])m.ball(x+q,1.35,z+2.73,.065,.063,.072,'#ab8446');
 });
 for(let side of [-1,1]){
  let P=(i,y,d)=>[x+i,y,z+side*d];
  surface(m,MAT.roof,()=>{
   m.quad(P(-3.53,5.38,3.04),P(3.53,5.38,3.04),P(2.08,7.92,0),P(-2.08,7.92,0),'#455562');
   m.tri([x+side*3.53,5.38,z-3.04],[x+side*3.53,5.38,z+3.04],[x+side*2.08,7.92,z],'#485963');
  });
  for(let end of [-1,1])m.limb(P(3.53*end,5.35,3.04),P(2.08*end,7.92,0),.095,.095,'#635745',6);
 }
 m.limb([x-2.19,7.92,z],[x+2.19,7.92,z],.115,.115,'#685847',6);
}
function castle(m,x,z){
 const stone='#77796c',light='#969787',dark='#5d6258',roof='#495d61';
 const points=Array.from({length:8},(_,i)=>[x+15.5*Math.cos(i*Math.PI/4),z+15.5*Math.sin(i*Math.PI/4)]);
 for(let i=0;i<8;i++){
  let [ax,az]=points[i],[bx,bz]=points[(i+1)%8],dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz);
  let wall=new Mesh(),angle=Math.atan2(dz,dx),half=len/2;wall.material=MAT.stone;
  // Mesh.box takes its bottom Y. Collect the supporting faces before rotating the wall.
  const seats=[];
  function coping(cx,y,w,h,depth){
   wall.box(cx,y,0,w,h,depth,light);
   seats.push({left:cx-w/2,right:cx+w/2,top:y+h,face:depth/2});
  }
  const panel=(cx,w)=>{
   wall.box(cx,0,0,w,.48,1.18,dark);
   wall.box(cx,.48,0,w,3.15,.92,stone);
   for(let q of [-1,1]){
    wall.box(cx+q*(w*.5-.65),.15,0,.61,3.48,1.24,dark);
    wall.box(cx+q*(w*.5-.65),3.33,0,.78,.35,1.43,light);
   }
   coping(cx,3.62,w,.22,1.12);
  };
  if(i===0){
   let gap=1.7,w=(len-2*gap)/2;
   panel(-gap-w/2,w);panel(gap+w/2,w);
   for(let j=0;j<10;j++){
    let a=j*Math.PI/10,b=(j+1)*Math.PI/10;
    const pt=(r,t,d)=>[Math.cos(t)*r,1.8+Math.sin(t)*r,d];
    for(let d of [-.48,.51])wall.quad(pt(gap,a,d),pt(gap,b,d),pt(gap+.42,b,d),pt(gap+.42,a,d),j%2?light:stone);
    wall.quad(pt(gap,a,-.48),pt(gap,b,-.48),pt(gap,b,.51),pt(gap,a,.51),dark);
    let A=pt(gap+.42,a,0),B=pt(gap+.42,b,0);
    wall.quad([A[0],A[1],.48],[B[0],B[1],.48],[B[0],4.03,.48],[A[0],4.03,.48],stone);
    wall.quad([A[0],A[1],-.48],[B[0],B[1],-.48],[B[0],4.03,-.48],[A[0],4.03,-.48],stone);
   }
   const course=seats[0],halfFlag=.23,postX=9*halfFlag,postZ=.535;
   for(const side of [-1,1]){
    // The deepest fold sits just outside the coping. The rod itself enters the stone.
    const clothOffset=1.24*(.06-.044);
    standard(wall,side*3.5,course.top-.07,course.face-clothOffset+.002,1.24);
    surface(wall,MAT.wood,()=>wall.limb([side*postX,3.9,postZ],[side*postX,6,postZ],.095,.055,'#482e1c',6));
   }
   // Translate each rope segment and its pennant together, keeping the original slope and length.
   const height=u=>5.1+.16*u*u;
   let a=[-postX,height(-4*.47-halfFlag),postZ];
   for(let n=-4;n<=4;n++){
    const u=n*.47;
    const b=[a[0]+2*halfFlag,a[1]+(height(u+halfFlag)-height(u-halfFlag)),postZ];
    wall.limb(a,b,.022,.022,'#594024',4);
    surface(wall,13,()=>wall.tri(a,b,[a[0]+halfFlag,a[1]-.64,postZ+.11],n%2?'#b37a36':'#193f44'));
    a=b;
   }
   coping(0,4.02,4.3,.22,1.1);
  }else {
   panel(0,len);
   if(i%2)standard(wall,0,3.6,.49,1.14);
  }
  for(let q=-half+.45;q<half;q+=1.25){
   // The arch overlaps both side panels. Use the highest surface below the pivot.
   const seat=seats.reduce((best,s)=>q>=s.left&&q<=s.right&&(!best||s.top>best.top)?s:best,null);
   const base=seat.top;
   const pivot=i===0&&seat.top>seats[0].top?Math.max(seat.left+.335,Math.min(q,seat.right-.335)):q;
   wall.box(pivot,base,0,.67,.61,1.02,stone);
   wall.box(pivot,base+.61,0,.75,.11,1.095,light);
   if(i!==0&&Math.sin(q*11+i)>.23){
    for(let k=0;k<6;k++){
     const X=q+.15*k-.38,H=.45+.68*(1+Math.cos(i+q*7+k*.84));
     spray(wall,10,[X,base-H,.595],[X,base+.24,.57],.27,k*.12,'#475f38');
    }
   }
  }
  transformMesh(m,wall,(ax+bx)/2,(az+bz)/2,angle);
 }
 for(let [tx,tz] of points){
  m.cone(tx,0,tz,1.85,1.68,.65,dark,12);
  m.cone(tx,.65,tz,1.68,1.48,4.7,stone,12);
  for(let j=0;j<2;j++)m.cone(tx,1.05+j*3.65,tz,1.72-j*.14,1.72-j*.14,.12,light,16);
  for(let j=0;j<8;j++){
   let a=j*Math.PI/4,X=Math.cos(a),Z=Math.sin(a);
   let slit=(w,h)=>[tx+X*(1.64-h*.048)-Z*w,2+h,tz+Z*(1.64-h*.048)+X*w];
   m.quad(slit(-.086,0),slit(.086,0),slit(.086,1.16),slit(-.086,1.16),'#212622');
  }
  m.cone(tx,5.3,tz,1.85,1.85,.3,light,12);
  for(let j=0;j<10;j++){let a=j*Math.PI/5;m.box(tx+Math.cos(a)*1.55,5.6,tz+Math.sin(a)*1.55,.52,.7,.52,stone)}
  surface(m,MAT.roof,()=>{
   for(let k=0;k<6;k++){
    const r=1.57-k*.254;
    m.cone(tx,5.6+k*.475,tz,r,Math.max(.04,r-.31),.51,roof,16);
   }
  });
  for(let k=0;k<12;k++){
   const a=k*Math.PI/6,dx=Math.cos(a),dz=Math.sin(a);
   m.limb([tx+1.49*dx,4.67,tz+1.49*dz],[tx+1.74*dx,5.33,tz+1.74*dz],.094,.182,dark,5);
  }
  surface(m,MAT.metal,()=>m.cone(tx,8.37,tz,.078,.018,.47,'#a48146',7));
 }
 hall(m,x-6,z-5);
}
export const woodlandAttempts=19;
function terrain(px,py,detail=true,models=null,pines=null,includeFloor=true,instances=null){
 let m=new Mesh(),cx=Math.floor(px/480),cz=Math.floor(py/480);
 m.instances=instances;
 m.material=MAT.earth;
 let x0=-30+cx*24,z0=-18+cz*24,r=random(411+cx*1931+cz*731);
 if(includeFloor){
 const point=(x,z)=>[x,landHeight(x,z),z];
 const shade=(x,z)=>{
  let h=landHeight(x,z),dx=landHeight(x+.3,z)-h,dz=landHeight(x,z+.3)-h;
  let light=clamp(.91-dx*.7+dz*.5,.72,1.05);
  return groundColor(x,z).map(v=>v*light);
 };
 let grid=Array.from({length:17},(_,i)=>Array.from({length:17},(_,j)=>{
  let x=x0+i*1.5,z=z0+j*1.5;return {p:point(x,z),c:shade(x,z)};
 }));
 for(let i=0;i<16;i++)for(let j=0;j<16;j++){
  let a=grid[i][j],b=grid[i+1][j],c=grid[i+1][j+1],d=grid[i][j+1];
  coloredQuad(m,a.p,b.p,c.p,d.p,a.c,b.c,c.c,d.c);
 }
 }
 const tufts=random(5321+cx*127+cz*381);
 let grass=random(882+cx*197+cz*431);
 for(let i=0;i<(detail?1120:0);i++){
  let x=x0+grass()*24,z=z0+grass()*24,h=landHeight(x,z);
  if(h<-.45||Math.hypot(x+12,z)<15||x>0&&Math.abs(z-trailZ(x))<1.6)continue;
  meadow(m,x,h,z,.13+grass()**2*.47,grass);
  if(!includeFloor){
   for(let k=0;k<2;k++){
    const a=x+tufts()*.86-.43,b=z+tufts()*.86-.43;
    meadow(m,a,terrainHeight(a,b),b,.12+tufts()*.19,tufts);
   }
  }
  if(grass()<.048){
   const tint=grass()<.5?'#e0ae58':'#ad93bb';
   m.limb([x,h,z],[x+.045,h+.34,z],.008,.005,'#435734',3);
   for(let j=0;j<5;j++){
    const a=j*1.257;
    m.tri([x+.045,h+.34,z],[x+.045+.067*Math.cos(a),h+.369,z+.067*Math.sin(a)],
      [x+.045+.067*Math.cos(a+1),h+.37,z+.067*Math.sin(a+1)],tint);
   }
  }
 }
 for(let i=0;i<woodlandAttempts;i++){
  let x=x0+r()*24,z=z0+r()*24;
  if(trees.some(t=>Math.hypot(x+30-t.x/20,z+18-t.y/20)<2.8)||inPasture(x,z)||landHeight(x,z)<-.42||Math.hypot(x+12,z)<19||x>0&&Math.abs(z-trailZ(x))<3)continue;
  let scale=.65+r()*.85,kind=r(),treeSeed=Math.floor(r()*100000);
  if(pines && kind>=.18){
   // Aynı tohum dizisini ve iki ağaç türünün boy oranlarını koru.
   const height=(kind<.58?6.5:4.7)*scale*1.27;
   pines.push({x,y:landHeight(x,z),z,height,yaw:treeSeed*.001});
   continue;
  }
  if(instances&&kind<.18){instances.rocks.push(x,landHeight(x,z),z,scale);continue}
  onLand(m,x,z,()=>{
   if(kind<.18)surface(m,9,()=>m.ball(x,.25*scale,z,scale,scale*.72,scale*.82,'#747b68'));
   else woodland(m,x,z,scale*1.27,kind<.58,detail,random(treeSeed));
  });
 }
 // Dirt and wheel ruts blend directly into the terrain material.
 if(cx===0&&cz===0){
  // The stone paving meets the road at the gate.
  const buildingsStart=m.v.length;
  m.material=MAT.paving;
  let x=-12,z=0;
  for(let i=0;i<64;i++){
   let a=i*Math.PI/32,b=(i+1)*Math.PI/32;
   let P=t=>[x+Math.cos(t)*(14.7+Math.sin(t*9)*.18),.026,z+Math.sin(t)*(14.7+Math.sin(t*9)*.18)];
   m.tri([x,.026,z],P(a),P(b),'#a19a89');
  }
  m.material=MAT.stone;
  if(!models?.get('castle'))castle(m,x,z);
  const cottagesStart=m.v.length;
  if(!models?.get('house'))for(let [dx,dz,s] of cityHomes)home(m,x+dx,z+dz,s*1.36);
  // Dedicated rendering tags for masonry, paving, slate, timber and thatch.
  if(!includeFloor)for(let i=buildingsStart;i<m.v.length;i+=10){
   const k=m.v[i+6];
   if(k===MAT.stone)m.v[i+6]=i>=cottagesStart?19:14;
   if(k===MAT.paving)m.v[i+6]=15;
   if(k===MAT.roof)m.v[i+6]=m.v[i+3]>m.v[i+5]?18:16;
   if(k===MAT.wood)m.v[i+6]=17;
  }
  for(let [dx,dz] of [[-2.65,-3.3],[-2.14,-3.7],[-2.9,-4.1],[2.9,-2.7],[7,7],[-6,6],[-6.5,6.65],[-10,-2]])cask(m,x+dx,z+dz,.75+r()*.41);
  for(let i=0;i<254;i++){
   let a=r()*Math.PI*2,d=13.15+r()*1.24;
   if(Math.abs(a-Math.PI/8)<.19)continue;
   meadow(m,x+d*Math.cos(a),.04,z+d*Math.sin(a),.24+r()*.62,r);
  }
  for(let [dx,dz,s] of cityHomes)for(let i=0;i<16;i++){
   let X=x+dx+(i%2?1:-1)*s*(2.23+r()*.56),Z=z+dz+(r()-.5)*4.25*s;
   meadow(m,X,.05,Z,.19+r()*.5,r);
  }
  for(let [dx,dz] of [[-3,-2],[3,-3],[-4,4],[4,3]])lantern(m,x+dx,z+dz);
  m.material=MAT.wood;
  let [mx,,mz]=pos(390,330);
  m.box(mx,0,mz-1.1,2.8,.8,1.1,'#79533a');
  for(let dx of [-1.3,1.3])m.cone(mx+dx,0,mz-1.1,.08,.08,2.7,'#69452e',6);
  surface(m,13,()=>{
   for(let j=0;j<10;j++){
    let X=mx-1.5+j*.3,col=j%2?'#bda46d':'#893f32';
    let P=(u,v)=>[X+u*.3,2.84-v*.43-.11*Math.sin(v*Math.PI),mz-1.99+1.85*v];
    for(let i=0;i<4;i++)m.quad(P(0,i/4),P(1,i/4),P(1,(i+1)/4),P(0,(i+1)/4),col);
    m.quad(P(0,1),P(1,1),[X+.3,2.23,mz-.14],[X,2.23,mz-.14],col);
    m.tri([X+.3,2.23,mz-.14],[X,2.23,mz-.14],[X+.15,2.12,mz-.13],col);
   }
  });
  for(let side of [-1,1])m.limb([mx+side*1.31,2.87,mz-1.99],[mx+side*1.31,2.4,mz-.13],.058,.058,'#5c402a',6);
  for(let h of [.15,.76])m.box(mx,h,mz-.54,2.86,.108,.085,'#593620');
  for(let j=0;j<4;j++){m.ball(mx-1+j*.6,1,mz-.8,.13,.2,.13,j%2?'#69a5ca':'#bf6858');m.cone(mx-1+j*.6,1.14,mz-.8,.07,.07,.1,'#a58a5c',6)}
  let [kx,,kz]=pos(325,430);
  for(let j=0;j<3;j++){m.box(kx-1.7+j*.85,0,kz-1.2,.78,.85,.78,'#876043');m.box(kx-1.7+j*.85,.65,kz-1.2,.82,.12,.82,'#bb9160')}
  m.box(kx-.9,.85,kz-1.2,.78,.8,.78,'#946c48');
  for(let i=0;i<4;i++){
   const X=kx+(i===3?-.9:-1.7+i*.85),Y=i===3?.85:0,Z=kz-1.2;
   for(let side of [-1,1]){
    for(let h of [.06,.68])m.box(X,Y+h,Z+side*.39,.79,.075,.042,'#503827');
    m.limb([X-.33,Y+.14,Z+side*.397],[X+.33,Y+.65,Z+side*.397],.052,.052,'#ac7950',4);
    surface(m,MAT.metal,()=>m.box(X+side*.305,Y,Z,.063,.854,.82,'#514638'));
   }
  }
 }
 return m;
}
// Sculpted profiles share topology across the animation samples.
function profile(m,P,rows,color,n=12){
 const ring=([y,rx,rz,z=0,x=0],i)=>P(x+rx*Math.cos(i*2*Math.PI/n),y,z+rz*Math.sin(i*2*Math.PI/n));
 for(let j=1;j<rows.length;j++){
  let low=rows[j-1],high=rows[j];
  const N=i=>norm([Math.cos(i*2*Math.PI/n),(low[1]-high[1])/(high[0]-low[0]||1),Math.sin(i*2*Math.PI/n)]);
  for(let i=0;i<n;i++)m.quad(ring(low,i),ring(low,i+1),ring(high,i+1),ring(high,i),color,[N(i),N(i+1),N(i+1),N(i)]);
 }
}
function hero(m,p,col,pose={},me=false){
 let [x,,z]=pos(p.x,p.y),phase=pose.phase||0,w=pose.walk?Math.sin(phase):0;
 let hit=pose.attack?Math.sin(Math.PI*pose.attack):0,lean=hit*.13-(pose.react||0)*.16,bob=pose.walk?Math.abs(w)*.045:0;
 const P=(a,b,c)=>[x+a,b+bob-(pose.work?.32*Math.min(1,b):0),z+c+(pose.work?.52*Math.max(0,b-.8):0)];
 if(me)m.disk(x,.035,z,.48,'#d6b66b');
 let skin='#b57a58',hair=col==='#718399'?'#554338':'#39261d',leather='#523625',trim='#b18d57';
 for(let side of [-1,1]){
  let step=w*side*.31,hip=P(side*.122,.91,0),knee=P(side*.136,.52,step*.58),ankle=P(side*.142,.15,step);
  m.limb(hip,knee,.126,.092,'#484037',9);m.limb(knee,ankle,.104,.078,leather,9);
  m.ball(...P(side*.143,.111,step+.046),.096,.096,.164,'#39271d');
  m.limb(knee,add(knee,[0,-.068,0]),.114,.118,'#745039',9);
 }
 profile(m,P,[[.68,.305,.218],[.78,.292,.204],[1,.211,.169],[1.24,.266,.191,lean],[1.4,.283,.157,lean],[1.485,.102,.103,lean]],col);
 profile(m,P,[[.95,.241,.192],[1.043,.233,.18]],leather);
 profile(m,P,[[.67,.31,.222],[.7,.306,.22]],trim);
 for(let side of [-1,1]){
  m.limb(P(side*.12,1.451,lean),P(side*.311,1.356,lean),.098,.112,leather,10);
  m.limb(P(side*.27,1.378,lean),P(side*.289,1.369,lean),.118,.121,trim,10);
 }
 m.box(x,.966+bob,z+.18,.106,.065,.025,trim);
 m.limb(P(-.205,1.395,lean+.112),P(.174,1,.125),.047,.045,leather,7);
 m.limb(P(0,1.416,lean),P(0,1.57,lean),.096,.09,skin);
 profile(m,P,[[1.49,.06,.073,lean+.049],[1.54,.116,.11,lean+.02],[1.67,.142,.144,lean],[1.76,.133,.14,lean],[1.817,.062,.078,lean]],skin);
 profile(m,P,[[1.705,.144,.142,lean-.014],[1.8,.15,.153,lean-.025],[1.864,.109,.113,lean-.03],[1.88,0,0,lean-.03]],hair);
 profile(m,P,[[1.443,.04,.048,lean+.094],[1.526,.122,.112,lean+.043],[1.593,.131,.116,lean+.034]],hair);
 profile(m,P,[[1.389,.206,.163,lean],[1.447,.19,.181,lean],[1.523,.123,.133,lean]],col==='#718399'?'#344450':'#806039');
 for(let side of [-1,1]){
  m.ball(...P(side*.138,1.632,lean),.025,.043,.028,skin);
  m.ball(...P(side*.055,1.657,lean+.132),.024,.012,.012,'#211c16');
  m.limb(P(side*.015,1.68,lean+.141),P(side*.095,1.698,lean+.112),.009,.013,hair,5);
  let ext=side===1?hit:0,shoulder=P(side*.248,1.366,lean);
  let elbow=P(side*(.332-.055*ext),1.132+ext*.205,-w*side*.16+ext*.41);
  let hand=P(side*(.311-.07*ext),.93+ext*.38,.105-w*side*.245+ext*.62);
  m.ball(...shoulder,.113,.119,.131,col);
  m.limb(shoulder,elbow,.112,.081,col,9);
  m.limb(elbow,hand,.087,.054,leather,9);
  m.limb(elbow,add(mul(elbow,.81),mul(hand,.19)),.091,.092,trim,9);
  m.ball(...hand,.062,.09,.067,skin);
 }
 m.ball(...P(0,1.623,lean+.144),.026,.043,.028,skin);
 if(col==='#a76f46'){
  profile(m,P,[[1.742,.179,.175,lean],[1.78,.18,.181,lean],[1.845,.154,.155,lean],[1.888,.045,.051,lean],[1.89,0,0,lean]],'#743627');
  profile(m,P,[[1.74,.182,.18,lean],[1.758,.182,.18,lean]],trim);
 }
}
function creature(m,p,selected,pose={}){
 let [x,,z]=pos(p.x,p.y),phase=pose.phase||0,w=pose.walk?Math.sin(phase):0;
 let hit=pose.attack?Math.sin(Math.PI*pose.attack):0,bob=pose.walk?Math.abs(w)*.045:0;
 const P=(a,b,c)=>[x+a,b+bob,z+c];
 let skin=p.level>5?'#62694a':'#69794d',light=p.level>5?'#80885e':'#829567',cloth='#645044',tusk='#e4d7ad';
 if(selected)m.disk(x,.045,z,.72,'#d8b269');
 for(let s of [-1,1]){
  let step=w*s*.27;
  m.limb(P(s*.22,1,0),P(s*.24,.54,step*.5),.20,.15,cloth);
  m.limb(P(s*.24,.54,step*.5),P(s*.25,.18,step),.15,.13,skin);
  m.ball(...P(s*.25,.103,.09+step),.148,.13,.227,'#443328');
  m.limb(P(s*.25,.139,step),P(s*.24,.41,step*.68),.138,.161,'#463426',9);
  m.limb(P(s*.24,.371,step*.72),P(s*.24,.434,step*.65),.16,.171,'#886644',9);
 }
 profile(m,P,[[.88,.356,.256],[1.13,.314,.247],[1.43,.484,.29,hit*.085],[1.61,.535,.32,hit*.13],[1.73,.355,.239,.06+hit*.14]],skin);
 m.limb(P(-.375,1.604,.19),P(.246,1.12,.228),.076,.065,'#472c23',7);
 m.limb(P(0,.98,0),P(0,1.14,0),.40,.40,cloth,8);
 m.ball(x,1.66+bob,z+.08+hit*.14,.36,.27,.33,skin);
 m.ball(x,1.91+bob,z+.11+hit*.14,.34,.37,.31,light);
 m.ball(...P(0,1.896,.413+hit*.14),.096,.089,.055,skin);
 m.ball(...P(0,1.79,.33+hit*.14),.213,.091,.094,'#544332');
 for(let s of [-1,1]){
  m.limb(P(.035*s,2.012,.418+hit*.14),P(.267*s,2.082,.272+hit*.14),.038,.057,skin,7);
  m.ball(x+s*.14,1.99+bob,z+.36+hit*.14,.067,.05,.045,'#edb94b');
  m.limb(P(s*.32,1.94,.08),P(s*.58,2.03,.01),.13,.025,skin);
  m.limb(P(s*.20,1.66,.32+hit*.14),P(s*.22,1.89,.37+hit*.14),.07,.015,tusk,5);
  let ext=s===1?hit:0,shoulder=P(s*.48,1.56,0);
  let elbow=P(s*(.66-.08*ext),1.19+ext*.21,-w*s*.16+ext*.4);
  let hand=P(s*(.67-.18*ext),.90+ext*.55,-w*s*.23+ext*.86);
  m.ball(...shoulder,.218,.202,.226,'#3a3935');
  for(let j=0;j<3;j++){
   const r=.22-j*.027;
   m.limb(P(s*.48,1.51+j*.074,0),P(s*.48,1.59+j*.074,0),r,r-.024,j%2?'#917046':'#46535a',10);
  }
  m.limb(P(.14*s,1.99,.391+hit*.14),P(.14*s,1.99,.411+hit*.14),.022,.016,'#291f13',6);
  m.limb(P(s*.477,1.55,0),P(s*.49,1.597,0),.235,.23,'#ae8b52',9);
  m.limb(P(s*.52,1.71,0),P(s*.64,1.88,.022),.088,.004,tusk,7);m.limb(shoulder,elbow,.20,.16,skin);
  m.limb(elbow,hand,.17,.14,skin);
  m.limb(add(mul(elbow,.79),mul(hand,.21)),add(mul(elbow,.16),mul(hand,.84)),.176,.162,'#594234',8);m.ball(...hand,.18,.20,.17,skin);
 }
 profile(m,P,[[2.127,.303,.278,.1+hit*.14],[2.22,.253,.219,.092+hit*.14],[2.289,.146,.143,.073+hit*.14],[2.32,0,0,.07+hit*.14]],'#382d28');
 m.limb(P(0,2.22,.094+hit*.14),P(0,2.49,-.079+hit*.14),.087,.044,'#54382b',7);
}
function spellEffect(m,e,now){
 if(!e||e.until<=now)return;
 let t=clamp((now-(e.start||e.until-700))/(e.until-(e.start||e.until-700)),0,1);
 if(e.projectile){
  const [x,h,z]=pos(e.fromX+(e.x-e.fromX)*t,e.fromY+(e.y-e.fromY)*t);
  const lift=h-landHeight(...[e.x/20-30,e.y/20-18])+1.15;
  const col=e.kind==='occultist'?'#72ffff':e.kind==='arcanist'?'#ff8a38':'#ffffac';
  for(let i=0;i<5;i++){
    const r=(e.kind==='explorer'?.08:.2)*(1-i*.17);
    m.ball(x-(e.x-e.fromX)*i*.00045,lift,z-(e.y-e.fromY)*i*.00045,r,r,r,col);
  }
  return;
 }
 if(e.kind==='dodge'){
  let [ax,,az]=pos(e.fromX,e.fromY),[bx,,bz]=pos(e.x,e.y);
  let dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz)||1,nx=-dz/len,nz=dx/len;
  for(let j=-2;j<=2;j++)for(let i=0;i<8;i++){
   let point=(u,side)=>{
    let spread=(j*.12+side*.035)*(1-u)*(1-t*.7);
    return [ax+dx*u+nx*spread,.35+Math.abs(j)*.19+Math.sin(u*Math.PI)*.22,az+dz*u+nz*spread];
   };
   let u=i/8,v=(i+1)/8;
   m.quad(point(u,-1),point(v,-1),point(v,1),point(u,1),j%2?'#80d6f1':'#f0d392');
  }
  return;
 }
 let [x,,z]=pos(e.x,e.y),col=e.kind==='healthPotion'?'#ef8876':e.kind==='manaPotion'?'#7acafa':
  e.kind==='mystic'?'#80dcd6':e.kind==='arcanist'?'#c49aff':e.kind==='ranger'?'#a4df91':'#f2cd83';
 let radius=.3+t*(e.skill?2.1:1.0);
 for(let i=0;i<24;i++){
  let a=i*Math.PI/12,b=(i+1)*Math.PI/12;
  const pt=(r,v)=>[x+Math.cos(v)*r,.08,z+Math.sin(v)*r];
  m.quad(pt(radius,a),pt(radius,b),pt(radius+.06,b),pt(radius+.06,a),col);
 }
 for(let i=0;i<(e.skill?18:8);i++){
  let a=i*2.399+t*2,r=radius*(.3+(i%5)/7),h=.2+(1-t)*((i%4)*.38)+t*.7;
  m.cone(x+Math.cos(a)*r,h,z+Math.sin(a)*r,.07*(1-t)+.015,0,.2,col,4);
 }
 if(e.skill&&e.fromX!=null){
  let [a,,b]=pos(e.fromX,e.fromY);
  for(let i=0;i<8;i++){
   let u=(i/8+t)%1;
   m.ball(a+(x-a)*u,.9+Math.sin(u*Math.PI)*.6,b+(z-b)*u,.11,.11,.11,col);
  }
 }
}
const templates=new Map();
function instance(m,key,x,z,angle,build,nextKey=null,blend=0,nextBuild=null){
 function model(k,fn){
  let v=templates.get(k);
  if(!v){let temp=new Mesh();fn(temp);v=new Float32Array(temp.v);templates.set(k,v)}
  return v;
 }
 let v=model(key,build),v2=nextKey&&blend>0?model(nextKey,nextBuild):v;
 let cs=Math.cos(angle),sn=Math.sin(angle),ground=landHeight(x,z);
 for(let i=0;i<v.length;i+=10){
  let a=v[i]+(v2[i]-v[i])*blend,b=v[i+1]+(v2[i+1]-v[i+1])*blend,c=v[i+2]+(v2[i+2]-v[i+2])*blend;
  let nx=v[i+7]+(v2[i+7]-v[i+7])*blend,ny=v[i+8]+(v2[i+8]-v[i+8])*blend,nz=v[i+9]+(v2[i+9]-v[i+9])*blend;
  m.v.push(x+cs*a+sn*c,b+ground,z-sn*a+cs*c,v[i+3]+(v2[i+3]-v[i+3])*blend,v[i+4]+(v2[i+4]-v[i+4])*blend,v[i+5]+(v2[i+5]-v[i+5])*blend,v[i+6],
   cs*nx+sn*nz,ny,-sn*nx+cs*nz);
 }
}
function cachedHero(m,p,col,me,angle=0,pose={}){
 let [x,,z]=pos(p.x,p.y);
 let prefix='hero:'+col+':'+me+':',build=p=>t=>hero(t,{x:600,y:360},col,p,me);
 instance(m,prefix+(pose.key||'idle'),x,z,angle,build(pose),pose.next?prefix+pose.next.key:null,pose.blend||0,pose.next?build(pose.next):null);
}
function cachedCreature(m,p,selected,angle=0,pose={}){
 let [x,,z]=pos(p.x,p.y),level=p.level>5?6:1;
 let prefix='mob:'+level+':'+selected+':',build=p=>t=>creature(t,{x:600,y:360,level},selected,p);
 instance(m,prefix+(pose.key||'idle'),x,z,angle,build(pose),pose.next?prefix+pose.next.key:null,pose.blend||0,pose.next?build(pose.next):null);
}
function animationPose(walking,attack,now,react=0){
 if(react>0&&react<1){
  let f=react*4,i=Math.floor(f),at=n=>({key:'react'+n,react:Math.sin(Math.PI*n/4)});
  return {...at(i),next:at(i+1),blend:f-i};
 }
 if(attack>0&&attack<1){
  let f=attack*6,i=Math.floor(f),at=n=>({key:'hit'+n,attack:n/6});
  return {...at(i),next:at(i+1),blend:f-i};
 }
 if(walking){
  let f=now/125,i=Math.floor(f)%8,at=n=>({key:'walk'+(n%8),walk:true,phase:(n%8)*Math.PI/4});
  return {...at(i),next:at(i+1),blend:f-Math.floor(f)};
 }
 return {};
}

export {Mesh,landHeight,pos,terrain,cachedHero,cachedCreature,animationPose,spellEffect,hero,creature,clamp,smoothstep};

// Local +Z faces forward. All moving poses share vertex ordering for morph targets.
export function lamb(m,pose,selected){
 const {state,phase}=pose,dead=state==='Dead',graze=state==='Graze',run=state==='Flee';
 const stride=run?.24:state==='Wander'?.13:0,s=Math.sin(phase),bob=Math.abs(s)*stride*.38;
 const fleece='#f6ecd2',shadow='#d6c6a9',skin='#a58063',dark='#382d29';
 const ball=(...v)=>m.ball(...v),leg=(...v)=>m.limb(...v);
 const start=m.v.length;
 ball(0,.58+bob,0,.295,.30,.485,fleece);
 for(let i=-1;i<=1;i++){
  ball(0,.74+bob,i*.224,.25,.165,.232,fleece);
  for(let d of [-1,1])ball(d*.155,.58+bob,i*.23,.163,.218,.201,i===0?fleece:'#ede0c5');
 }
 for(let j=0;j<16;j++){
  const a=j*2.4;
  ball(.219*Math.sin(a),.675+bob+.15*Math.cos(a),.044*(j-7.5),.096,.086,.094,j%3?fleece:'#ded2b9');
 }
 ball(0,.60+bob,-.475,.103,.143,.09,shadow);
 for(let side of [-1,1])for(let front of [-1,1]){
  let x=side*.16,z=front*.29,step=s*side*front*stride,up=Math.max(0,Math.cos(phase)*side*front)*stride*.64;
  const knee=[x,.254+up*.5,z+step*.42-.04*front],hoof=[x,.065+up,z+step];
  leg([x,.51+bob,z],knee,.099,.058,shadow);
  leg(knee,hoof,.052,.035,skin);ball(...hoof,.054,.063,.076,dark);
 }
 const hx=dead?0:(graze?.042:.089)*s,hy=graze?.274+.035*s:.84+bob+.019*s,hz=graze?.605:.477;
 leg([0,.58+bob,.294],[hx,hy,hz],.186,.132,shadow);
 ball(hx,hy,hz,.176,.196,.196,'#cda883');
 ball(hx,hy+.115,hz-.025,.197,.123,.181,fleece);
 ball(hx,hy-.079,hz+.13,.124,.103,.12,'#e1bd9d');
 ball(hx,hy-.08,hz+.227,.061,.038,.034,dark);
 for(let d of [-1,1]){
  ball(hx+d*.208,hy+.043,hz-.04,.118,.052,.069,skin);
  ball(hx+d*.239,hy+.05,hz+.003,.079,.032,.034,'#d59185');
  ball(hx+d*.126,hy+.006,hz+.123,.029,dead?.006:.033,.027,dark);
 }
 if(dead)for(let i=start;i<m.v.length;i+=10){
  const x=m.v[i],nx=m.v[i+7];m.v[i]=.55-m.v[i+1];m.v[i+1]=x+.308;m.v[i+7]=-m.v[i+8];m.v[i+8]=nx;
 }
 if(selected&&!dead)m.disk(0,.027,0,.59,'#e7be6a');
}
