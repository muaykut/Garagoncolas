import {surface} from './surface-paint.js';
self.onmessage=({data:size})=>{
 for(const bark of [true,false]){
  const maps=surface(bark,bark?1024:size);
  self.postMessage({maps,bark},Object.values(maps).map(m=>m.data.buffer));
 }
};