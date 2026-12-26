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

export {drawPose} from './aim-pose.js';
