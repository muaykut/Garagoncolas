import {halysMaps} from './halys-texture.js';
self.onmessage=({data:elite})=>{
 const {map,normalMap,aoMap}=halysMaps(1,elite);
 const images=[map.image,normalMap.image,aoMap.image];
 self.postMessage(images,images.map(image=>image.data.buffer));
};