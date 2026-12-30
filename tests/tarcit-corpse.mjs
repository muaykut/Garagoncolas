import test from 'node:test';
import assert from 'node:assert/strict';
import {TarcitCorpseCollider} from '../src/boss/TarcitCorpseCollider.js';
import {createMovement} from '../src/valley/movement.js';
import {constrain} from '../src/valley/path.js';

const dead={isDead:true,death:{x:0,z:0,angle:0,at:1}};
test('Tarcit corpse blocks swept travel, slides and leaves the guardian clear',()=>{
 const c=new TarcitCorpseCollider();
 c.sync(dead);
 for(const travel of [85,120,500]){
  const p=c.resolve(600,310,600,310+travel);
  assert.ok(p.y<360&&!c.contains(p.x,p.y));
 }
 const q=c.resolve(588,326,610,358);
 assert.ok(q.x>605&&q.y<350&&!c.contains(q.x,q.y));
 assert.ok(c.contains(619.4,381));
 assert.ok(c.contains(574,360)&&c.contains(633,369));
 // Beyond the crown under the elevated muzzle, only the arena applies.
 assert.ok(Math.abs(c.resolve(556,310,556,400).y-400)<1e-7);
 c.sync(dead);assert.ok(c.active);
 c.sync({hp:1200});assert.ok(Math.abs(c.resolve(600,310,600,410).y-410)<1e-7);
});
test('Tarcit corpse follows yaw and expels overlaps, including near gallery walls',()=>{
 const c=new TarcitCorpseCollider();
 for(const x of [4,57.3])for(let i=0;i<24;i++){
  const angle=i*Math.PI/12;
  c.enableCorpseCollider({position:{x,z:0},rotation:{y:angle}});
  const p={x:600+20*x,y:360};
  assert.ok(c.contains(p.x,p.y));
  c.update(0,p);
  assert.ok(!c.contains(p.x,p.y));
  const valid=constrain(p.x,p.y,p.x,p.y);
  assert.ok(Math.hypot(p.x-valid.x,p.y-valid.y)<.001);
 }
 c.enableCorpseCollider(null,{x:3,z:2,angle:Math.PI/2});
 assert.ok(c.contains(660,370)&&!c.contains(630,400));
 const p={x:610,y:400,vx:150,vy:0};
 c.update(1,p);assert.ok(p.x<660);
 c.dispose();c.dispose();assert.ok(!c.active);
});
test('Tarcit corpse prediction holds at contact then releases on respawn',()=>{
 const predict=createMovement(),me={id:1,x:600,y:330},motion={x:0,y:1,since:0};
 let p;
 for(let i=0;i<30;i++){
  p=predict(me,motion,0,i*8,1/120,dead);
  assert.ok(p.y<350);
 }
 assert.ok(p.y>337);
 for(let i=30;i<65;i++)p=predict(me,motion,i*8,i*8,.016,null);
 assert.ok(p.y>345);
 predict.dispose();
});
import {createServer} from 'node:http';
import {once} from 'node:events';
import {io as connect} from 'socket.io-client';
import {attach} from '../server/demo.mjs';

test('Tarcit corpse: server movement, dodge and E use the same obstacle',async t=>{
 let tick,now=100000;
 const original=setInterval;
 const timer=t.mock.method(globalThis,'setInterval',(fn,ms,...args)=>{
  if(ms===50){tick=fn;return}
  return original(fn,ms,...args);
 });
 const http=createServer(),io=attach(http);
 timer.mock.restore();
 t.mock.method(Date,'now',()=>now);
 http.listen(0,'127.0.0.1');await once(http,'listening');
 const client=connect('http://127.0.0.1:'+http.address().port,{transports:['websocket'],forceNew:true});
 t.after(()=>{client.close();io.close()});
 await once(client,'connect');await client.emitWithAck('select_class','ranger');
 const peer=io.sockets.sockets.get(client.id);
 let frame;
 peer.onAnyOutgoing((name,d)=>{if(name==='state_snapshot')frame=d});
 const send=async(name,data)=>{const done=once(peer,name);client.emit(name,data);await done};
 const advance=n=>{for(let i=0;i<n;i++){now+=50;tick()}};
 advance(1);
 for(let i=0;i<32&&frame.tarcit.start==null;i++){
  await send('move',{x:0,y:-1});advance(20);
 }
 assert.ok(frame.tarcit.start);
 await send('move',{x:0,y:0});
 // Supply a server-side death fixture two metres ahead of the archer.
 const y=frame.me.y;
 Object.assign(frame.tarcit,{hp:0,isDead:true,death:{at:now,x:0,z:(y-400)/20,angle:0}});
 advance(2);
 await send('attack_enemy',{skillSlot:'e',facing:Math.PI});advance(8);
 assert.ok(frame.me.y<y&&frame.me.y>y-40);
 await send('valley_action',{type:'dodge',x:0,y:-1});advance(12);
 assert.ok(frame.me.y>y-40);
 await send('move',{x:0,y:-1});advance(12);
 assert.ok(frame.me.y>y-40);
});