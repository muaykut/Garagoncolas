import {terrain} from './world-geometry.js';
import {meshArrays} from '../realm/mesh-arrays.js';
self.onmessage=({data:{ix,iz,detail,pines}})=>{
 try{
  let arrays=meshArrays(terrain(ix*480+20,iz*480+20,detail,null,pines),true);
  self.postMessage({ix,iz,detail,arrays,pines},Object.values(arrays).map(a=>a.buffer));
 }catch(error){self.postMessage({ix,iz,detail,error:String(error)})}
};
