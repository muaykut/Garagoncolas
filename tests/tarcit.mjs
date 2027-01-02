import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {io as connect} from 'socket.io-client';
import {attach} from '../server/demo.mjs';
import {createEncounter} from '../server/tarcit.mjs';
import {timing,wave} from '../shared/tarcit.js';

const player=(r=10)=>({x:600+20*r,y:360,hp:100});
const start=10000,landing=start+timing.landing;

test('Tarcıt – giriş sınırı, geciken tik, tek darbe ve sıfırlama',()=>{
 const boss=createEncounter(),a=player(54),b=player(43.5);
 boss.update(start-1,[a,player(43.51),{x:600,y:1231}]);assert.equal(boss.state.start,null);
 boss.update(start,[a,b]);assert.equal(boss.state.start,start);
 boss.update(landing-1,[a,b]);assert.equal(b.hp,100);
 boss.update(landing+50/wave.speed,[a,b]);
 boss.update(landing+60/wave.speed,[a,b]);
 assert.equal(b.hp,45);assert.ok(Math.abs(b.x-player(46.5).x)<.001);
 assert.equal(a.hp,45);
 boss.update(landing+5000,[a,b]);assert.equal(boss.state.start,start);
 assert.equal(b.damageEvent.amount,55);
 a.y=b.y=1521;boss.update(landing+5050,[a,b]);
 assert.equal(boss.state.start,null);assert.equal(b.damageEvent,undefined);
});

test('Tarcıt – hareket süreleri, kaçışta temas tüketimi ve itme',()=>{
 for(const [kind,duration] of [['jump',760],['dodge',550],['dash',310]]){
  for(const elapsed of [duration-1,duration]){
   const boss=createEncounter(),p=player(),now=landing+700;
   boss.update(start,[p]);
   if(kind==='jump')p.jumpAt=now-elapsed;
   else p.effect={kind,start:now-elapsed,until:now-elapsed+duration};
   boss.update(now,[p]);boss.update(now+50,[p]);boss.update(now+300,[p]);
   assert.equal(p.hp,elapsed<duration?100:45,kind);
   assert.ok(Math.abs(p.x-(elapsed<duration?800:860))<1e-6,kind);
  }
 }
});

test('Tarcıt – hazırlık, ıskalama, ölüm ve yeni karşılaşma',()=>{
 const boss=createEncounter(),p=player(),now=start+timing.ready;
 const a={x:0,y:36.62,z:4},b={...a,z:-4};
 boss.update(start,[p]);
 assert.equal(boss.strike(now-1,a,b,5000),false);
 assert.equal(boss.strike(now,a,{...b,z:2},5000),false);
 assert.equal(boss.state.hp,1200);
 assert.equal(boss.strike(now,a,b,5000),true);
 assert.equal(boss.state.hp,0);assert.equal(boss.aim(now),null);
 boss.update(now+1,[p]);assert.equal(boss.state.hp,0);
 boss.update(now+2,[]);boss.update(now+3,[p]);
 assert.deepEqual(boss.state,{start:now+3,hp:1200,max:1200});
});

test('Tarcıt – iki istemci, ortak zaman, kaçış, serbest ve otomatik ok, yeniden bağlantı',{timeout:10000},async t=>{
 // Run only the 50 ms simulation clock manually. Transport uses real sockets.
 let tick,now=100000;
 const original=setInterval;
 const timer=t.mock.method(globalThis,'setInterval',(fn,ms,...args)=>{
  if(ms===50){tick=fn;return}
  return original(fn,ms,...args);
 });
 const http=createServer(),io=attach(http);
 timer.mock.restore();
 t.mock.method(Date,'now',()=>now);
 const sockets=[];
 t.after(()=>{for(const s of sockets)s.close();io.close()});
 http.listen(0,'127.0.0.1');await once(http,'listening');
 async function join(){
  const client=connect('http://127.0.0.1:'+http.address().port,{transports:['websocket'],forceNew:true});
  sockets.push(client);await once(client,'connect');
  await client.emitWithAck('select_class','ranger');
  const peer=io.sockets.sockets.get(client.id);
  const result={client,peer,send:async(event,data)=>{
   const done=once(peer,event);client.emit(event,data);await done;
  }};
  peer.onAnyOutgoing((event,data)=>{if(event==='state_snapshot')result.frame=structuredClone(data)});
  return result;
 }
 const step=n=>{for(let i=0;i<n;i++){now+=50;tick()}};
 const a=await join(),b=await join();
 step(1);assert.equal(a.frame.tarcit.start,null);
 for(const s of [a,b])await s.send('move',{x:0,y:-1});
 for(let i=0;i<24;i++){
  step(20);
  if(a.frame.tarcit.start!==null)break;
  for(const s of [a,b])await s.send('move',{x:0,y:-1});
 }
 const epoch=a.frame.tarcit.start;
 assert.ok(epoch);assert.equal(b.frame.tarcit.start,epoch);
 for(const s of [a,b])await s.send('move',{x:0,y:0});
 const radius=(a.frame.me.y-360)/20;
 step(Math.floor((epoch+timing.landing+radius/wave.speed-now-350)/50));
 await b.send('valley_action',{type:'dodge',x:1,y:0});
 await b.send('attack_enemy',{skillSlot:'q',target:'tarcit',autoAim:true});
 await b.send('valley_action',{type:'usePotion',item:'manaPotion'});
 step(10);
 assert.equal(b.frame.me.effect.kind,'dodge');
 assert.equal(b.frame.me.hp,b.frame.me.maxHp);
 assert.equal(a.frame.me.hp,a.frame.me.maxHp-55);
 assert.deepEqual(a.frame.mobs,[]);
 for(let i=0;i<6;i++){await a.send('move',{x:0,y:-1});step(20)}
 await a.send('move',{x:0,y:0});
 await a.send('attack_enemy',{skillSlot:'basic',aimPoint:{x:600+20*a.frame.tarcit.fight.x,y:360+20*a.frame.tarcit.fight.z,h:36.62}});
 step(32);
 const {hp,max}=a.frame.tarcit;
 assert.equal(max,Math.max(a.frame.me.maxHp,b.frame.me.maxHp)*20);assert.ok(hp<max);
 assert.equal(a.frame.me.safe,false);assert.equal(a.frame.tarcit.damageEvent.amount,max-hp);
 await a.send('attack_enemy',{skillSlot:'q',target:'tarcit',autoAim:true,damage:99999});
 step(34);
 assert.ok(a.frame.tarcit.hp<hp&&a.frame.tarcit.hp>0);
 assert.deepEqual(a.frame.tarcit,b.frame.tarcit);
 for(const s of [a,b]){const closed=once(s.peer,'disconnect');s.client.close();await closed}
 const c=await join();step(2);
 assert.deepEqual(c.frame.tarcit,{start:null,hp:1200,max:1200});
});
