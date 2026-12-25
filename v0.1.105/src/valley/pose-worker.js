import {bake} from './poses.js';
self.onmessage=({data})=>{
 const frames=bake(data);
 self.postMessage({key:data.key,frames},frames.flatMap(f=>[f.position.buffer,f.normal.buffer,f.color.buffer]));
};
