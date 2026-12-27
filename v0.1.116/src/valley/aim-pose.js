import * as T from 'three';
import {gripAt,handleRotation} from './grip.js';
const V=T.Vector3,Q=T.Quaternion;
const vectors=Array.from({length:17},()=>new V());
const rotations=Array.from({length:7},()=>new Q());
const inverse=new Q(),angles=new T.Euler();
const ramp=T.MathUtils.smoothstep;

export function drawPose(model,bow,shot,clock,pose){
 if(!bow?.userData.draw)return;
 const root=model.obj;
 const time=shot?(clock-shot.start)/Math.max(1,shot.release-shot.start):0;
 const after=shot?clock-shot.release:1000;
 const load=ramp(time,.26,.965)*(1-ramp(after,0,72));
 const raise=ramp(time,0,.44)*(1-ramp(after,60,280));
 const pulling=ramp(time,0,.29)*(1-ramp(after,-1,115));
 const aim=shot?T.MathUtils.clamp(-Math.atan2(shot.h-shot.fromH,Math.hypot(shot.x-shot.fromX,shot.y-shot.fromY)/20),-.87,.87):0;
 bow.userData.draw(load,!!shot&&time>=0&&after<0);
 const bone=k=>root.getObjectByName(k);
 const twist=raise*1.13;
 // The feet and pelvis stay aligned to travel. Only rotate the torso during a shot.
 if(raise>0){
  bone('Spine').rotation.y-=twist*.44;
  bone('Chest').rotation.y-=twist*.56;
  bone('Neck').rotation.y+=twist*.45;
  bone('Head').rotation.y+=twist*.55;
  bone('Neck').rotation.x+=aim*raise*.5;
  bone('Head').rotation.x+=aim*raise*.45;
 }
 const stride=pose.weight*Math.cos(pose.phase);
 const hip=bone('Hips').position.y-.92;
 const carry=rotations[0].setFromEuler(angles.set(.88+.09*stride,.08,-.105,'YXZ'));
 const tilt=rotations[1].setFromAxisAngle(vectors[0].set(1,0,0),aim);
 // Raise the bow close to the body, then extend as the string draws back.
 const extension=ramp(time,.26,.965)*(1-ramp(after,65,260));
 const target=vectors[1].set(-.096,.115,.531+.215*extension).applyQuaternion(tilt);
 target.y+=1.416+hip;
 const center=vectors[2].set(.38,.953+hip+.025*stride,.234-.147*stride);
 center.lerp(target,raise);
 const roll=rotations[2].setFromAxisAngle(vectors[3].set(0,1,0),-raise*(.95-.57*extension));
 bow.quaternion.copy(handleRotation).multiply(inverse.copy(roll).invert());
 gripAt(root,'L',center,carry.slerp(tilt,raise).multiply(roll),vectors[4].set(.15+.79*raise,-1,-.86+.63*raise));
 if(pulling>0){
  // Follow the actual string including the bow arm's reach limit.
  const nock=root.worldToLocal(bow.localToWorld(vectors[5].set(-.018,.045,-.156-.514*load)));
  const orientation=rotations[3].setFromEuler(angles.set(.13,.24,.04,'XYZ'));
  gripAt(root,'R',nock,orientation,vectors[6].set(-1,-.34,-.72),pulling);
 }
 model.locomotion?.hands?.R(.08+.85*pulling);
}

export function bladePose(root,attack,heavy){
 const k=ramp(attack,0,.29),s=ramp(attack,.29,.69),end=ramp(attack,.69,1);
 const point=vectors[7].set(-.327,1.093,.265).lerp(vectors[8].set(-.494,heavy?1.64:1.41,.274),k);
 point.lerp(vectors[9].set(.041,1.182,.434),s).lerp(vectors[10].set(-.327,1.093,.265),end);
 point.z+=.093*Math.sin(s*Math.PI);
 const sweep=.56-.39*k+.91*s-.52*end;
 gripAt(root,'R',point,rotations[4].setFromEuler(angles.set(sweep,-.28+.96*s-.68*end,.17,'YXZ')),vectors[11].set(-.95,-.7,-.24));
}

// Long tools share a single shaft. Let the rear hand follow its actual grip.
export function shaftPose(root,item,side,attack){
 const swing=Math.sin(Math.PI*attack),sign=side==='L'?1:-1;
 const rotation=rotations[5].setFromEuler(angles.set(.59+1.24*swing,sign*.3,-sign*.26,'YXZ'));
 const center=vectors[12].set(.046*sign,1.39-.192*swing,.375+.065*swing);
 gripAt(root,side,center,rotation,vectors[13].set(sign,-1,-.22));
 const rear=root.worldToLocal(item.localToWorld(vectors[14].set(0,-.206,0)));
 const supporting=inverse.copy(rotation).multiply(rotations[6].setFromAxisAngle(vectors[15].set(0,1,0),sign*.98));
 gripAt(root,side==='L'?'R':'L',rear,supporting,vectors[16].set(-sign,-1,-.32));
}
