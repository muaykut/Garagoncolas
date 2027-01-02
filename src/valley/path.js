// x, z and elevation in metres. The client and server use identical walkable strips.
export const landingSize=5;
export const landings=[[0,87.5,21.2],[0,75.5,26.6]];
const flat=([x,z,y])=>[[x,z+landingSize/2,y],[x,z-landingSize/2,y]];
export const path=[[0,106,17.5],[0,95,17.5],...flat(landings[0]),...flat(landings[1]),[0,66,32],[0,60,32],[0,54,35],[0,53,35]];
export const stairCenter=()=>path[0][0];
export const dockSpawn={x:(stairCenter()+30)*20,y:(path[1][1]+4+18)*20};
// Shared dimensions of the 48 tangent wall sections and their inner coping.
export const mosaicRadius=43.5;
export const gallery={count:48,radius:59,depth:2.32};
const bay=2*Math.PI/gallery.count;
export const wallFace=gallery.radius-gallery.depth/2;
const clearance=.32;
const limit=wallFace-clearance;
export const throne={z:-49,radius:10.35,rise:.25,run:.74,steps:8};
// Carry the nave into the north gallery, past the inner face of the coping.
export const nave={front:-48.85,back:-gallery.radius-.4,halfWidth:4.4};
const solids=[
 [0,(nave.front+nave.back)/2,nave.halfWidth,(nave.front-nave.back)/2],[0,-47.16,1.72,1.29],
 ...[-1,1].flatMap(s=>[[s*3.93,-48.55,.95,1.25],[s*9.9,-49.32,.88,1.16],
  [s*7,-49.19,2.13,.19]]),
 [-2.49,56.85,.5,2.85],[2.49,56.85,.5,2.85]
];
export function elevation(x,z){
 if(z>=throne.z&&z<-38){
  const d=throne.radius-Math.hypot(x,z-throne.z);
  let y=35+throne.rise*Math.max(0,Math.min(throne.steps,d/throne.run+.5));
  if(Math.abs(x)<2.325&&z<-45.53)y=37.25;
  if(Math.abs(x)<2.085&&z<-45.9)y=37.475;
  return y;
 }
 if(z>54&&z<59&&Math.abs(x)>2.49)return 35;
 for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i];
  if(z>=b[1])return a[2]+(b[2]-a[2])*Math.max(0,(a[1]-z)/(a[1]-b[1]));
 }
 return 35;
}
// Advance the swept centre in pieces shorter than the capsule radius.
// Project each piece onto the nearest navigable surface, sliding along its tangent.
export function constrain(px,py,nx,ny,out={}){
 let x=px/20-30,z=py/20-18;
 const steps=Math.max(1,Math.ceil(Math.hypot(nx-px,ny-py)/3));
 const dx=(nx-px)/(20*steps),dz=(ny-py)/(20*steps);
 for(let k=0;k<steps;k++){
  x+=dx;z+=dz;
  // The pier, square landings and gallery entrance share one centreline.
  if(z>=path[5][1]&&z<=path[2][1]){
   const margin=landingSize/2-Math.min(Math.abs(z-landings[0][1]),Math.abs(z-landings[1][1]));
   const width=1.65+Math.max(0,Math.min(landingSize/2-2.43,margin*.8));
   x=Math.max(-width,Math.min(width,x));
   continue;
  }
  const r=Math.hypot(x,z);
  if(r<37)continue;
  if(z<-38||z>53&&z<61){
   for(const [cx,cz,hx,hz] of solids){
    const u=x-cx,v=z-cz,ax=hx+clearance-Math.abs(u),az=hz+clearance-Math.abs(v);
    if(ax<=0||az<=0)continue;
    if(ax<az)x+=u<0?-ax:ax;
    else z+=v<0?-az:az;
   }
  }
  if(r<limit-.5)continue;
  // Project against the inward face of the nearest bay, not a circular radius.
  const angle=Math.round(Math.atan2(x,z)/bay)*bay;
  const sx=Math.sin(angle),sz=Math.cos(angle);
  let gap=x*sx+z*sz-limit;
  if(gap<=0)continue;
  let X=x-sx*gap,Z=z-sz*gap;
  // The open southern bay leads to the stair strip.
  if(z<53){x=X;z=Z;continue}
  for(let i=1;i<path.length;i++){
   const a=path[i-1],b=path[i],vx=b[0]-a[0],vz=b[1]-a[1];
   const t=Math.max(0,Math.min(1,((x-a[0])*vx+(z-a[1])*vz)/(vx*vx+vz*vz)));
   const u=x-a[0]-vx*t,v=z-a[1]-vz*t,d=Math.hypot(u,v);
   const g=d-(i===1?Math.min(2.45,1.65+Math.min(t,1-t)*8):1.65);
   if(g>=gap)continue;
   if(g<=0){X=x;Z=z;break}
   gap=g;X=x-u*g/d;Z=z-v*g/d;
  }
  x=X;z=Math.min(path[0][1]-.5,Z);
 }
 out.x=(x+30)*20;out.y=(z+18)*20;return out;
}
export const predictPosition=(x,y,dx,dy,out)=>constrain(x,y,x+dx,y+dy,out);

