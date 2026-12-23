import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const dir=fs.mkdtempSync(path.join(os.tmpdir(),'lamb-check-')),file=path.join(dir,'world.json');
let child,url,reader,token,buffer='';
async function start(){
 child=spawn(process.execPath,[fileURLToPath(new URL('server.js',import.meta.url))],{windowsHide:true,env:{...process.env,WORLD_FILE:file,PORT:42000+process.pid%9000}});
 child.stderr.pipe(process.stderr);
 const [line]=await once(child.stdout,'data');url=line.toString().trim().split(' ').at(-1);
}
async function stop(){
 await reader?.cancel();reader=null;buffer='';
 const exited=once(child,'exit');child.kill();await exited;child=null;
}
async function post(route,data){
 const r=await fetch(url+route,{method:'POST',body:JSON.stringify({...data,token})});
 const v=await r.json();assert(r.ok,v.error);return v;
}
async function connect(){
 const stream=await fetch(url+'/events?token='+token,{signal:AbortSignal.timeout(12000)});
 reader=stream.body.getReader();
}
async function next(predicate=()=>true){
 for(let i=0;i<80;){
  if(!buffer.includes('\n\n')){const {value,done}=await reader.read();assert(!done);buffer+=Buffer.from(value).toString();continue}
  const end=buffer.indexOf('\n\n'),event=buffer.slice(0,end);buffer=buffer.slice(end+2);
  if(!event.startsWith('data: '))continue;
  const msg=JSON.parse(event.slice(6));i++;if(predicate(msg.me))return msg;
 }
 throw Error('Durum beklenirken zaman aşımı');
}
try{
 await start();token=(await post('/join',{name:'Test',cls:'ranger'})).token;await stop();
 for(let i=0;i<2;i++){
  const world=JSON.parse(fs.readFileSync(file)),p=Object.values(world.players)[0];
  Object.assign(p,{x:1510,y:230,skillReady:0});
  if(i===0)for(const key of ['lifeTool','toolDurability','gatheringXP','gatheringLevel','gatheringRank','currentEnergy','butcheredCount'])delete p[key];
  fs.writeFileSync(file,JSON.stringify(world));
  await start();await connect();
  const msg=await next();assert.equal(msg.me.toolDurability,100-i);
  const target=msg.mobs.find(m=>m.id==='lamb4');assert.equal(target.hp,8);
  await post('/action',{type:'skill',target:target.id});
  const {me}=await next(p=>p.life.corpse);
  assert.equal(me.bag.lambMeat||0,p.bag.lambMeat||0);
  const job={type:'butcher',corpse:me.life.corpse};
  await post('/action',job);await next(p=>p.life.job);
  await post('/action',{type:'input',x:1,y:0});await post('/action',{type:'input',x:0,y:0});
  assert.equal((await next(p=>!p.life.job)).me.toolDurability,100-i);
  await Promise.all([post('/action',job),post('/action',job)]);
  const done=await next(p=>p.butcheredCount===i+1);
  assert.equal(done.me.toolDurability,99-i);assert(done.me.bag.lambMeat>=i+1);
  assert(done.me.currentEnergy<30);assert(!done.me.life.corpse);
  await stop();
 }
 await start();await connect();const {me}=await next();
 assert.equal(me.gatheringLevel,2);assert.equal(me.life.mastery,5);assert.equal(me.butcheredCount,2);
 assert.equal(me.toolDurability,98);assert(me.bag.lambMeat>=2);
 console.log('Kayıt yükseltme, saldırı, E işlemi, hareketle iptal, çift istek ve yeniden yükleme başarılı.');
}finally{
 if(child)await stop();
 if(fs.existsSync(file))fs.unlinkSync(file);
 fs.rmdirSync(dir);
}
