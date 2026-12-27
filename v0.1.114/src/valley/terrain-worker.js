import {ground} from './forest.js';
import {scenery} from './scenery-batches.js';
self.onmessage=({data:{ix,iz,detail,pines}})=>{
 try{
  let arrays=scenery(ix,iz,detail,pines);
  const mesh=ground(ix,iz,null),g=mesh.geometry;
  const floorData={index:g.index.array};
  for(const key of ['position','uv','normal','color'])floorData[key]=g.attributes[key].array;
  self.postMessage({ix,iz,detail,arrays,pines,floorData},[...Object.values(arrays),...Object.values(floorData)].map(a=>a.buffer));
 }catch(error){self.postMessage({ix,iz,detail,error:String(error)})}
};
