import {Mesh,hero,lamb,creature} from './world-geometry.js';
import {meshArrays} from '../realm/mesh-arrays.js';

// One batch per appearance and motion. Only adjacent frames are blended on the GPU.
export function bake({type,color,local,level,state}){
 const count=state==='walk'||type==='lamb'&&state!=='Dead'?8:state==='hit'?7:state==='react'?5:1;
 const frames=[],origin={x:600,y:360,level};
 for(let i=0;i<count;i++){
  const pose={state,phase:i*Math.PI/4,walk:state==='walk',attack:state==='hit'?i/6:0,
   react:state==='react'?Math.sin(Math.PI*i/4):0,work:state==='work'};
  const mesh=new Mesh();
  if(type==='lamb')lamb(mesh,pose,false);
  else if(type==='mob')creature(mesh,origin,false,pose);
  else hero(mesh,origin,color,pose,local);
  frames.push(meshArrays(mesh));
 }
 return frames;
}
