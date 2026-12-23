import net from 'node:net';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const blocker=net.createServer();
await new Promise(r=>blocker.listen(0,'0.0.0.0',r));
const occupied=blocker.address().port;
if(occupied>65525){blocker.close();throw Error('Test portu uygun değil')}
const child=spawn(process.execPath,[fileURLToPath(new URL('./launch-game.mjs',import.meta.url)),'--no-browser'],
 {env:{...process.env,PORT:String(occupied)}});
try{
 let output='';
 const url=await new Promise((resolve,reject)=>{
  let timer=setTimeout(()=>reject(Error('Başlatma zaman aşımı')),10000);
  child.stdout.on('data',d=>{output+=d;let m=output.match(/Oyunu ac: (http:\/\/[^ ]+)/);
   if(m){clearTimeout(timer);resolve(m[1])}});
  child.once('exit',code=>{clearTimeout(timer);reject(Error('Sunucu kapandı: '+code))});
 });
 assert.notEqual(Number(new URL(url).port),occupied);
 assert.equal((await fetch(url)).status,200);
 console.log('Dolu port testi başarılı.');
}finally{child.kill();blocker.close()}
