import {writeInstance,flushInstances} from './frame-budget.js';
import {grassPlacement} from './meadow.js';
import {graniteGeometry,graniteMaterial} from './granite.js';
import * as T from 'three';
import {terrain,terrainHeight} from './world-geometry.js';
import {meshArrays} from '../realm/mesh-arrays.js';

// Transfer one compact record per tuft or stone, not a full copy of every vertex.
export function scenery(ix,iz,detail,pines){
 const instances={grass:[],rocks:[]};
 const mesh=terrain(ix*480+20,iz*480+20,detail,null,pines,false,instances);
 const arrays=meshArrays(mesh,true);
 arrays.grass=new Float32Array(instances.grass);
 arrays.rocks=new Float32Array(instances.rocks);
 return arrays;
}
const transform=new T.Matrix4();
const shades=[new T.Color(.86,.94,.87),new T.Color(1.08,1.03,.94)];
export function groundCover(scene,env,capacity,pool){
 const grass=new T.PlaneGeometry(2,1,1,3).translate(0,.5,0);
 const stones=new T.InstancedMesh(graniteGeometry(),graniteMaterial(pool),capacity);
 stones.castShadow=stones.receiveShadow=true;stones.count=0;stones.visible=false;scene.add(stones);
 return {
  grass,
  plant(data,floor){
   if(!data.length)return null;
   const field=env.forest.field;
   const inPasture=field.centers.some(p=>Math.hypot(p.x-floor.geometry.attributes.position.getX(0)-12,p.y-floor.geometry.attributes.position.getZ(0)-12)<32);
   const batch=new T.InstancedMesh(grass,env.forest.blades,data.length/3+(inPasture?5600:0));
   const {position,color}=floor.geometry.attributes;
   const stride=65,step=24/64;
   const rootShade=new Float32Array(color.count);
   let k=0;
   function plantTuft(x,z,size,tint,other){
    const tuft=grassPlacement(env.forest.field,x,z,size);
    if(!tuft)return;
    const {height,lean,width,h:y}=tuft;
    const u=(x-position.getX(0))/step,v=(z-position.getZ(0))/step;
    for(let row=Math.floor(v);row<=Math.floor(v)+1;row++)for(let col=Math.floor(u);col<=Math.floor(u)+1;col++){
     if(row<=0||row>=64||col<=0||col>=64)continue;
     const n=row*stride+col;
     rootShade[n]=Math.max(rootShade[n],height*.46*(1-Math.abs(col-u))*(1-Math.abs(row-v)));
    }
    for(let j=0;j<2;j++){
     const angle=x*23.41+z*11.73+1.57*j,s=Math.sin(angle),c=Math.cos(angle),r=width;
     const slope=(terrainHeight(x+r*c,z+r*s)-terrainHeight(x-r*c,z-r*s))*.5;
     transform.set(r*c,lean*size*c,-s,x,slope,height+.059,0,y-.059,r*s,lean*size*s,c,z,0,0,0,1);
     batch.setMatrixAt(k,transform);batch.setColorAt(k++,shades[j?other:tint]);
    }
   }
   for(let i=0;i<data.length;i+=6)plantTuft(data[i],data[i+2],data[i+3],data[i+4],data[i+5]);
   if(inPasture){
    const x0=position.getX(0),z0=position.getZ(0);
    let seed=((x0+201)*9317+(z0+199)*5279)>>>0;
    const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
    for(let i=0;i<2800;i++){
     const x=x0+rand()*24,z=z0+rand()*24;
     if(!field.centers.some(p=>(p.x-x)**2+(p.y-z)**2<225))continue;
     plantTuft(x,z,.11+rand()*.24,0,1);
    }
   }
   for(let n=0;n<color.count;n++){
    const f=1-rootShade[n];
    color.setXYZ(n,color.getX(n)*f,color.getY(n)*f,color.getZ(n)*f);
   }
   batch.count=k;
   batch.receiveShadow=true;batch.castShadow=false;batch.computeBoundingSphere();
   batch.boundingSphere.radius+=.17;
   return batch;
  },
  refresh(chunks){
   const oldCount=stones.count;stones.count=0;
   for(const {obj,rocks} of chunks.values())if(obj.visible){
    for(let i=0;i<rocks.length;i+=4){
     const s=rocks[i+3];
     const angle=rocks[i]*3.73+rocks[i+2]*1.88;
     transform.makeRotationY(angle).multiplyScalar(s);
     transform.elements[15]=1;
     transform.setPosition(rocks[i],rocks[i+1],rocks[i+2]);
     writeInstance(stones,stones.count++,transform);
    }
   }
   if(stones.matrixDirty||oldCount!==stones.count)stones.computeBoundingSphere();
   flushInstances(stones);
  }
 };
}

// Per-tree bounds keep off-camera pines out of the GPU instance buffers.
// Near trees outside the view still contribute to the local shadow map.
export function pineVisibility(near,far){
 const bounds=new T.Sphere(),camera=new T.Vector3(),sun=new T.Vector3();
 const matrices=Array.from({length:near.instanceMatrix.count},()=>new T.Matrix4());
 const visible=new Int8Array(near.instanceMatrix.count);
 const previous=new T.Frustum();
 function unchanged(frustum){
  for(let i=0;i<6;i++)if(!previous.planes[i].equals(frustum.planes[i]))return false;
  return true;
 }
 let dirty=true;
 return {
  rebuild(chunks,height){
   const entries=[];
   for(const {obj,pines} of chunks.values())if(obj.visible&&pines){
    for(const p of pines){
     const m=matrices[entries.length].makeRotationY(p.yaw);
     m.scale(camera.setScalar(p.height/height)).setPosition(p.x,p.y,p.z);
     entries.push({p,m});
    }
   }
   this.entries=entries;visible.fill(0);dirty=true;
  },
  entries:[],
  update(view,frustum,target){
   if(!dirty&&camera.equals(view.position)&&sun.equals(target)&&
      unchanged(frustum))return;
   previous.copy(frustum);
   camera.copy(view.position);sun.copy(target);
   let changed=dirty;
   for(let i=0;i<this.entries.length;i++){
    const p=this.entries[i].p;
    bounds.center.set(p.x,p.y+.5*p.height,p.z);bounds.radius=p.height*.61;
    const distance=camera.distanceToSquared(bounds.center);
    const shadow=sun.distanceToSquared(bounds.center)<1024;
    const state=!shadow&&!frustum.intersectsSphere(bounds)?0:distance>(visible[i]===2?39:43)**2?2:1;
    if(state!==visible[i]){visible[i]=state;changed=true}
   }
   if(!changed)return;
   const oldNear=near.count,oldFar=far.count;
   dirty=false;near.count=far.count=0;
   for(let i=0;i<this.entries.length;i++)if(visible[i]){
    const batch=visible[i]===1?near:far;
    writeInstance(batch,batch.count++,this.entries[i].m);
   }
   if(near.matrixDirty||oldNear!==near.count)near.computeBoundingSphere();
   if(far.matrixDirty||oldFar!==far.count)far.computeBoundingSphere();
   flushInstances(near);flushInstances(far);
  }
 };
}