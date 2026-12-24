const add=(a,b)=>a.map((v,i)=>v+b[i]);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const mul=(a,k)=>a.map(v=>v*k);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>mul(a,1/(Math.hypot(...a)||1));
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
 for(let k=0;k<2;k++)spray(m,12,[x,y-.055,z],[x+.09*size,y+size,z],.64*size,k*1.57+x+z,
  r()<.5?'#88994b':'#677b36');
}
function woodland(m,x,z,s,conifer,detail,r){
 let height=(conifer?4.6:4)*s,lean=(r()-.5)*.4*s;
 surface(m,MAT.wood,()=>{
  m.limb([x,-.24,z],[x+lean,height*.68,z],.185*s,.079*s,'#624735',detail?7:4);
  m.limb([x+lean,height*.65,z],[x+lean,height*.95,z],.08*s,.015*s,'#564230',4);
 });
 if(conifer){
  let levels=detail?7:4,branches=detail?5:4;
  for(let k=0;k<levels;k++){
   let t=k/levels,y=height*(.21+.77*t),R=s*(1.55-1.22*t);
   for(let j=0;j<branches;j++){
    let a=j*Math.PI*2/branches+k*2.2+r()*.32,d=R*(.87+r()*.23);
    let X=x+lean*(.3+t*.7),Y=y+s*(.47+r()*.23);
    spray(m,11,[X,Y,z],[X+Math.cos(a)*d,y-s*.26,z+Math.sin(a)*d],
     R*.67,a+1.57,['#203f33','#28543c','#326344','#4b7344'][Math.floor(t*4)]);
   }
  }
  for(let j=0;j<3;j++)spray(m,11,[x+lean,height*.76,z],[x+lean,height*1.09,z],.39*s,j*1.047,'#4d784c');
 }else{
  for(let j=0;j<(detail?10:6);j++){
   let a=j*2.399+r()*.45,t=j/(detail?10:6),d=(1.27-t)*s;
   let X=x+lean+Math.cos(a)*d,Z=z+Math.sin(a)*d,y=height*(.55+.44*t),R=(.83+r()*.42)*s;
   if(detail)surface(m,MAT.wood,()=>m.limb([x+lean*.76,height*.4,z],[X,y,Z],.074*s,.018*s,'#614733',4));
   for(let k=0;k<(detail?3:2);k++){
    let b=a+k*1.25,tilt=k===2?.94:.38;
    spray(m,10,[X-R*Math.sin(b)*tilt,y-R*(1-tilt*.64),Z+R*Math.cos(b)*tilt],
     [X+R*Math.sin(b)*tilt,y+R*(1-tilt*.64),Z-R*Math.cos(b)*tilt],R,b,
     ['#35542d','#4f7239','#638341','#80964a'][Math.floor(t*4)]);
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
 surface(m,MAT.wood,()=>m.box(x,.27,z,3.3*s,2.16*s,2.7*s,'#b38a5c'));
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
export {Mesh,home,lantern,woodland,meadow,random,cask,MAT}