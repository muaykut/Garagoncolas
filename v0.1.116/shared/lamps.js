// Lamp feet are 0.25 m across the radius. Preserve 0.10 m clearance.
export function roundBase(o){return o[2]===7&&o[3]===7&&o[1]>=420}
export function lampAt(obstacles,x,y){
 for(let i=0;i<obstacles.length;i++){
  const o=obstacles[i];
  if(!roundBase(o))continue;
  const a=x-o[0],b=y-o[1];
  if(a*a+b*b<49)return o;
 }
 return null;
}
export function insideObstacle(o,x,y){
 const a=x-o[0],b=y-o[1];
 return roundBase(o)?a*a+b*b<49:Math.abs(a)<o[2]&&Math.abs(b)<o[3];
}
// Advance along the rim without converting a head-on collision into a teleport.
export function skimLamp(out,o,x,y,dx,dy){
 const a=x-o[0],b=y-o[1],length=Math.hypot(a,b)||1;
 const side=(a*dy-b*dx)/length;
 const angle=Math.atan2(b,a)+side/7;
 out.x=o[0]+7.001*Math.cos(angle);out.y=o[1]+7.001*Math.sin(angle);
}