import {defaultGamePort,gameProxy} from './server/game-proxy.mjs';
import {defineConfig} from 'vite';
import {cpSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {deflateSync} from 'node:zlib';

const gamePort=Number(process.env.PORT||defaultGamePort);
// Load the texture array once as part of the game, without a browser file download.
export default defineConfig({
 // Keep the original GLB available for local verification, outside the release.
 build:{copyPublicDir:false},
 plugins:[{
  name:'runtime-assets',
  apply:'build',
  writeBundle({dir}){
   if(!dir)return;
   const sources=new Set(['wolfmark.glb','wolfmark.meshopt.glb'].map(name=>resolve('public/assets/models',name)));
   cpSync(resolve('public'),dir,{recursive:true,filter:path=>!sources.has(path)});
  }
 },{
  name:'terrain-atlas',
  resolveId(id){if(id==='virtual:atlas')return '\0terrain-atlas.js'},
  load(id){
   if(id!=='\0terrain-atlas.js')return;
   const pixels=readFileSync('src/valley/surfaces.bin');
   if(pixels.length!==256*256*15*4)throw Error('Eksik yüzey verisi');
   return 'export default '+JSON.stringify(deflateSync(pixels).toString('base64'));
  }
 }],
 server:{
  host:'127.0.0.1',
  port:gamePort-1,
  strictPort:true,
  proxy:{
   ...gameProxy('http://127.0.0.1:'+gamePort),
   '/api':'http://127.0.0.1:'+gamePort
  }
 }
});
