import {defineConfig} from 'vite';
import {readFileSync} from 'node:fs';
import {deflateSync} from 'node:zlib';

// Load the texture array once as part of the game, without a browser file download.
export default defineConfig({
 plugins:[{
  name:'terrain-atlas',
  resolveId(id){if(id==='virtual:atlas')return '\0terrain-atlas.js'},
  load(id){
   if(id!=='\0terrain-atlas.js')return;
   const pixels=readFileSync('src/valley/surfaces.bin');
   if(pixels.length!==256*256*15*4)throw Error('Eksik yüzey verisi');
   return 'export default '+JSON.stringify(deflateSync(pixels).toString('base64'));
  }
 }],
 server:{host:'127.0.0.1',port:43227,strictPort:true,proxy:{'/socket.io':{target:'http://127.0.0.1:43228',ws:true}}}
});
