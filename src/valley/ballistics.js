import {landHeight,terrainHeight} from './world-geometry.js';
export const PARPALI_SCALE=.25,PARPALI_AIM=1.1*PARPALI_SCALE;
export function parpaliScale(m){return PARPALI_SCALE*(m.elite?1.8:1)}
export function parpaliAim(m){return 1.1*parpaliScale(m)}
export function isInsect(m){return m.kind==='parpali'||m.kind==='halys'}
export const multiplier={head:2,heart:1.5,body:1};
export const floor=(x,y)=>landHeight(x/20-30,y/20-18);
// Coordinates use metres, X and Z on the ground and Y up.
export function volumes(m){
 const x=m.x/20-30,z=m.y/20-18;
 if(m.kind==='lamb'){
  const h=terrainHeight(x,z),graze=m.state==='Graze',a=m.angle||0;
  const part=(id,f,y,w,r,d)=>[id,x+Math.sin(a)*f,h+y,z+Math.cos(a)*f,w,r,d];
  return [part('head',graze?.62:.5,graze?.25:.84,.22,.22,.22),
   part('heart',.19,.59,.135,.13,.135),part('body',.16,.56,.34,.35,.34),part('body',-.17,.56,.34,.35,.34)];
 }
 const h=landHeight(x,z),k=1;
 if(isInsect(m))return worldBoxes(m,x,h,z);
 return [['head',x,h+1.96*k,z,.34*k,.34*k,.34*k],['heart',x,h+1.46*k,z,.19*k,.155*k,.285*k],
  ['body',x,h+1.36*k,z,.55*k,.47*k,.39*k],['body',x,h+.96*k,z,.4*k,.33*k,.39*k],
  ...[-1,1].flatMap(s=>[['body',x+s*.48*k,h+1.55*k,z,.235*k,.23*k,.235*k],['body',x+s*.63*k,h+1.17*k,z,.2*k,.45*k,.21*k]]),
  ...[-1,1].map(s=>['body',x+s*.22*k,h+.47*k,z,.18*k,.56*k,.2*k])];
}
// Local +Z faces forward. Half extents include 10% edge allowance;
// lower legs fill the gaps within each tripod, not the space beyond the claws.
export const showHitboxes=false;
export const parpaliBoxes=[];
function box(zone,x,y,z,w,h,d){
 parpaliBoxes.push([zone,x,y,z,w*1.1,h*1.1,d*1.1]);
}
box('body',0,1.29,-.18,.54,.5,.65);
box('body',0,1.18,-.94,.51,.44,.49);
box('body',0,1.07,-1.59,.34,.31,.36);
box('body',0,1.1,.87,.08,.23,.28);
box('body',0,.92,1.19,.045,.09,.11);
box('body',0,1.13,-.23,.89,.18,.73);
for(const side of [-1,1]){
 box('body',side*.76,1.19,-.18,.27,.18,.67);
 box('body',side*1.02,.8,-.18,.24,.35,.81);
 box('body',side*1.24,.32,-.18,.23,.31,.97);
 box('body',side*1.43,.07,-.18,.16,.068,1.04);
 // Sample the curved shell in narrowing strips, with a lower outer rim.
 for(let i=0;i<8;i++){
  const v=(i+.5)/8;
  const width=.18+1.17*Math.pow(Math.sin(Math.PI*v),.54)*(.54+.84*v);
  for(let j=0;j<4;j++){
   const u=(j+.5)/4;
   const x=.025+u*width+.38*v**5;
   const y=1.81+.19*Math.sin(v*Math.PI)-.31*v*v-.61*u*u+.07*Math.sin(u*Math.PI)+.06*x;
   const z=.13-2.12*v-.17*u+.12*Math.sin(u*Math.PI);
   box('body',side*x,y,z,width/8+.048,.105+.088*u,.165);
  }
 }
}
box('body',0,1.51,.39,.38,.26,.35);
box('head',0,1.815,.35,.39,.175,.36);
box('heart',0,1.46,-.12,.18,.14,.24);

// Folded shield narrows towards the tail. The leg spans are shared
// with the six-joint tripod rig; antenna tips are intentionally excluded.
export const halysBoxes=[
 ['body',0,1.30,-.32,.66,.52,.67],
 ['body',0,1.27,-1.09,.59,.42,.42],
 ['body',0,1.26,-1.64,.35,.29,.28],
 ['body',0,1.67,-.12,.72,.26,.44],
 ['body',0,1.64,-.58,1.08,.21,.36],
 ['body',0,1.55,-1.12,.92,.20,.33],
 ['body',0,1.46,-1.57,.62,.17,.22],
 ['body',0,1.14,.92,.09,.30,.27],
 ['body',0,1.14,-.18,.84,.18,.73],
 ['head',0,1.58,.54,.37,.28,.37],
 ['heart',0,1.44,-.14,.19,.13,.22]
];
for(const side of [-1,1]){
 halysBoxes.push(['body',side*.76,1.19,-.18,.30,.20,.74],
 ['body',side*1.02,.8,-.18,.264,.385,.89],
 ['body',side*1.24,.32,-.18,.25,.34,1.07],
 ['body',side*1.43,.07,-.18,.176,.075,1.14]);
}
function boxesFor(m){return m.kind==='halys'?halysBoxes:parpaliBoxes}
// Snapshot/debug API only. The hot path transforms the segment instead.
function worldBoxes(m,x,h,z){
 const k=parpaliScale(m),a=m.angle||0,c=Math.cos(a),s=Math.sin(a);
 return boxesFor(m).map(([zone,u,v,w,rx,ry,rz])=>
  [zone,x+k*(c*u+s*w),h+k*v,z+k*(c*w-s*u),k*rx,k*ry,k*rz,a]);
}
function slab(x,y,z,dx,dy,dz,w,h,d){
 let lo=0,hi=1;
 for(let i=0;i<3;i++){
  const p=i===0?x:i===1?y:z,v=i===0?dx:i===1?dy:dz,r=i===0?w:i===1?h:d;
  if(Math.abs(v)<1e-10){if(Math.abs(p)>r)return Infinity;continue}
  const a=(-r-p)/v,b=(r-p)/v;
  lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));
  if(lo>hi)return Infinity;
 }
 return lo;
}
function insectHit(a,b,m,out,x,z,yaw){
 const k=parpaliScale(m),pad=2.35*k;
 if(Math.min(a.x,b.x)>x+pad||Math.max(a.x,b.x)<x-pad||
    Math.min(a.z,b.z)>z+pad||Math.max(a.z,b.z)<z-pad)return null;
 const angle=yaw||0,c=Math.cos(angle),s=Math.sin(angle);
 // Inverse of the render rig's ground tilt, followed by inverse yaw.
 const span=.96*k;
 let nx=landHeight(x-span,z)-landHeight(x+span,z);
 let nz=landHeight(x,z-span)-landHeight(x,z+span);
 const length=Math.hypot(nx,2*span,nz),ny=2*span/length;
 nx/=length;nz/=length;
 const ax=(a.x-x)/k,ay=(a.y-landHeight(x,z))/k,az=(a.z-z)/k;
 const vx=(b.x-a.x)/k,vy=(b.y-a.y)/k,vz=(b.z-a.z)/k;
 const shift=ay+(nx*ax+nz*az)/(1+ny),delta=vy+(nx*vx+nz*vz)/(1+ny);
 const ox=ax-nx*shift,oz=az-nz*shift,ux=vx-nx*delta,uz=vz-nz*delta;
 const px=c*ox-s*oz,pz=s*ox+c*oz,py=nx*ax+ny*ay+nz*az;
 const dx=c*ux-s*uz,dz=s*ux+c*uz,dy=nx*vx+ny*vy+nz*vz;
 if(slab(px,py-1,pz+.43,dx,dy,dz,1.7,1.25,1.83)===Infinity)return null;
 let first=Infinity,vital=Infinity,zone='body';
 const boxes=boxesFor(m);
 for(let i=0;i<boxes.length;i++){
  const r=boxes[i];
  const t=slab(px-r[1],py-r[2],pz-r[3],dx,dy,dz,r[4],r[5],r[6]);
  if(t<first)first=t;
  if(r[0]!=='body'&&t<vital){zone=r[0];vital=t}
 }
 if(first===Infinity)return null;
 out.zone=zone;out.t=first;return out;
}
function oval(out,zone,a,b,x,y,z,w,h,d){
 const ox=(a.x-x)/w,oy=(a.y-y)/h,oz=(a.z-z)/d;
 const dx=(b.x-a.x)/w,dy=(b.y-a.y)/h,dz=(b.z-a.z)/d;
 const A=dx*dx+dy*dy+dz*dz,B=ox*dx+oy*dy+oz*dz,C=ox*ox+oy*oy+oz*oz-1;
 const disc=B*B-A*C;if(A<1e-12||disc<0)return false;
 const root=Math.sqrt(disc),t=Math.max(0,(-B-root)/A);
 if(t>1||(-B+root)/A<0)return false;
 if(t<out.t){out.zone=zone;out.t=t}
 return true;
}
export function trace(a,b,m,out={},mx=m.x,my=m.y,angle=m.angle){
 const x=mx/20-30,z=my/20-18;
 if(isInsect(m))return insectHit(a,b,m,out,x,z,angle);
 out.t=Infinity;
 if(m.kind==='kangal'){
  const h=landHeight(x,z)+(m.lift||0),dx=Math.sin(angle),dz=Math.cos(angle);
  oval(out,'head',a,b,x+dx*1.28,h+1.85,z+dz*1.28,.48,.54,.48);
  for(let i=-1;i<=1;i++)
   oval(out,'body',a,b,x+dx*i*.66,h+1.16,z+dz*i*.66,.54,.64,.54);
  return out.t===Infinity?null:out;
 }
 if(m.kind==='tarcit'){
  const h=landHeight(x,z)+(m.lift||0);
  if(oval(out,'head',a,b,x,h+2.87,z,.32,.38,.32))return out;
  if(oval(out,'heart',a,b,x,h+2.12,z,.23,.21,.36))return out;
  oval(out,'body',a,b,x,h+1.81,z,.61,.83,.42);
  for(let i=-1;i<=1;i+=2){
   oval(out,'body',a,b,x+i*.61,h+2.04,z,.26,.57,.32);
   oval(out,'body',a,b,x+i*.28,h+.67,z,.27,.76,.33);
  }
  return out.t===Infinity?null:out;
 }
 if(m.kind==='lamb'){
  const h=terrainHeight(x,z),graze=m.state==='Graze',s=Math.sin(angle||0),c=Math.cos(angle||0),f=graze?.62:.5;
  if(oval(out,'head',a,b,x+s*f,h+(graze?.25:.84),z+c*f,.22,.22,.22))return out;
  if(oval(out,'heart',a,b,x+s*.19,h+.59,z+c*.19,.135,.13,.135))return out;
  oval(out,'body',a,b,x+s*.16,h+.56,z+c*.16,.34,.35,.34);
  oval(out,'body',a,b,x-s*.17,h+.56,z-c*.17,.34,.35,.34);
 }else{
  const h=landHeight(x,z);
  if(oval(out,'head',a,b,x,h+1.96,z,.34,.34,.34))return out;
  if(oval(out,'heart',a,b,x,h+1.46,z,.19,.155,.285))return out;
  oval(out,'body',a,b,x,h+1.36,z,.55,.47,.39);
  oval(out,'body',a,b,x,h+.96,z,.4,.33,.39);
  for(let i=-1;i<=1;i+=2){
   oval(out,'body',a,b,x+i*.48,h+1.55,z,.235,.23,.235);
   oval(out,'body',a,b,x+i*.63,h+1.17,z,.2,.45,.21);
   oval(out,'body',a,b,x+i*.22,h+.47,z,.18,.56,.2);
  }
 }
 return out.t===Infinity?null:out;
}
export function point(s,t,out={}){
 out.x=(s.fromX+(s.x-s.fromX)*t)/20-30;
 out.y=s.fromH+(s.h-s.fromH)*t;
 out.z=(s.fromY+(s.y-s.fromY)*t)/20-18;
 return out;
}
export function movingStart(a,m,prev,out={}){
 if(!prev||Math.hypot(m.x-prev.x,m.y-prev.y)>40)return a;
 out.x=a.x+(m.x-prev.x)/20;out.z=a.z+(m.y-prev.y)/20;
 out.y=a.y+floor(m.x,m.y)-floor(prev.x,prev.y);
 return out;
}
