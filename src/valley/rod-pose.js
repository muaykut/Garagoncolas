import * as T from 'three';
import {gripAt,palmWorld} from './grip.js';
const V=T.Vector3,Q=T.Quaternion;
const ease=T.MathUtils.smoothstep;
export function rodPose(q,hand,dir,f,back,elapsed){
 const load=ease(f,0,.29),snap=ease(f,.29,.61),settle=ease(f,.60,.99);
 const wind=load-snap,hook=ease(back,0,.43)-.26*ease(back,.43,1);
 const wait=settle*(1-ease(back,0,.24));
 const angle=.52+1.49*load-1.81*snap+.22*settle+.87*hook+wait*.024*Math.sin(elapsed*.003);
 const rot=new Q().setFromEuler(new T.Euler(Math.PI/2-angle,.17,-.16+.39*wind,'YXZ'));
 dir.set(0,1,0).applyQuaternion(rot);
 const local=new V(-.058-.034*wind,1.105+.196*wind+.17*hook+.011*wait*Math.sin(elapsed*.0026),.236+.073*wind+.013*(snap-settle)-.049*hook);
 const root=q.model?.obj;
 if(root){
  const chest=root.getObjectByName('Chest');
  chest.rotation.x+=-.13*wind+.092*(snap-settle)-.09*hook;
  chest.rotation.y+=.32*wind-.1*(snap-settle);
  const twist=angle=>rot.clone().multiply(new Q().setFromAxisAngle(new V(0,1,0),angle));
  gripAt(root,'R',local,twist(.84),new V(-.77,-1,-.34));
  hand.copy(palmWorld(root,'R'));
  const forward=root.worldToLocal(hand.clone()).addScaledVector(dir,.205);
  gripAt(root,'L',forward,twist(-1.04),new V(.92,-.76,-.42));
  dir.applyQuaternion(root.getWorldQuaternion(new Q()));
 }else{
  const yaw=new Q().setFromAxisAngle(new V(0,1,0),q.angle);
  hand.copy(local).applyQuaternion(yaw).add(new V(q.a,q.h,q.b));dir.applyQuaternion(yaw);
 }
}
