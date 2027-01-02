import {scryptSync} from 'node:crypto';
import {createLoot} from '../server/modules/loot.mjs';
import {createCharacter} from '../server/modules/equipment.mjs';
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
 const json=n=>JSON.parse(readFileSync(join(root,'shared',n+'.json'),'utf8'));
 const trader=createCharacter({id:'sale',name:'Deniz',classId:'ranger'},json('classes'),json('equipment').items);
 trader.gold=40;trader.inventory.clam=12;
 trader.valley={x:490,y:385,zone:'findikli',up:0,talents:0,pointsSpent:0,gear:[
  {id:'old',slot:'helmet',name:'Kadim Kask',up:0,power:3,vitality:15},
  {id:'keep',slot:'boots',name:'Nadir Ayakkabı',up:0,power:1,vitality:5}
 ],equipment:{},storage:{gear:[],bag:{}}};
 const world={};
 world.accounts={tester:{username:'tester',characterIds:['sale'],passwordHash:'fixture:'+scryptSync('test123','fixture',64).toString('hex')}};
 createLoot(world).spawn({x:490,y:385,z:'findikli',name:'Parpali'},trader,[{itemId:'new',gear:{id:'new',name:'Nadir Kolye',slot:'necklace',power:2,vitality:5,up:0},quantity:1}],16,Date.now());
 writeFileSync(path,JSON.stringify({...world,characters:{seller,sale:trader},orders:[
  {seller:'seller',item:'iron_ore',qty:3},
  {seller:'seller',gear:{id:'helm',slot:'helmet'},qty:1}
 ]}));
 const proc=spawn(process.execPath,['server/server.mjs'],{cwd:tmp,env:{...process.env,MONGODB_URI:'',HOST:'127.0.0.1',PORT:'0'},windowsHide:true});
 let client;
 try{
  const [line]=await once(proc.stdout,'data',{signal:AbortSignal.timeout(10000)});
  const url=String(line).match(/http:\/\/127\.0\.0\.1:\d+/)[0];
  client=io(url,{reconnection:false});
  const password='test123',username='tester';
  const created=await fetch(url+'/api/auth/characters/create',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,password,name:'Test'})});
  assert.equal((await created.json()).createdId,'char-test');
  const result=await client.timeout(5000).emitWithAck('select_class',{username,password,characterId:'char-test'});
  assert.ok(!result.error);
  client.emit('valley_action',{type:'sortBag',sortBy:'price',sortDirection:'desc',bag:{rawhide:500},gear:[]});
  client.emit('valley_action',{type:'sortBag',sortBy:'invalid',sortDirection:'asc'});
  client.emit('valley_action',{type:'sortBag',sortBy:'power',sortDirection:'asc',filter:'gear'});
  client.emit('valley_action',{type:'sortBag',sortBy:'type',sortDirection:'invalid'});
  client.emit('valley_action',{type:'sortBag',sortBy:'price',sortDirection:'asc',filter:'wrong'});
  const deadline=Date.now()+5000;
  let character;
  do{
   await new Promise(resolve=>setTimeout(resolve,100));
   character=JSON.parse(readFileSync(path,'utf8')).characters['char-test'];
  }while(!character&&Date.now()<deadline);
  assert.deepEqual(character?.valley.bagSort,{by:"price",dir:"desc"});
  assert.equal(character.inventory.rawhide,undefined);
  assert.ok(character.valley.gear.length);
  assert.equal(character?.name,'Test');
  const saved=JSON.parse(readFileSync(path,'utf8'));
  assert.ok(!('orders' in saved));
  assert.equal(saved.characters.seller.inventory.iron_ore,5);
  assert.deepEqual(saved.characters.seller.valley.gear,[{id:'helm',slot:'helmet'}]);
  client.disconnect();
  const loginSale=async url=>{
   client=io(url,{reconnection:false});
   const state=once(client,'state_snapshot',{signal:AbortSignal.timeout(5000)});
   const login=await client.timeout(4000).emitWithAck('select_class',{username,password,characterId:'sale'});
   assert.ok(!login.error);
   return (await state)[0].me;
  };
  let sale=await loginSale(url);
  for(const [key,quantity,total] of [['g:old',1,208],['i:clam',5,258]]){
   const {slotIndex}=sale.inventoryLayout.find(e=>e.key===key);
   const request={type:'sellLife',slotIndex,quantity};
   const ack=once(client,'game:toast',{signal:AbortSignal.timeout(4000)});
   const error=once(client,'game:error',{signal:AbortSignal.timeout(4000)});
   client.emit('valley_action',request);
   client.emit('valley_action',request);
   await Promise.all([ack,error]);
   assert.equal(JSON.parse(readFileSync(path,'utf8')).characters.sale.gold,total);
   [ {me:sale} ]=await once(client,'state_snapshot',{signal:AbortSignal.timeout(4000)});
   assert.equal(sale.gold,total);
  }
  const {dropId}=world.groundLoot[0];
  const opened=once(client,'loot_opened',{signal:AbortSignal.timeout(4000)});
  client.emit('loot_open',{dropId});await opened;
  const taken=once(client,'game:toast',{signal:AbortSignal.timeout(4000)});
  client.emit('loot_take_all',{dropId});await taken;
  assert.deepEqual(JSON.parse(readFileSync(path,'utf8')).groundLoot,[]);
  client.disconnect();
  proc.kill();await once(proc,'close');
  const restart=spawn(process.execPath,['server/server.mjs'],{cwd:tmp,env:{...process.env,MONGODB_URI:'',HOST:'127.0.0.1',PORT:'0'},windowsHide:true});
  try{
   const [line]=await once(restart.stdout,'data',{signal:AbortSignal.timeout(10000)});
   client=io(String(line).match(/http:\/\/127\.0\.0\.1:\d+/)[0],{reconnection:false});
   const snapshot=once(client,'state_snapshot',{signal:AbortSignal.timeout(5000)});
   const login=await client.timeout(4000).emitWithAck('select_class',{username,password,characterId:'char-test'});
   assert.ok(!login.error);
   const [{me}]=await snapshot;
   assert.deepEqual(me.bagSort,{by:'price',dir:'desc'});
   assert.deepEqual(me.bagFilters,{gear:{by:'power',dir:'asc'}});
   assert.deepEqual(me.bag,character.inventory);
   assert.deepEqual(me.equipment,character.valley.equipment);
   client.disconnect();
   const reloaded=await loginSale(String(line).match(/http:\/\/127\.0\.0\.1:\d+/)[0]);
   assert.equal(reloaded.gold,274);
   assert.equal(reloaded.bag.clam,7);
   assert.equal(reloaded.gear.filter(g=>g.id==='new').length,1);
   assert.ok(!reloaded.gear.some(g=>g.id==='old'));
   assert.ok(reloaded.gear.some(g=>g.id==='keep'));
   assert.deepEqual(reloaded.equipment,sale.equipment);
  }finally{client.disconnect();restart.kill();await once(restart,'close')}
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
