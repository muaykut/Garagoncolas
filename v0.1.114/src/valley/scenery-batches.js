import {graniteGeometry,graniteMaterial} from './granite.js';
import * as T from 'three';
import {Mesh,terrain} from './world-geometry.js';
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
function prototype(mesh){
 const g=new T.BufferGeometry();
 for(const [key,values] of Object.entries(meshArrays(mesh,true)))g.setAttribute(key,new T.BufferAttribute(values,3));
 return g;
}
const transform=new T.Matrix4();
const shades=[0x787e4a,0x56613b].map(hex=>new T.Color().setRGB(
 ((hex>>16)/255)**2.2,((hex>>8&255)/255)**2.2,((hex&255)/255)**2.2));
export function groundCover(scene,env,capacity,pool){
 const card=new Mesh();
 card.quad([-1,0,0],[1,0,0],[1,1,0],[-1,1,0],'#ffffff');
 const grass=prototype(card);
 grass.setAttribute('surfaceUV',new T.Float32BufferAttribute([0,0,12,1,0,12,1,1,12,0,0,12,1,1,12,0,1,12],3));
 const stones=new T.InstancedMesh(graniteGeometry(),graniteMaterial(pool),capacity);
 stones.castShadow=stones.receiveShadow=true;stones.count=0;stones.visible=false;scene.add(stones);
 return {
  grass,
  plant(data){
   if(!data.length)return null;
   const batch=new T.InstancedMesh(grass,env.terrain,data.length/3);
   let k=0;
   for(let i=0;i<data.length;i+=6){
    const x=data[i],y=data[i+1],z=data[i+2],size=data[i+3];
    for(let j=0;j<2;j++){
     const angle=x+z+1.57*j,s=Math.sin(angle),c=Math.cos(angle),r=.64*size;
     transform.set(r*c,.09*size,-s,x,0,size+.055,0,y-.055,r*s,0,c,z,0,0,0,1);
     batch.setMatrixAt(k,transform);batch.setColorAt(k++,shades[data[i+4+j]]);
    }
   }
   batch.receiveShadow=true;batch.castShadow=false;batch.computeBoundingSphere();
   batch.boundingSphere.radius+=.17;
   return batch;
  },
  refresh(chunks){
   stones.count=0;
   for(const {obj,rocks} of chunks.values())if(obj.visible){
    for(let i=0;i<rocks.length;i+=4){
     const s=rocks[i+3];
     const angle=rocks[i]*3.73+rocks[i+2]*1.88;
     transform.makeRotationY(angle).multiplyScalar(s);
     transform.elements[15]=1;
     transform.setPosition(rocks[i],rocks[i+1],rocks[i+2]);
     stones.setMatrixAt(stones.count++,transform);
    }
   }
   stones.visible=stones.count>0;stones.instanceMatrix.needsUpdate=true;stones.computeBoundingSphere();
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
      previous.planes.every((plane,i)=>plane.equals(frustum.planes[i])))return;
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
   dirty=false;near.count=far.count=0;
   for(let i=0;i<this.entries.length;i++)if(visible[i]){
    const batch=visible[i]===1?near:far;
    batch.setMatrixAt(batch.count++,this.entries[i].m);
   }
   near.visible=near.count>0;far.visible=far.count>0;
   near.instanceMatrix.needsUpdate=far.instanceMatrix.needsUpdate=true;
   near.computeBoundingSphere();far.computeBoundingSphere();
  }
 };
}