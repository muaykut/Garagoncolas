import * as T from 'three';

const V=T.Vector3,Q=T.Quaternion;
const smooth=T.MathUtils.smoothstep;
const axes=new V(1,0,0);
export const handleRotation=new Q().setFromAxisAngle(axes,Math.PI/2);
export function palm(side){
 return new V(side==='L'?-.021:.021,-.098,.031);
}
export function mount(grip,side){
 grip.position.copy(palm(side));
 grip.quaternion.copy(handleRotation);
}

// Wolfmark has one joint per hand. Partition the original hand vertices into
// finger rays and opposing thumbs without replacing the model or its textures.
export function articulate(root){
 const mesh=root.getObjectByName('Wolfmark');
 if(!mesh?.isSkinnedMesh)return;
 const bodies=[mesh,root.getObjectByName('Wolfmark_LOD1'),root.getObjectByName('Wolfmark_LOD2')].filter(Boolean);
 const joints=mesh.skeleton.bones.slice();
 const controls={};
 for(const side of ['L','R']){
  const hand=root.getObjectByName(side+'_Hand'),s=side==='L'?1:-1;
  const wrist=joints.indexOf(hand);
  const fingers=[];
  const add=(name,x,y,z)=>{
   const b=new T.Bone();b.name=side+'_'+name;
   b.position.set(s*(x-.381),y-.935,z-.049);hand.add(b);
   fingers.push(b);return joints.push(b)-1;
  };
  const thumb=add('Thumb',.344,.883,.106);
  const tips=['Pinky','Ring','Middle','Index'].map((name,i)=>add(name,.401,.845,.042+.026*i));
  for(const body of bodies){
   const {position,skinWeight,skinIndex}=body.geometry.attributes;
   for(let i=0;i<position.count;i++){
    if(skinIndex.getX(i)!==wrist)continue;
    const x=s*position.getX(i),y=position.getY(i),z=position.getZ(i);
    if(y>.893||x<.30)continue;
    const opposable=x<.357&&z>.091&&y>.803;
    const amount=opposable?1-smooth(y,.838,.89):1-smooth(y,.789,.851);
    if(amount<=0)continue;
    const index=opposable?thumb:tips[T.MathUtils.clamp(Math.round((z-.042)/.026),0,3)];
    skinIndex.setXYZW(i,wrist,index,0,0);
    skinWeight.setXYZW(i,1-amount,amount,0,0);
   }
  }
  controls[side]=(strength)=>{
   fingers[0].rotation.z=s*.44*strength;
   fingers[0].rotation.x=-.32*strength;
   for(let i=1;i<5;i++)fingers[i].rotation.z=-s*strength*(1.03-.046*i);
  };
 }
 root.updateMatrixWorld(true);
 const skin=new T.Skeleton(joints);
 for(const old of new Set(bodies.map(body=>body.skeleton)))old.dispose();
 for(const body of bodies)body.bind(skin);
 return controls;
}

// Orient a three-joint chain from its measured rest vectors and an elbow/knee pole.
// IK solves run synchronously; none of these temporaries escape the call.
const startPoint=new V(),reach=new V(),bendDirection=new V(),unit=new V(),wristPoint=new V(),palmOffset=new V();
const inverseParent=new Q(),aimQ=new Q(),relativeQ=new Q(),twistQ=new Q();
const rootQ=new Q(),gripQ=new Q(),inverseGrip=handleRotation.clone().invert();
function aimJoint(bone,rest,dir,weight){
 const local=dir.normalize().applyQuaternion(bone.parent.getWorldQuaternion(inverseParent).invert());
 bone.quaternion.slerp(aimQ.setFromUnitVectors(unit.copy(rest).normalize(),local),weight);
 bone.updateWorldMatrix(true,false);
}
export function solveChain(upper,lower,end,goal,pole,orientation,weight=1){
 const start=upper.getWorldPosition(startPoint);
 const v=reach.copy(goal).sub(start),a=lower.position.length(),b=end.position.length();
 const d=T.MathUtils.clamp(v.length(),Math.abs(a-b)+.0001,a+b-.0001);
 v.normalize();
 const along=(a*a-b*b+d*d)/(2*d);
 const bend=pole.addScaledVector(v,-pole.dot(v)).normalize();
 const elbow=bend.multiplyScalar(Math.sqrt(Math.max(0,a*a-along*along))).addScaledVector(v,along);
 aimJoint(upper,lower.position,bendDirection.copy(elbow),weight);
 aimJoint(lower,end.position,v.multiplyScalar(d).sub(elbow),weight);
 const relative=lower.getWorldQuaternion(relativeQ).invert().multiply(orientation);
 if(end.name.endsWith('_Hand')){
  // Distribute pronation over the forearm instead of twisting only the wrist.
  const axis=unit.copy(end.position).normalize();
  const dot=relative.x*axis.x+relative.y*axis.y+relative.z*axis.z;
  const twist=twistQ.setFromAxisAngle(axis,weight*T.MathUtils.clamp(2*Math.atan2(dot*Math.sign(relative.w),Math.abs(relative.w)),-1.4,1.4));
  lower.quaternion.multiply(twist);
  relative.premultiply(twist.invert());
 }
 end.quaternion.slerp(relative,weight);
 end.updateWorldMatrix(true,false);
}

export function gripAt(root,side,point,rotation,pole,weight=1){
 const hand=root.getObjectByName(side+'_Hand'),fore=hand.parent,upper=fore.parent;
 const base=root.getWorldQuaternion(rootQ);
 const handQ=gripQ.copy(rotation).multiply(inverseGrip);
 const wrist=wristPoint.copy(point).sub(palmOffset.set(side==='L'?-.021:.021,-.098,.031).applyQuaternion(handQ));
 solveChain(upper,fore,hand,root.localToWorld(wrist),pole.applyQuaternion(base),base.multiply(handQ),weight);
}
export function palmWorld(root,side){
 return root.getObjectByName(side+'_Hand').localToWorld(palm(side));
}
