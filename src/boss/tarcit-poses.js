import {locomotion} from './tarcit-gait.js';
// The blade points down local -Y. The right hand sits next to the guard,
// the left just below the pommel. Both targets share one rigid transform.
const ease=t=>{const u=Math.max(0,Math.min(1,t));return u*u*(3-2*u)};
const guard=new Set(['Idle_Guard','Walking_With_Sword','ready','idle','walk','strafe','chase','windup','slash','recover',
 'chargePrep','chargeRun','chargeRecover','cleavePrep','cleaveSwing','bladePrep','bladeDrop']);
export function attackPose(phase,t,out,time=0){
 const rush=phase==='chargeRun';
 const c=rush?1:phase==='chargePrep'?ease(t):phase==='chargeRecover'?1-ease(t):0;
 const b=phase==='bladePrep'?ease(t):phase==='bladeDrop'?1-ease(t/.7):0;
 const strike=phase==='slash'||phase==='cleaveSwing',recover=phase==='recover';
 const d=strike?1:recover?1-ease(t):phase==='windup'||phase==='cleavePrep'?ease(t):0;
 const swing=strike?ease((t-.08)/.84):recover?1:0;
 const turn=2*swing-1;
 locomotion(out,phase,t,time);
 out.guard=guard.has(phase)?1:phase==='impact'?ease((t-.48)/.52):0;
 out.arm=d;out.lift=b;out.charge=c;out.turn=turn;
 out.breath=Math.sin(time*Math.PI*2/3);
 out.yaw=out.guard*(.105+.014*out.breath)+d*(-.105+.81*turn)+.08*c+.137*out.step;
 out.dip=.12*c+out.drop+.095*d*Math.sin(swing*Math.PI);
 out.lean=.055*out.run+.12*c-.09*b+.14*d*swing;
 return out;
}

export function weaponPose(m,sword){
 if(!m.guard||!sword?.position||!sword?.rotation)return;
 const d=m.arm,b=m.lift,c=m.charge;
 const u=1-d-b-c;
 const yaw=u*(.96+.017*m.breath+.086*m.step)+d*1.32*m.turn-.8*c;
 const pitch=u*(-Math.PI*.75+.012*m.breath+.029*m.shift)+d*(-1.65+.42*m.turn)-Math.PI*b-2.48*c;
 const x=u*(-.055+m.sway+.024*m.step)+d*.50*Math.sin(m.turn*1.15)-.055*c;
 const y=u*(1.92+.017*m.breath-.63*m.drop)+d*(2.25-.25*m.turn)+3.035*b+1.99*c;
 const z=u*(.59+.018*m.shift)+d*(.64-.33*m.turn*m.turn)+.32*b+.74*c;
 const g=m.guard;
 sword.position.set(x*g,y*g+2.01*(1-g),z*g+.95*(1-g));
 sword.rotation.set(pitch*g,yaw*g,0,'YXZ');
}

export function gripTarget(out,sword,side,helper){
 if(!sword?.quaternion||!sword?.position||!out?.set)return false;
 if(helper?.position)out.copy(helper.position);else out.set(0,side<0?-.141:.129,0);
 out.applyQuaternion(sword.quaternion).add(sword.position);
 return true;
}
