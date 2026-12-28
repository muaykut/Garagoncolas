import {lanInterface,relayGuest} from '../server/lan.mjs';
import {randomBytes} from 'node:crypto';
import {hamachiAddress,serveGuests} from '../server/hamachi.mjs';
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
 for(const name of ['server','shared','src/valley/world-geometry.js','src/valley/life-config.js','src/valley/ballistics.js']){
  cpSync(join(root,name),join(tmp,name),{recursive:true});
 }
 mkdirSync(join(tmp,'dist'));
 writeFileSync(join(tmp,'dist/index.html'),'game');
 assert.throws(()=>hamachiAddress({WiFi:[]}),/Hamachi/);
 assert.equal(hamachiAddress({Hamachi:[{family:'IPv4',address:'25.1.2.3'}]}),'25.1.2.3');
 const proc=spawn(process.execPath,['server/server.mjs'],{cwd:tmp,env:{...process.env,HOST:'127.0.0.1',MONGODB_URI:'',PORT:'0',GUEST_HOST:'127.0.0.1',GUEST_PORT:'0',GUEST_INVITE:'test'},windowsHide:true});
 proc.stderr.pipe(process.stderr);
 let bridge;
 const clients=[];
 function connect(url,invite){
  const socket=io(url,{auth:{invite},forceNew:true,reconnection:false});
  clients.push(socket);
  return socket;
 }
 try{
  let log='';
  const signal=AbortSignal.timeout(10000);
  while(!log.includes('Game server'))log+=(await once(proc.stdout,'data',{signal}))[0];
  const [guest,local]=log.match(/http:\/\/127\.0\.0\.1:\d+/g);
  assert.equal(await (await fetch(guest)).text(),'game');
  for(const file of ['/data/world-save.json','/server/server.mjs','/api/world'])
   assert.equal((await fetch(guest+file)).status,404);
  const [error]=await once(connect(guest,'wrong'),'connect_error',{signal});
  assert.match(error.message,/Davet/);
  const host=connect(local),friend=connect(guest,'test');
  for(const [socket,name] of [[host,'Host'],[friend,'Friend']]){
   const result=await socket.timeout(4000).emitWithAck('select_class',{characterId:'same',name,classId:'ranger',password:'test123'});
   assert.ok(!result.error);
  }
  for(const [socket,name] of [[host,'Friend'],[friend,'Host']]){
   const [snapshot]=await once(socket,'state_snapshot',{signal});
   assert.ok(snapshot.players.some(p=>p.name===name));
  }
  const wifi={address:'192.168.8.10',cidr:'192.168.8.10/24'};
  const lan=lanInterface(null,{Hamachi:[wifi],WiFi:[wifi]});
  assert.ok(lan.subnet.check('192.168.8.56'));
  assert.ok(!lan.subnet.check('192.168.9.56'));
  assert.throws(()=>lanInterface(null,{Hamachi:[wifi]}));
  assert.throws(()=>lanInterface(null,{WiFi:[wifi],Ethernet:[wifi]}));
  const ip=process.argv.includes('--lan')?lanInterface().address:'127.0.0.1';
  const invite=randomBytes(20).toString('hex');
  bridge=await serveGuests(tmp,ip,0,invite,socket=>relayGuest(socket,local),ip==='127.0.0.1'?'':'lan');
  const url='http://'+ip+':'+bridge.httpServer.address().port;
  assert.equal(await (await fetch(url)).text(),'game');
  const third=connect(url,invite);
  const joined=await third.timeout(4000).emitWithAck('select_class',{mode:'create',name:'Lan',classId:'ranger',password:'test123'});
  assert.ok(!joined.error);
  for(const client of [host,friend,third]){
   let snapshot;
   do{[snapshot]=await once(client,'state_snapshot',{signal})}while(snapshot.players.length<2);
   assert.deepEqual([snapshot.me.name,...snapshot.players.map(p=>p.name)].sort(),['Friend','Host','Lan']);
  }
  third.emit('valley_action',{type:'sortBag',sortBy:'power',sortDirection:'desc'});
  let view;
  do{[view]=await once(third,'state_snapshot',{signal})}while(!view.me.bagSort);
  assert.deepEqual(view.me.bagSort,{by:'power',dir:'desc'});
  const [hostView]=await once(host,'state_snapshot',{signal});
  assert.equal(hostView.me.bagSort,undefined);
  console.log('OK LAN shared with host and Hamachi');
  console.log('OK Hamachi guest isolation, invite and shared world');
 }finally{
  for(const socket of clients)socket.disconnect();
  if(bridge)await bridge.close();
  if(proc.exitCode===null){const closed=once(proc,'close');proc.kill();await closed}
 }
}finally{
 if(dirname(tmp)===tests)rmSync(tmp,{recursive:true,force:true});
}
