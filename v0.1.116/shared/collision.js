import {roundBase} from './lamps.js';

// Network units (20 per metre). Boxes use a local tangent and its perpendicular.
export function createCollision(obstacles=[],bounds){
 const shapes=[];
 function box(x,y,w,h,u=1,v=0){shapes.push({x,y,w,h,u,v})}
 function circle(x,y,r){shapes.push({x,y,r})}
 for(const o of obstacles){
  if(roundBase(o))circle(o[0],o[1],7);
  else box(...o);
 }
 const towers=Array.from({length:8},(_,i)=>[
  360+310*Math.cos(i*Math.PI/4),360+310*Math.sin(i*Math.PI/4)
 ]);
 for(let i=0;i<8;i++){
  const [x,y]=towers[i],[bx,by]=towers[(i+1)%8];
  const length=Math.hypot(bx-x,by-y),u=(bx-x)/length,v=(by-y)/length;
  circle(x,y,36);
  function panel(from,to){
   const mid=(from+to)/2;
   box(x+u*mid,y+v*mid,(to-from)/2,15.6,u,v);
  }
  if(i===0){panel(0,length/2-31);panel(length/2+31,length)}
  else panel(0,length);
 }

 // Sweep the complete segment, including glancing steps whose endpoints are clear.
 function hit(x,y,dx,dy){
  if(Math.min(x,x+dx)>710 || Math.min(y,y+dy)>710)return null;
  let best=null,limit=1;
  const speed2=dx*dx+dy*dy;
  for(const s of shapes){
   const a=x-s.x,b=y-s.y;
   let t,nx,ny;
   if(s.r){
    const c=a*a+b*b-s.r*s.r;
    if(c<0)return {t:0,nx:0,ny:0};
    const dot=a*dx+b*dy;
    if(dot>=0)continue;
    const disc=dot*dot-speed2*c;
    if(disc<=0)continue;
    t=c/(-dot+Math.sqrt(disc));
    if(t>limit)continue;
    nx=(a+t*dx)/s.r;ny=(b+t*dy)/s.r;
   }else{
    const {u,v,w,h}=s;
    const X=a*u+b*v,Y=b*u-a*v,U=dx*u+dy*v,V=dy*u-dx*v;
    if(Math.abs(X)<w && Math.abs(Y)<h)return {t:0,nx:0,ny:0};
    if((!U && Math.abs(X)>=w)||(!V && Math.abs(Y)>=h))continue;
    const sx=Math.sign(U),sy=Math.sign(V);
    const tx=U?(-sx*w-X)/U:-Infinity,ty=V?(-sy*h-Y)/V:-Infinity;
    t=Math.max(tx,ty);
    if(t<0 || t>limit || (U && t>=(sx*w-X)/U) || (V && t>=(sy*h-Y)/V))continue;
    if(tx>ty){nx=-sx*u;ny=-sx*v}
    else{nx=sy*v;ny=-sy*u}
   }
   limit=t;best={t,nx,ny};
  }
  return best;
 }
 function blocked(x,y){return !!hit(x,y,0,0)}
 function move(x,y,dx,dy,out={}){
  // Stop just before contact and project only the unused displacement.
  // A second contact can close a corner. Never apply unswept remainder.
  for(let i=0;i<4 && (dx||dy);i++){
   dx=Math.max(bounds.min,Math.min(bounds.maxX,x+dx))-x;
   dy=Math.max(bounds.min,Math.min(bounds.maxY,y+dy))-y;
   const contact=hit(x,y,dx,dy);
   if(!contact){x+=dx;y+=dy;break}
   const {t,nx,ny}=contact;
   if(!nx&&!ny)break;
   const advance=Math.max(0,t-.0001/Math.hypot(dx,dy));
   x+=dx*advance;y+=dy*advance;
   const inward=dx*nx+dy*ny;
   dx=(dx-inward*nx)*(1-t);
   dy=(dy-inward*ny)*(1-t);
   if(Math.abs(dx)+Math.abs(dy)<1e-8)break;
  }
  out.x=x;out.y=y;return out;
 }
 return {hit,blocked,move};
}
