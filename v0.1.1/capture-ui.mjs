import {spawn,execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {once} from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.dirname(fileURLToPath(import.meta.url));
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'realm-ui-'));
const output=path.join(root,'previews');fs.mkdirSync(output,{recursive:true});
const port=32000+process.pid%15000;
const game=spawn(process.execPath,[path.join(root,'server.js')],{
 env:{...process.env,PORT:String(port),WORLD_FILE:path.join(tmp,'world.json')},windowsHide:true
});
try{
 let url=await Promise.race([
  new Promise((resolve,reject)=>{
   game.stdout.on('data',d=>{let m=String(d).match(/http:\/\/127\.0\.0\.1:(\d+)/);if(m)resolve(m[0])});
   game.once('exit',code=>reject(Error('Sunucu kapandı: '+code)));
  }),
  new Promise((_,reject)=>setTimeout(()=>reject(Error('Sunucu açılmadı')),10000).unref())
 ]);
 const edge=process.env.BROWSER_PATH||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
 for(let mode of (process.argv[2]?[process.argv[2]]:['hud','inventory'])){
  let file=path.join(output,mode+'.png');
  await promisify(execFile)(edge,['--headless','--disable-background-networking','--no-first-run',
   '--enable-unsafe-swiftshader','--force-device-scale-factor=1','--hide-scrollbars',
   '--window-size=1920,1080','--virtual-time-budget=12000',
   '--user-data-dir='+path.join(tmp,mode),'--screenshot='+file,url+'/?preview='+mode],
   {windowsHide:true,timeout:90000,maxBuffer:4e6});
  if(!fs.existsSync(file))throw Error('Ekran görüntüsü oluşmadı: '+mode);
  let png=fs.readFileSync(file);
  console.log(mode+': '+png.readUInt32BE(16)+' × '+png.readUInt32BE(20)+' · '+file);
 }
}finally{
 game.kill();await Promise.race([once(game,'exit').catch(()=>{}),new Promise(r=>setTimeout(r,2000))]);
 if(path.dirname(tmp)===os.tmpdir()&&path.basename(tmp).startsWith('realm-ui-'))
  fs.rmSync(tmp,{recursive:true,force:true,maxRetries:10,retryDelay:300});
}
