// Seconds in each phase, world metres in the ground plane.
export const phases=['prep','cast','impact','cleanup'];
export const lengths={
 charge:[1,.48,.5,.45],cleave:[1,0,.4,.45],
 blade:[1.5,1.1,.5,.45],melee:[.8,.36,.6,.45]
};
export const speed=26;
export const fallTime=i=>.4+i*.085;
export function phaseDuration(a,index){
 return a.type==='cleave'&&index===1?Math.hypot(a.ex-a.x,a.ez-a.z)/speed:lengths[a.type][index];
}
export function segmentDistance(x,z,ax,az,bx,bz){
 const dx=bx-ax,dz=bz-az;
 const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));
 return Math.hypot(x-ax-t*dx,z-az-t*dz);
}
export function crescentHit(side,forward,from,to){
 const depth=forward+side*side/8;
 return Math.abs(side)<=4&&depth>=from-.65&&depth<=to+.65;
}
