// Rig-independent curves sampled at 30 Hz, in radians. Preserve Wolfmark foot contacts.
import curves from './kadim-curves.json' with {type:'json'};
export function sample(name,phase){
 const rows=curves[name],f=phase%1*rows.length,i=Math.floor(f),b=rows[(i+1)%rows.length];
 return rows[i].map((v,j)=>v+(b[j]-v)*(f-i));
}
// Time warp each take so the tool arrives on the local impact tick.
export function workCurve(mining,cycles){
 const keys=mining?[128,150,174.5,205]:[46,83],span=mining?103:79;
 const start=mining?112:17,name=mining?'mining_mixamo':'lumberig';
 const index=Math.floor(cycles)%keys.length,hit=keys[index];
 const left=((keys[index-1]??keys.at(-1)-span)+hit)/2;
 const right=((keys[index+1]??keys[0]+span)+hit)/2;
 const t=cycles%1;
 const frame=t<.52?left+(hit-left)*t/.52:hit+(right-hit)*(t-.52)/.48;
 return sample(name,(start+(frame-start+span)%span)/curves[name].length);
}
export function turnController(){
 let target,start,arc,elapsed,duration;
 return (yaw,desired,dt,directed)=>{
  const wrap=v=>Math.atan2(Math.sin(v),Math.cos(v));
  if(directed){target=undefined;return wrap(desired-yaw)*(1-Math.exp(-dt*27))}
  if(desired!=null&&(target==null||Math.abs(wrap(desired-target))>.001)){
   target=desired;start=yaw;arc=wrap(target-start);
   duration=.15+.12*Math.abs(arc)/Math.PI;elapsed=0;
  }
  if(target==null)return 0;
  const t=Math.min(1,(elapsed+=dt)/duration);
  return wrap(start+arc*t*(2-t)-yaw);
 };
}
