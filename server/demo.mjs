import {validSort,bagLayout,bagFilters} from '../shared/inventory.js';
import {Server} from 'socket.io';
import definitions from '../shared/classes.json' with {type:'json'};
import equipment from '../shared/equipment.json' with {type:'json'};
import {createCharacter,calculateStats,equipItem} from './modules/equipment.mjs';
import {TarcitCorpseCollider} from '../src/boss/TarcitCorpseCollider.js';
import {dockSpawn as spawn} from '../src/valley/path.js';
import {point,floor} from '../src/valley/ballistics.js';
import {lockExit} from '../shared/tarcit.js';
import {createEncounter} from './tarcit.mjs';
import {randomUUID} from 'node:crypto';

export function attach(httpServer){
const io=new Server(httpServer);
const equipmentItems=equipment.items;

const clients=new Map();
const tarcit=createEncounter(),corpse=new TarcitCorpseCollider();

const classes=Object.fromEntries(Object.entries(definitions).map(([key,c])=>[key,{
 ...c, hp:c.baseHp, damage:c.baseAttack, skill:c.baseAttack*c.skillMultipliers.q,
 range:680
}]));
const zones=[{id:'findikli',name:'Ada',level:1}];
const slotNames={armor:'Zırh',helmet:'Kask',boots:'Ayakkabı',necklace:'Kolye',earrings:'Küpe'};
const layouts=new WeakMap();
// Each layout receives a fresh range. A delayed click cannot sell the next occupant.
let nextSlot=0;
function inventoryLayout(p){
 // Snapshot ticks reuse the layout until ownership, equipment or sort order changes.
 const signature=JSON.stringify([p.bag,p.gear,p.equipped,p.equipment,p.bagSort,p.bagFilters]);
 const cached=layouts.get(p);
 if(cached?.signature===signature)return cached.entries;
 const entries=bagLayout(p,worn);
 for(const entry of entries)entry.slotIndex=nextSlot++;
 layouts.set(p,{signature,entries});
 return entries;
}
function starterEquipment(p){
 for(const slot of Object.keys(slotNames)){
  let g={id:randomUUID(),slot,name:'Başlangıç '+slotNames[slot],power:0,vitality:0,up:0};
  p.gear.push(g);p.equipment[slot]=g.id;
 }
}
function movePlayer(p,dx,dy){
 if(dx||dy)lockExit(p.y,corpse.resolve(p.x,p.y,p.x+dx,p.y+dy,p),tarcit.state);
}
const items={shard:'Mana Parçası',ore:'Vaditaşı',essence:'Öz Kristali',relic:'Kadim Mühür'};
const chatLog=[],chatCursors=new Map(),lastChatAt=new Map();let chatSequence=0;
function worn(p,g){return (g.slot||'seal')==='seal'?p.equipped===g.id:p.equipment?.[g.slot]===g.id}
function gearBonus(p,key){return (p.gear||[]).filter(g=>worn(p,g)).reduce((n,g)=>n+(g[key]||0),0)}
function maxhp(p){return p.baseMax+(p.level-1)*8+p.up*5+p.talents*3+gearBonus(p,'vitality')}
function xpNeeded(level){return Math.round(100*Math.pow(1.19,level-1))}
function state(p){
 return {...p,input:undefined,last:undefined,maxHp:maxhp(p),xpNext:xpNeeded(p.level),inventoryLayout:inventoryLayout(p)};
}
function publicState(p){return {grab:p.grab,weapon:p.weapon,offhand:p.offhand,jumpAt:p.jumpAt,crouch:p.crouch,block:p.block,id:p.id,name:p.name,cls:p.cls,x:p.x,y:p.y,level:p.level,hp:p.hp,maxHp:maxhp(p),effect:p.effect}}
const leaps=new Map();
function act(p,a){
 if(a.type==='input'&&(!Number.isFinite(a.x)||!Number.isFinite(a.y)))return;
 if(a.type==='dodge'&&(!Number.isFinite(a.x)||!Number.isFinite(a.y)))return;
 const c=classes[p.cls], now=Date.now();
 if(tarcit.pushing(p)&&(a.type==='dodge'||a.type==='skill'&&a.slot==='e'))return;
 if((p.grab&&a.type!=='dodge'||now<p.stunnedUntil)&&['attack','skill','jump','dodge','cast'].includes(a.type))return;
 if(leaps.has(p)&&['attack','skill','jump','dodge','butcher','chop','cast'].includes(a.type))return;
 const rolling=p.effect?.kind==='dodge'&&now<p.effect.until;
 if(rolling&&(a.type==='attack'||a.type==='skill'))return;
 if(a.type==='jump'&&now-(p.jumpAt||0)>900){p.jumpAt=now;p.crouch=false}
 if(a.type==='chat'){
  let text=String(a.text||'').replace(/[\r\n]+/g,' ').trim();
  if(!text||text.length>180)return {error:'Mesaj 1–180 karakter olmalı.'};
  if(now-(lastChatAt.get(p.id)||0)<800)return {error:'Yeni mesaj için biraz bekle.'};
  lastChatAt.set(p.id,now);chatLog.push({id:randomUUID(),seq:++chatSequence,name:p.name,text,at:now});
  if(chatLog.length>50)chatLog.shift();return;
 }
 if(a.type==='discard'){
  const {key,qty}=a;
  if(typeof key!=='string'||!Number.isSafeInteger(qty)||qty<1)return {error:'Geçersiz miktar.'};
  const id=key.slice(2);
  if(key.startsWith('g:')){
   const index=p.gear.findIndex(g=>g.id===id);
   if(index<0||qty!==1||worn(p,p.gear[index]))return {error:'Yalnızca çantadaki ekipman silinebilir.'};
   p.gear.splice(index,1);
  }else if(key.startsWith('i:')&&Object.hasOwn(p.bag,id)&&Number.isSafeInteger(p.bag[id])&&p.bag[id]>=qty){
   p.bag[id]-=qty;
   if(!p.bag[id])delete p.bag[id];
  }else return {error:'Çantadaki eşya veya miktar değişti.'};
  return;
 }
 if(a.type==='usePotion'){
  if(!['healthPotion','manaPotion','health_potion','travel_ration'].includes(a.item)||!(p.bag[a.item]>0)||now<(p.potionReady||0))return;
  if(a.item!=='manaPotion'){if(p.hp>=maxhp(p))return;p.hp=Math.min(maxhp(p),p.hp+65)}
  else {if(p.mana>=p.maxMana)return;p.mana=Math.min(p.maxMana,p.mana+45)}
  p.bag[a.item]--;p.potionReady=now+6000;
  if(!rolling&&!leaps.has(p))p.effect={x:p.x,y:p.y,until:now+700,kind:a.item};return;
 }
 if(a.type==='input'){
  if(Number.isFinite(a.seq)&&a.seq<(p.inputSeq||0))return;
  if(Number.isFinite(a.seq))p.inputSeq=a.seq;
  p.crouch=a.crouch===true;p.block=a.block===true&&!!p.offhand;
  p.input={walk:a.walk===true,x:Math.max(-1,Math.min(1,+a.x||0)),y:Math.max(-1,Math.min(1,+a.y||0))};p.last=now;if(p.input.x||p.input.y)return;
 }
 if(a.type==='dodge'){
  const x=Math.max(-1,Math.min(1,+a.x||0)),y=Math.max(-1,Math.min(1,+a.y||0)),d=Math.hypot(x,y);
  if(d&&(p.stamina??100)>=30&&now>=(p.dodgeReady||0)){
   let fromX=p.x,fromY=p.y;
   movePlayer(p,x/d*85,y/d*85);
   p.effect={kind:'dodge',fromX,fromY,x:p.x,y:p.y,start:now,until:now+550};
   p.stamina=(p.stamina??100)-30;p.dodgeReady=now+700;
  }return;
 }
 if(a.type==='attack'||a.type==='skill'){
  const skill=a.type==='skill',archer=p.cls==='ranger';
  const blade=archer&&(a.slot==='knife'||a.slot==='r');
  if(a.slot==='knife'&&!archer)return;
  if(blade&&p.offhand!=='ranger_dagger')return {error:'Yan eline bıçak tak.'};
  if(archer&&!blade&&a.slot!=='e'&&p.weapon!=='ranger_bow')return {error:'Yay takmalısın.'};
  const facing=Number.isFinite(a.facing)?a.facing:0;
  if(skill&&a.slot==='e'){
   if(now<(p.supportReady||0))return {error:'E henüz hazır değil.'};
   if(p.mana<10)return {error:'E için 10 mana gerekli.'};
   if(archer){
    const dx=Math.sin(facing),dy=Math.cos(facing);
    const end={x:p.x,y:p.y},step={};
    for(let i=0;i<24;i++){
     const x=end.x+dx*5,y=end.y+dy*5;
     lockExit(end.y,corpse.resolve(end.x,end.y,x,y,step),tarcit.state);
     if(Math.hypot(step.x-x,step.y-y)>.001)break;
     end.x=x;end.y=y;
    }
    if(Math.hypot(end.x-p.x,end.y-p.y)<10)return {error:'Bu yönde yeterli alan yok.'};
    p.crouch=false;p.jumpAt=0;
    const leap={kind:'dash',fromX:p.x,fromY:p.y,...end,facing,start:now,until:now+310};
    leaps.set(p,leap);p.effect=leap;
   }
   p.lastCast={key:'E',at:now};
   p.supportReady=now+5000;p.mana-=10;
   return;
  }
  const cooldown=blade?'bladeReady':'skillReady';
  if(now<(skill?p[cooldown]:p.hitReady))return skill?{error:archer?'Yetenek henüz hazır değil.':'Q ve R ortak bekleme süresinde.'}:undefined;
  if(!blade&&p.ranged){
   if(now<(p.drawUntil||0))return;
   const end=a.autoAim?tarcit.aim(now,a.target):a.aimPoint;
   if(skill&&!end)return {error:'Güçlü Atış için bir hedef seç.'};
   if(!Number.isFinite(end?.x)||!Number.isFinite(end?.y))return;
   const dx=end.x-p.x,dy=end.y-p.y,len=Math.hypot(dx,dy);
   if(!Number.isFinite(len)||(!len&&!skill))return;
   const fromH=floor(p.x,p.y)+(p.crouch?1.27:1.59);
   if(skill&&p.mana<15)return {error:'Bu yetenek için 15 mana gerekli.'};
   if(skill){p.mana-=15;p.skillReady=now+4000;p.lastCast={key:'Q',at:now}}
   const height=Number.isFinite(end.h)?Math.max(-120,Math.min(120,end.h)):floor(end.x,end.y)+1.1;
   const draw=skill?480:315,release=now+draw,length=Math.hypot(len,(height-fromH)*20);
   const ratio=Math.min(1,(c.range+(skill?110:0))/(length||1));
   const shot={x:p.x+dx*ratio,y:p.y+dy*ratio,h:fromH+(height-fromH)*ratio,fromH,fromX:p.x,fromY:p.y,start:now,release,
    until:release+Math.max(115,length*ratio/(skill?800:640)*1000),kind:'ranger',projectile:true,skill};
   p.drawUntil=release;p.hitReady=release+155;p.effect=shot;
   const damage=Math.round((c.damage+p.strengthBonus+p.up)*(skill?c.skillMultipliers.q:1));
   shots.push({p,shot,autoDog:a.autoAim&&a.target==='kangal',damage,previous:0,released:false});return;
  }
  if(skill)return {error:'Geçerli bir hedef yok.'};
  if(blade){
   p.hitReady=now+450;
   p.effect={kind:p.cls,blade:true,miss:true,start:now,until:now+390,fromX:p.x,fromY:p.y,x:p.x+30*Math.sin(facing),y:p.y+30*Math.cos(facing)};
  }
  return;
 }
 if(a.type==='upgrade'&&p.equipped&&p.gold>=50*(p.up+1)&&p.up<20&&(p.bag.shard||0)>=1){
  p.gold-=50*(p.up+1);p.bag.shard--;p.up++;let g=p.gear?.find(g=>g.id===p.equipped);if(g)g.up=p.up;p.hp=maxhp(p);return;
 }
 if(a.type==='unequip'){
  const g=p.gear.find(item=>item.id===a.id);
  if(!g||!worn(p,g))return;
  if((g.slot||'seal')==='seal'){p.equipped=null;p.up=0}
  else p.equipment[g.slot]=null;
  p.hp=Math.min(p.hp,maxhp(p));return;
 }
 if(a.type==='equip'){
  let g=p.gear?.find(g=>g.id===a.id);if(g){let slot=g.slot||'seal';p.equipment??={};
   if(slot==='seal'){p.equipped=g.id;p.up=g.up}else p.equipment[slot]=g.id;
   p.hp=Math.min(p.hp,maxhp(p))}return;
 }
}
const shots=[];
function discardShot(i){
 if(i<shots.length-1)shots.copyWithin(i,i+1);
 shots.pop();
}
// All arrows run synchronously against the same simulation tick.
const startPos={x:0,y:0,z:0},endPos={x:0,y:0,z:0},groundPos={x:0,y:0,z:0};
function advanceShots(now,online){
 for(let i=shots.length-1;i>=0;i--){
  const entry=shots[i],{p,shot:s,previous}=entry;
  if(!online.includes(p)){discardShot(i);continue}
  if(!entry.released){
   if(p.effect!==s){discardShot(i);continue}
   if(now<s.release)continue;
   // Reacquire a moving companion at release, never steer an arrow in flight.
   const pet=entry.autoDog&&tarcit.aim(now,'kangal');
   if(pet){s.x=pet.x;s.y=pet.y;s.h=pet.h}
   const yaw=Math.atan2(s.x-p.x,s.y-p.y);
   s.fromX=p.x-2.04*Math.cos(yaw);s.fromY=p.y+2.04*Math.sin(yaw);
   s.fromH=floor(p.x,p.y)+(p.crouch?1.27:1.59);
   // A sight point defines a direction, not the end of the projectile.
   const dx=s.x-s.fromX,dy=s.y-s.fromY,dh=s.h-s.fromH;
   const range=classes[p.cls].range+(s.skill?110:0);
   const scale=range/Math.max(.001,Math.hypot(dx,dy,dh*20));
   s.x=s.fromX+dx*scale;s.y=s.fromY+dy*scale;s.h=s.fromH+dh*scale;
   s.until=s.release+range/(s.skill?800:640)*1000;
   entry.released=true;
  }
  const t=Math.min(1,(now-s.release)/(s.until-s.release));
  const start=point(s,previous,startPos),end=point(s,t,endPos);
  const steps=Math.max(1,Math.ceil(Math.hypot(end.x-start.x,end.z-start.z)*6));
  let ground=false;
  for(let j=1;j<=steps;j++){
   const f=j/steps,v=point(s,previous+(t-previous)*f,groundPos);
   if(v.y<floor((v.x+30)*20,(v.z+18)*20)){ground=true;break}
  }
  if(ground||tarcit.strike(now,start,end,entry.damage)||t>=1)discardShot(i);else entry.previous=t;
 }
}
const beforePush=[];
let tick=0;
function sendSnapshot(socket,p,online){
  const serverNow=Date.now();
  const payload={drops:[],arrows:shots.filter(({shot:s})=>Math.hypot(s.fromX-p.x,s.fromY-p.y)<1800).map(e=>e.shot),serverNow,me:{...state(p),nearStorage:false,safe:!tarcit.aim(serverNow),nearMerchant:false,region:'Ada Yolu',regionLevel:1},
   players:online.filter(q=>q.id!==p.id&&Math.hypot(q.x-p.x,q.y-p.y)<900).map(publicState),
   mobs:[],tarcit:tarcit.state,
   chat:chatLog.filter(m=>m.seq>(chatCursors.get(socket)||0))};
  if(payload.chat.length){
   socket.emit('state_snapshot',payload);
   chatCursors.set(socket,chatSequence);
  }else socket.volatile.emit('state_snapshot',payload);
 }
const timer=setInterval(()=>{
 const now=Date.now();
 if(!clients.size)return;const online=[...new Set(clients.values())];
 for(const p of online){
  const v=!(now<p.stunnedUntil)&&p.input&&now-p.last<1200?p.input:{x:0,y:0};const mag=Math.hypot(v.x,v.y)||1;
  const speed=p.crouch?2:p.block?3:v.walk?2:5;
  const leap=leaps.get(p);
  if(p.grab||tarcit.pushing(p))leaps.delete(p);
  else if(leap){
   const t=Math.min(1,(now-leap.start)/(leap.until-leap.start)),f=1-(1-t)**2;
   movePlayer(p,leap.fromX+(leap.x-leap.fromX)*f-p.x,leap.fromY+(leap.y-leap.fromY)*f-p.y);
   if(t>=1)leaps.delete(p);
  }else movePlayer(p,v.x/mag*speed,v.y/mag*speed);
  while(p.xp>=xpNeeded(p.level)){p.xp-=xpNeeded(p.level);p.level++;p.hp=maxhp(p)}
  if(tick%20===0){p.mana=Math.min(p.maxMana,p.mana+4+(p.focus||0));if(tick%100===0)p.hp=Math.min(maxhp(p),p.hp+1);p.stamina=Math.min(100,(p.stamina??100)+18)}
 }
 for(let i=0;i<online.length;i++)beforePush[i]=online[i].y;
 tarcit.update(now,online);
 for(let i=0;i<online.length;i++)lockExit(beforePush[i],online[i],tarcit.state);
 for(const p of leaps.keys())if(p.effect!==leaps.get(p))leaps.delete(p);
 for(const p of online)if(p.hp<=0){
  leaps.delete(p);delete p.grab;delete p.stunnedUntil;Object.assign(p,spawn);p.hp=maxhp(p);p.input={x:0,y:0};
 }
 advanceShots(now,online);
 corpse.sync(tarcit.state);
 if(corpse.active)for(const p of online)if(corpse.contains(p.x,p.y))corpse.update(0,p);
 if(tick%2===0)for(const [socket,p] of clients)sendSnapshot(socket,p,online);
 tick++;
},50);
httpServer.once('close',()=>{clearInterval(timer);tarcit.dispose();corpse.dispose()});

io.on('connection',socket=>socket.on('select_class',(_choice,reply)=>{
 if(socket.data.joined){if(typeof reply==='function')reply({error:'Karakter zaten oyunda.'});return}
 socket.data.joined=true;
 const profile=createCharacter({id:randomUUID(),name:'Wolfmark',classId:'ranger'},definitions,equipmentItems);
 const seal={id:randomUUID(),slot:'seal',name:'Başlangıç Ruh Mührü',power:0,vitality:0,up:0};
 const p={...spawn,id:profile.id,name:profile.name,cls:profile.classId,zone:'findikli',
  up:0,talents:0,pointsSpent:0,gear:[seal],equipped:seal.id,equipment:{},
  bag:{...profile.inventory,shard:2,healthPotion:3,manaPotion:3},level:1,xp:0,gold:100,
  stamina:100,attributes:profile.attributes,inputSeq:0,input:{x:0,y:0},crouch:false,block:false,
  life:{mastery:0,saveChance:0},catchesById:{}};
 function refresh(){
  const stats=calculateStats(profile,definitions,equipmentItems);
  Object.assign(p,{kit:profile.equipment,armor:stats.armor,crit:stats.crit,maxMana:stats.maxMana,
   baseMax:stats.maxHp,strengthBonus:stats.attack-definitions[p.cls].baseAttack,
   weapon:profile.equipment.weapon,offhand:profile.equipment.offhand,ranged:!!profile.equipment.weapon});
  p.hp=Math.min(p.hp??maxhp(p),maxhp(p));p.mana=Math.min(p.mana??p.maxMana,p.maxMana);
 }
 starterEquipment(p);refresh();
 clients.set(socket,p);chatCursors.set(socket,Math.max(0,chatSequence-20));
 const dispatch=a=>{
  const result=act(p,a);
  if(result?.error)socket.emit('game:error',result.error);
 };
 socket.on('equip_item',a=>{
  if(typeof a?.slot!=='string'||!(a.itemId===null||typeof a.itemId==='string'))return;
  profile.inventory=p.bag;
  const result=equipItem(profile,a.slot,a.itemId,definitions,equipmentItems);
  if(!result.ok)return socket.emit('game:error',result.error);
  refresh();socket.emit('game:toast','Donanım güncellendi.');
 });
 socket.on('move',a=>dispatch({type:'input',walk:a?.walk===true,x:a?.x,y:a?.y,seq:a?.seq,crouch:a?.crouch,block:a?.block}));
 socket.on('attack_enemy',a=>{
  const slot=a?.skillSlot;
  dispatch({type:slot==='basic'||slot==='knife'?'attack':'skill',slot:['r','e','knife'].includes(slot)?slot:'q',
   target:a?.target,autoAim:a?.autoAim===true,aimPoint:a?.aimPoint,facing:a?.facing});
 });
 socket.on('valley_action',a=>{
  if(a?.type==='sortBag'){
   const {sortBy,sortDirection,filter='all'}=a;
   const sort={by:sortBy,dir:sortDirection};
   if(!validSort(sort)||!(filter==='all'||bagFilters.includes(filter)))
    return socket.emit('game:error','Geçersiz sıralama seçimi.');
   if(filter==='all'){
    p.bagSort=sort;
    delete p.bagFilters;
   }else{
    p.bagFilters={...p.bagFilters,[filter]:sort};
   }
   layouts.delete(p);
   return;
  }
  if(a?.type==='talent'){
   if(typeof a.branch!=='string'||!Object.hasOwn(p.attributes,a.branch)||p.pointsSpent>=p.level-1)return;
   p.attributes[a.branch]++;p.pointsSpent++;
   if(a.branch==='focus')p.focus=(p.focus||0)+1;
   refresh();return;
  }
  if(!['jump','chat','discard','usePotion','dodge','upgrade','equip','unequip'].includes(a?.type))return;
  dispatch(a);
 });
 socket.on('disconnect',()=>{
  leaps.delete(p);clients.delete(socket);chatCursors.delete(socket);
  for(let i=shots.length-1;i>=0;i--)if(shots[i].p===p)discardShot(i);
  lastChatAt.delete(p.id);
  if(!clients.size){chatLog.length=0;corpse.reset();tarcit.reset()}
 });
 if(typeof reply==='function')reply({classes,items:{...Object.fromEntries(equipmentItems.map(i=>[i.id,i.name])),...items},zones});
}));
return io;
}

