import {randomBytes} from 'node:crypto';
import {io} from 'socket.io-client';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {cpSync,mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';

const tests=dirname(fileURLToPath(import.meta.url)),root=dirname(tests);
const tmp=mkdtempSync(join(tests,'save-test-'));
try{
 for(const name of ['server','shared','src/valley/world-geometry.js','src/valley/life-config.js','src/valley/ballistics.js']){
  cpSync(join(root,name),join(tmp,name),{recursive:true});
 }
 mkdirSync(join(tmp,'data'));
 const path=join(tmp,'data/world-save.json');
 for(const raw of ['{"characters":','{"characters":[]}', 'null']){
  writeFileSync(path,raw);
  const proc=spawn(process.execPath,['server/server.mjs'],{cwd:tmp,env:{...process.env,MONGODB_URI:'',HOST:'127.0.0.1',PORT:'0'},windowsHide:true});
  let log='';
  proc.stderr.on('data',chunk=>log+=chunk);
  proc.stdout.on('data',()=>proc.kill());
  const [code]=await once(proc,'close');
  assert.equal(code,1,'Corrupt save must stop startup');
  assert.match(log,/world-save\.json/);
  assert.equal(readFileSync(path,'utf8'),raw);
 }
 const seller={inventory:{iron_ore:2},valley:{gear:[]}};
 writeFileSync(path,JSON.stringify({characters:{seller},orders:[
  {seller:'seller',item:'iron_ore',qty:3},
  {seller:'seller',gear:{id:'helm',slot:'helmet'},qty:1}
 ]}));
 const proc=spawn(process.execPath,['server/server.mjs'],{cwd:tmp,env:{...process.env,MONGODB_URI:'',HOST:'127.0.0.1',PORT:'0'},windowsHide:true});
 let client;
 try{
  const [line]=await once(proc.stdout,'data',{signal:AbortSignal.timeout(10000)});
  const url=String(line).match(/http:\/\/127\.0\.0\.1:\d+/)[0];
  client=io(url,{reconnection:false});
  const result=await client.timeout(5000).emitWithAck('select_class',{mode:'create',password:randomBytes(16).toString('hex'),name:'Test',classId:'ranger'});
  assert.ok(!result.error);
  const deadline=Date.now()+5000;
  let character;
  do{
   await new Promise(resolve=>setTimeout(resolve,100));
   character=JSON.parse(readFileSync(path,'utf8')).characters['char-test'];
  }while(!character&&Date.now()<deadline);
  assert.equal(character?.name,'Test');
  const saved=JSON.parse(readFileSync(path,'utf8'));
  assert.ok(!('orders' in saved));
  assert.equal(saved.characters.seller.inventory.iron_ore,5);
  assert.deepEqual(saved.characters.seller.valley.gear,[{id:'helm',slot:'helmet'}]);
 }finally{
  client?.disconnect();
  if(proc.exitCode===null&&proc.signalCode===null){
   const closed=once(proc,'close');proc.kill();await closed;
  }
 }
 console.log('OK · invalid saves preserved, valid world persisted after socket login');
}finally{
 if(dirname(tmp)===tests)rmSync(tmp,{recursive:true,force:true});
}
