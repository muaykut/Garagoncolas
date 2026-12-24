import {hamachiAddress} from '../server/hamachi.mjs';
import {io} from 'socket.io-client';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {cpSync,mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';

const tests=dirname(fileURLToPath(import.meta.url)),root=dirname(tests);
const tmp=mkdtempSync(join(tests,'hamachi-test-'));
try{
 for(const name of ['server','shared','src/valley/world-geometry.js','src/valley/life-config.js']){
  cpSync(join(root,name),join(tmp,name),{recursive:true});
 }
 mkdirSync(join(tmp,'dist'));
 writeFileSync(join(tmp,'dist/index.html'),'game');
 assert.throws(()=>hamachiAddress({WiFi:[]}),/Hamachi/);
 assert.equal(hamachiAddress({Hamachi:[{family:'IPv4',address:'25.1.2.3'}]}),'25.1.2.3');
 const proc=spawn(process.execPath,['server/server.mjs'],{cwd:tmp,env:{...process.env,PORT:'0',GUEST_HOST:'127.0.0.1',GUEST_PORT:'0',GUEST_INVITE:'test'},windowsHide:true});
 proc.stderr.pipe(process.stderr);
 const clients=[];
 function connect(url,invite){
  const socket=io(url,{auth:{invite},forceNew:true,reconnection:false});
  clients.push(socket);
  return socket;
 }
 try{
  let log='';
  const signal=AbortSignal.timeout(10000);
  while(!log.includes('Local game server'))log+=(await once(proc.stdout,'data',{signal}))[0];
  const [guest,local]=log.match(/http:\/\/127\.0\.0\.1:\d+/g);
  assert.equal(await (await fetch(guest)).text(),'game');
  for(const file of ['/data/world-save.json','/server/server.mjs','/api/world'])
   assert.equal((await fetch(guest+file)).status,404);
  const [error]=await once(connect(guest,'wrong'),'connect_error',{signal});
  assert.match(error.message,/Davet/);
  const host=connect(local),friend=connect(guest,'test');
  for(const [socket,name] of [[host,'Host'],[friend,'Friend']]){
   const result=await socket.timeout(4000).emitWithAck('select_class',{characterId:'same',name,classId:'occultist'});
   assert.ok(!result.error);
  }
  for(const [socket,name] of [[host,'Friend'],[friend,'Host']]){
   const [snapshot]=await once(socket,'state_snapshot',{signal});
   assert.ok(snapshot.players.some(p=>p.name===name));
  }
  console.log('OK Hamachi guest isolation, invite and shared world');
 }finally{
  for(const socket of clients)socket.disconnect();
  if(proc.exitCode===null){const closed=once(proc,'close');proc.kill();await closed}
 }
}finally{
 if(dirname(tmp)===tests)rmSync(tmp,{recursive:true,force:true});
}
