import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {trees} from './life-config.js';
import {terrainHeight} from './world-geometry.js';

// Each birch shares one crown/trunk mesh and a separate permanent stump.
function geometry(stump){
 const parts=[];
 function part(raw,tint,x,y,z,lean=0){
  const g=raw.index?raw.toNonIndexed():raw;
  g.rotateZ(lean);g.translate(x,y,z);
  const rgb=new T.Color(tint),n=g.attributes.position.count,a=new Float32Array(n*3);
  for(let i=0;i<n;i++)rgb.toArray(a,i*3);
  g.setAttribute('color',new T.BufferAttribute(a,3));parts.push(g);
 }
 if(stump){
  part(new T.CylinderGeometry(.207,.32,.64,10),0x95806a,0,.035,0);
  part(new T.CylinderGeometry(.18,.18,.017,10),0xe7ba77,0,.358,0);
 }else{
  part(new T.CylinderGeometry(.064,.21,4.18,10),0xe2dec9,0,2.43,0);
  for(let i=0;i<21;i++){
   const y=.47+i*.165,r=.21-(y-.36)*.035,a=i*2.4;
   part(new T.CylinderGeometry(r+.005,r+.005,.035+(i%3)*.012,10,1,true,a,1.8),0x484039,0,y,0);
  }
  for(const y of [.93,1.2])part(new T.CylinderGeometry(.202,.206,.044,12),0xffcf67,0,y,0);
  part(new T.CylinderGeometry(.198,.204,.24,12),0x04c9bd,0,1.065,0);
  for(let i=0;i<9;i++){
   const y=2.1+i*.26,a=i*2.4,s=.9-i*.046;
   const branch=new T.CylinderGeometry(.032,.085,1.38,7).rotateZ(-.9).rotateY(a);
   part(branch,0xbbb4a1,.53*Math.cos(a),y+.42,-.53*Math.sin(a));
   for(let j=0;j<5;j++){
    const u=a+j*1.26,r=s*(j===0?0:.57);
    const leaf=new T.IcosahedronGeometry(.65,1).scale(s,1.04,s);
    part(leaf,[0x759b3b,0x94b84c,0x4e813c,0xb3bf53,0x638f34][(i+j)%5],
     s*Math.cos(a)+r*Math.cos(u),y+1.05+.28*Math.cos(u*3),-s*Math.sin(a)+r*Math.sin(u));
   }
  }
  part(new T.IcosahedronGeometry(.84,1).scale(.82,1.4,.82),0x99b652,0,5.4,0);
 }
 return mergeGeometries(parts);
}
export function grove(scene){
 const trunk=geometry(false),base=geometry(true),mat=new T.MeshStandardMaterial({vertexColors:true,flatShading:true});
 const instances=trees.map((t,i)=>{
  const x=t.x/20-30,z=t.y/20-18,root=new T.Mesh(base,mat),top=new T.Mesh(trunk,mat);
  root.position.set(x,terrainHeight(x,z),z);root.rotation.y=i*2.4;
  root.add(top);scene.add(root);root.receiveShadow=top.receiveShadow=top.castShadow=true;
  return {t,root,top};
 });
 return {
  update(p,clock){
   const life=p.life;
   for(const {t,root,top} of instances){
    root.visible=Math.hypot(t.x-p.x,t.y-p.y)<920;
    if(!root.visible)continue;
    top.visible=!life?.cut?.includes(t.id);
    top.rotation.z=life?.tree===t.id&&life.job?.chopping ? .022*Math.sin(clock*.008):0;
   }
  },
  dispose(){for(const o of instances)scene.remove(o.root);trunk.dispose();base.dispose();mat.dispose()}
 };
}
export function axe(hand){
 if(!hand)return;
 const group=new T.Group();hand.add(group);group.position.set(-.042,-.055,.012);
 group.rotation.x=1.23;
 function add(g,c,y,z=0){
  const m=new T.Mesh(g,new T.MeshStandardMaterial({color:c,roughness:.51}));
  m.position.set(0,y,z);m.castShadow=true;group.add(m);
 }
 add(new T.CylinderGeometry(.028,.034,.84,8),0x975427,.25);
 add(new T.CylinderGeometry(.035,.036,.24,8),0x4c3020,.03);
 add(new T.BoxGeometry(.095,.15,.23),0x637180,.57,.06);
 add(new T.BoxGeometry(.057,.225,.088),0xc8d6da,.57,.196);
 return group;
}
