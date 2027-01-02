// Local metres. Playback rate follows travelled distance, not the render clock.
export const strideLength=2.40,sideStride=1.02;
const tau=Math.PI*2;
const ease=x=>{const t=Math.min(1,Math.max(0,x));return t*t*(3-2*t)};
export function locomotion(m,phase,t,time){
 const side=phase==='strafe',dash=phase==='chargeRun';
 const forward=phase==='chase'||phase==='walk'||phase==='Walking_With_Sword';
 const moving=forward||side||dash;
 const dt=time-(m.lastTime??time);
 const switching=m.moving!==moving||moving&&side!==m.side;
 if(switching){
  m.from=m.run??0;m.transition=time;
  m.moving=moving;
  if(moving)m.side=side;
 }
 if(dt<0||dt>.24||m.lastTime===undefined)m.transition=time-1;
 const mix=ease((time-m.transition)/.115);
 m.lastTime=time;
 m.run=m.from+((moving?1:0)-m.from)*mix;
 if(moving)m.cycle=dash?t*2:t/(side?sideStride:strideLength);
 const a=(m.cycle||0)*tau;
 m.step=Math.cos(a)*m.run;
 m.shift=Math.sin(a)*m.run;
 m.drop=(.083+.049*Math.cos(2*a))*m.run;
 m.pelvis=-.165*m.step;
 m.cloak=m.run*(.235+.082*Math.sin(2*a-.85));
 m.sway=.041*m.shift;
}
export function footTarget(m,s,end,foot){
 if(!foot)return;
 if(m.plant){
  // Load the trailing leg and lift the advancing boot during each impulse.
  const front=s*m.plant>0;
  const weight=Math.abs(m.plant);
  end.z+=weight*(front?.39:-.32);
  if(front)end.y+=.18*weight;
  foot.rotation.x+=weight*(front?-.2:.32);
 }
 if(!m.run)return;
 const p=((m.cycle+(s>0?.5:0))%1+1)%1;
 const swing=Math.max(0,(p-.5)*2);
 // In stance the local heel travels backwards exactly as far as the root advances.
 // A cubic return matches the contact speed at both ends of the swing.
 const u=.25-p+ease(swing);
 const lift=Math.sin(Math.PI*swing);
 const x=m.side?s*.265+u*sideStride:s*.256;
 const z=m.side?s*.105:u*strideLength;
 end.x+=(x-end.x)*m.run;
 end.z+=(z-end.z)*m.run;
 end.y+=m.run*(.205*lift*lift+.047*lift);
 foot.rotation.x=m.run*lift*(.24*Math.cos(Math.PI*swing)+.07);
 foot.rotation.y=s*(.17-.11*m.run);
}
