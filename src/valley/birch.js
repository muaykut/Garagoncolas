import {treeGroups} from './forest.js';
import {prepareAxe} from './woodaxe.js';
export {axe} from './woodaxe.js';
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
  const uv=g.attributes.uv;
  const foliage=raw.type==='PlaneGeometry';
  if(!foliage&&raw.parameters.height>3){
   const p=g.attributes.position;
   for(let i=0;i<n;i++){
    const t=(p.getY(i)-.34)/4.18;
    p.setX(i,p.getX(i)+.072*Math.sin(5.8*t)*Math.sin(Math.PI*t));
    uv.setY(i,uv.getY(i)*3);
   }
  }
  const tile=[];
  for(let i=0;i<n;i++){
   tile.push(uv.getX(i),uv.getY(i),foliage?10:3);
  }
  g.setAttribute('surfaceUV',new T.Float32BufferAttribute(tile,3));
  g.setAttribute('color',new T.BufferAttribute(a,3));parts.push(g);
 }
 if(stump){
  part(new T.CylinderGeometry(.207,.32,.64,10),0xd0c2a0,0,.035,0);
  part(new T.CylinderGeometry(.18,.18,.017,10),0xe7ba77,0,.358,0);
 }else{
  part(new T.CylinderGeometry(.048,.21,4.18,14,12),0xe2dec9,0,2.43,0);
  for(let i=0;i<9;i++){
   const y=2.1+i*.26,a=i*2.4,s=.9-i*.046;
   const branch=new T.CylinderGeometry(.014,.068,1.38,7).rotateZ(-.9).rotateY(a);
   part(branch,0xbbb4a1,.53*Math.cos(a),y+.42,-.53*Math.sin(a));
   for(let j=0;j<5;j++){
    const u=a+j*1.26,r=s*(j===0?0:.57);
    const leaf=new T.PlaneGeometry(1.78*s,1.63).rotateX(.73*Math.cos(u+j)).rotateY(u+j*1.71);
    part(leaf,[0x677d40,0xac913f,0x426348,0xc6a248,0x879343][(i+j)%5],
     s*Math.cos(a)+r*Math.cos(u),y+1.05+.28*Math.cos(u*3),-s*Math.sin(a)+r*Math.sin(u));
   }
  }
  for(let a=0;a<3;a++)part(new T.PlaneGeometry(1.48,2.05).rotateY(a*1.047),0xb09945,0,5.4,0);
 }
 return mergeGeometries(parts);
}
// Two shared instance buffers replace a root and crown draw per visible birch.
function groveBatches(scene,base,trunk,materials){
 const roots=new T.InstancedMesh(base,materials,trees.length);
 const tops=new T.InstancedMesh(trunk,materials,trees.length);
 roots.receiveShadow=tops.receiveShadow=tops.castShadow=true;
 roots.count=tops.count=0;
 scene.add(roots,tops);
 const bend=new T.Matrix4(),matrix=new T.Matrix4();
 const records=trees.map((tree,i)=>{
  const x=tree.x/20-30,z=tree.y/20-18;
  return {tree,state:-1,world:new T.Matrix4().makeRotationY(i*2.4).setPosition(x,terrainHeight(x,z),z)};
 });
 return {
  update(p,clock){
   let dirty=false;
   for(let i=0;i<records.length;i++){
    const r=records[i],t=r.tree,dx=t.x-p.x,dz=t.y-p.y;
    const next=dx*dx+dz*dz>=920*920?0:p.life?.cut?.includes(t.id)?1:
     p.life?.tree===t.id&&p.life.job?.chopping?3:2;
    if(r.state!==next||next===3)dirty=true;
    r.state=next;
   }
   if(!dirty)return;
   roots.count=tops.count=0;
   for(let i=0;i<records.length;i++){
    const r=records[i];
    if(!r.state)continue;
    roots.setMatrixAt(roots.count++,r.world);
    if(r.state===1)continue;
    if(r.state===3){
     const since=(p.life.job.progress*(p.life.job.duration??3200)-525.2)/760;
     const t=since-Math.floor(since);
     const recoil=since<0?0:.024*Math.sin(t*22)*Math.exp(-t*9);
     matrix.multiplyMatrices(r.world,bend.makeRotationZ(recoil));
    }
    tops.setMatrixAt(tops.count++,r.state===3?matrix:r.world);
   }
   roots.visible=roots.count>0;tops.visible=tops.count>0;
   roots.instanceMatrix.needsUpdate=tops.instanceMatrix.needsUpdate=true;
   roots.computeBoundingSphere();tops.computeBoundingSphere();
  },
  dispose(){
   scene.remove(roots,tops);roots.dispose();tops.dispose();base.dispose();trunk.dispose();
  }
 };
}
export function grove(scene){
 prepareAxe();
 const trunk=geometry(false),base=geometry(true),landscape=scene.userData.landscape;
 const forest=landscape?.forest;
 if(forest){treeGroups(trunk,false);treeGroups(base,false)}
 const mat=forest?[forest.bark,forest.leaf]:landscape?.terrain??new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide});
 if(forest)return groveBatches(scene,base,trunk,mat);
 const instances=trees.map((t,i)=>{
  const x=t.x/20-30,z=t.y/20-18,root=new T.Mesh(base,mat),top=new T.Mesh(trunk,mat);
  root.position.set(x,terrainHeight(x,z),z);root.rotation.y=i*2.4;
  if(!forest)top.customDepthMaterial=landscape?.depth;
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
  dispose(){for(const o of instances)scene.remove(o.root);trunk.dispose();base.dispose();if(!landscape)mat.dispose()}
 };
}
