import * as T from 'three';

// Local +Z is the shooting axis. The nock is the origin of each arrow.
export function arrow(){
 const group=new T.Group();
 const add=(geo,color,z)=>{
  const m=new T.Mesh(geo,new T.MeshStandardMaterial({color,side:T.DoubleSide}));
  m.position.z=z;group.add(m);return m;
 };
 add(new T.CylinderGeometry(.012,.014,.79,8).rotateX(Math.PI/2),0xbc8943,.395);
 add(new T.ConeGeometry(.036,.13,4).rotateX(Math.PI/2),0xd2d8da,.849);
 for(let i=0;i<3;i++){
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute([0,0,0,0,.045,.025,0,.036,.115,0,0,.18],3));
  geo.setIndex([0,1,2,0,2,3]);geo.computeVertexNormals();
  add(geo,i?0xffe7ae:0xd34825,.025).rotation.z=i*Math.PI*2/3;
 }
 return group;
}
export function longbow(g){
 const part=(geo,color)=>{const m=new T.Mesh(geo,new T.MeshStandardMaterial({color,roughness:.62}));g.add(m);m.castShadow=true;return m};
 part(new T.CylinderGeometry(.027,.028,.23,10),0x402419);
 const strings=[],axis=new T.Vector3(0,1,0),delta=new T.Vector3();
 for(const side of [-1,1]){
  const points=[[.08,0],[.21,.032],[.43,-.002],[.64,-.153],[.735,-.156]].map(([y,z])=>new T.Vector3(0,y*side,z));
  const curve=new T.CatmullRomCurve3(points);
  part(new T.TubeGeometry(curve,20,.019,8,false),0x874824);
  for(const t of [0,.28,.94]){
   const band=part(new T.CylinderGeometry(.023,.023,.045,10),0xe0ad50);
   band.position.copy(curve.getPoint(t));band.quaternion.setFromUnitVectors(axis,curve.getTangent(t));
  }
  strings.push({tip:points.at(-1),mesh:part(new T.CylinderGeometry(.003,.003,1,5),0xf2dfad)});
 }
 const shaft=arrow();g.add(shaft);
 g.userData.draw=(amount,loaded)=>{
  shaft.visible=loaded;
  shaft.position.set(-.018,.045,-.156-.514*amount);
  for(const {tip,mesh} of strings){
   delta.subVectors(tip,shaft.position);mesh.position.copy(shaft.position).addScaledVector(delta,.5);
   mesh.scale.y=delta.length();mesh.quaternion.setFromUnitVectors(axis,delta.normalize());
  }
 };
 g.userData.draw(0,false);
}

const V=T.Vector3,Q=T.Quaternion,up=new V(0,1,0);
// Solve the shoulder and elbow in model space, preserving both bone lengths.
function arm(b,side,goal,pole,rotation,weight){
 const upper=b[side+'_UpperArm'],lower=b[side+'_Forearm'],hand=b[side+'_Hand'];
 const parent=upper.parent;
 parent.updateWorldMatrix(true,false);
 const start=upper.getWorldPosition(new V());
 const v=goal.sub(start),a=lower.position.length(),c=hand.position.length();
 const d=Math.max(.055,Math.min(a+c-.001,v.length()));v.normalize();
 const l=(a*a-c*c+d*d)/(2*d);
 const elbow=pole.addScaledVector(v,-pole.dot(v)).normalize().multiplyScalar(Math.sqrt(Math.max(0,a*a-l*l))).addScaledVector(v,l);
 const point=(joint,rest,dir)=>{
  const local=dir.normalize().applyQuaternion(joint.parent.getWorldQuaternion(new Q()).invert());
  joint.quaternion.slerp(new Q().setFromUnitVectors(rest.clone().normalize(),local),weight);
  joint.updateWorldMatrix(true,false);
 };
 point(upper,lower.position,elbow.clone());
 point(lower,hand.position,v.multiplyScalar(d).sub(elbow));
 hand.quaternion.slerp(lower.getWorldQuaternion(new Q()).invert().multiply(rotation),weight);
}
const rigs=new WeakMap();
export function drawPose(model,bow,shot,clock){
 if(!bow)return;
 const t=shot?(clock-shot.start)/(shot.release-shot.start):0;
 const after=shot?clock-shot.release:1000;
 const ease=x=>{x=Math.max(0,Math.min(x,1));return x*x*(3-2*x)};
 const amount=ease((t-.27)/.64)*(1-ease(after/65));
 const w=ease(t/.42)*(1-ease((after-56)/225));
 bow.userData.draw(amount,!!shot&&t>=0&&after<0);
 if(!w)return;
 if(!rigs.has(model))rigs.set(model,Object.fromEntries(model.bones.map(b=>[b.name,b])));
 const b=rigs.get(model),root=model.obj;
 b.Hips.rotation.y=-.42*w;b.Spine.rotation.y=-.34*w;b.Chest.rotation.y=-.64*w;
 b.Neck.rotation.y=.54*w;b.Head.rotation.y=.84*w;
 b.L_Thigh.rotation.z=.13*w;b.R_Thigh.rotation.z=-.13*w;
 b.R_Thigh.rotation.x+=.09*w;b.L_Thigh.rotation.x-=.09*w;
 const pitch=-Math.atan2(shot.h-shot.fromH,Math.hypot(shot.x-shot.fromX,shot.y-shot.fromY)/20);
 const tilt=new Q().setFromAxisAngle(new V(1,0,0),pitch);
 const orientation=root.getWorldQuaternion(new Q()).multiply(tilt);
 b.Neck.rotation.x+=pitch*w*.42;
 b.Head.rotation.x+=pitch*w*.34;
 const offset=1.545;
 for(const left of [true,false]){
  const side=left?'L':'R',grip=left?bow.position:new V(-.042,-.055,.012);
  const z=left?.704:.548-.514*ease((t-.27)/.64)-.04*ease(after/110);
  const target=new V(left?-.084:-.102,left?0:.045,z).sub(grip).applyQuaternion(tilt);
  target.y+=offset;
  arm(b,side,root.localToWorld(target),new V(left?.55:-.72,left?-.8:.18,left?0:-1).applyQuaternion(orientation),orientation,w);
 }
}

