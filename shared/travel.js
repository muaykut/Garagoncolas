// Garagoncolas uses 20 map units per metre. Stop against a body and retain tangent motion.
export const separation=12.2;
export function travel(x,y,dx,dy,out,peers,id,move){
 for(const p of peers){
  if(p.id===id||p.hp<=0)continue;
  const a=x-p.x,b=y-p.y,dot=a*dx+b*dy;
  if(dot>=0)continue;
  const gap=Math.max(0,a*a+b*b-separation**2);
  const disc=dot*dot-(dx*dx+dy*dy)*gap;
  if(disc<=0)continue;
  const t=gap/(-dot+Math.sqrt(disc));
  if(t>=1)continue;
  const nx=a+dx*t,ny=b+dy*t;
  const normal=(nx*dx+ny*dy)*(1-t)/(nx*nx+ny*ny);
  dx-=nx*normal;dy-=ny*normal;
 }
 move(x,y,dx,dy,out);
 for(const p of peers){
  if(p.id===id||p.hp<=0)continue;
  if(Math.hypot(out.x-p.x,out.y-p.y)+1e-7<Math.min(separation,Math.hypot(x-p.x,y-p.y))){
   out.x=x;out.y=y;break;
  }
 }
 return out;
}

// Resolve duplicate entry points without moving an already connected player.
export function entryPoint(p,peers,blocked,bounds){
 const free=(x,y)=>peers.every(q=>q.hp<=0||Math.hypot(q.x-x,q.y-y)>=separation);
 if(free(p.x,p.y))return;
 for(let i=1;i<=5;i++){
  for(let j=0;j<i*6;j++){
   const a=j*Math.PI/(i*3),x=p.x+13*i*Math.cos(a),y=p.y+13*i*Math.sin(a);
   if(x<bounds.min||x>bounds.maxX||y<bounds.min||y>bounds.maxY||blocked(x,y)||!free(x,y))continue;
   p.x=x;p.y=y;return;
  }
 }
}

export function playback(q,now){
 const frames=q.frames;
 if(!frames?.length)return q.src;
 const at=now-65;
 while(frames.length>1&&frames[1].at<=at)frames.shift();
 const [a,b]=frames;
 if(!b||at<=a.at)return a;
 const t=(at-a.at)/(b.at-a.at);
 return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
}
