import {locomotion} from './tarcit-gait.js';
// The blade points down local -Y. The right hand sits next to the guard,
// the left just below the pommel. Both targets share one rigid transform.
const ease=t=>{const u=Math.max(0,Math.min(1,t));return u*u*(3-2*u)};
// Signed time from contact. The broad arc carries the weight past the fast cut.
const sweep=x=>.32*ease(.5+x)+.68*ease(.5+1.85*x);
const guard=new Set(['Idle_Guard','Walking_With_Sword','ready','idle','walk','strafe','chase','windup','slash','returnCut','recover',
 'chargePrep','chargeRun','chargeRecover','cleavePrep','cleaveSwing','bladePrep','bladeDrop']);
export function attackPose(phase,t,out,time=0){
 const rush=phase==='chargeRun';
 const c=rush?1:phase==='chargePrep'?ease(t):phase==='chargeRecover'?1-ease(t):0;
 const b=phase==='bladePrep'?ease(t):phase==='bladeDrop'?1-ease(t/.7):0;
 const reverse=phase==='returnCut',prep=phase==='cleavePrep',recover=phase==='recover';
 const d=reverse?1-ease((t-.71)/.29):recover?1-ease((t-.1)/.9):
  phase==='windup'||prep?ease(t/.72):phase==='slash'||phase==='cleaveSwing'?1:0;
 // Cleave launches at the prep/cast boundary. Its cast clock spans .36 seconds.
 const x=prep?(t-1)/.36:phase==='cleaveSwing'?t*(1-.5*t):reverse?(t-.5)*1.78:
  phase==='slash'?t-.5:recover?.5:-.5;
 const swing=reverse?1-sweep(x):sweep(x);
 const turn=2*swing-1;
 const lead=(reverse?-1:1)*ease((x+.5)/.36)*(1-ease((x+.14)/.48));
 const trail=ease((x+.24)/.42)*(1-ease((x-.18)/.32));
 locomotion(out,phase,t,time);
 out.guard=guard.has(phase)?1:phase==='impact'?ease((t-.48)/.52):0;
 out.arm=d;out.lift=b;out.charge=c;out.turn=turn;
 out.breath=Math.sin(time*Math.PI*2/3);
 out.yaw=out.guard*(.105+.014*out.breath)+d*(-.105+.81*turn+.16*lead)+.08*c+.137*out.step;
 out.pelvis+=.095*d*lead;
 out.cloak+=.22*d*trail;
 out.dip=.12*c+out.drop+d*(.04+.08*Math.sin(swing*Math.PI));
 out.lean=.055*out.run+.12*c-.09*b+d*(.14*swing+.052*trail);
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
