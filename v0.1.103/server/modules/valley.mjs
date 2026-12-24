import {settlement} from './settlement.mjs';
import {LifeSkillSystem,initLife,products} from './life-system.js';
import {config as lifeConfig,bounds} from '../../src/valley/life-config.js';
import {randomUUID} from 'node:crypto';
export function createValley(world,save,definitions,statsFor,materials,recipes,equipmentItems=[],map={nodes:[],npcs:[]},enemyDefs=[]){
const clients=new Map(), mobs=[];

const classes=Object.fromEntries(Object.entries(definitions).map(([key,c])=>[key,{
 ...c, hp:c.baseHp, damage:c.baseAttack, skill:c.baseAttack*c.skillMultipliers.q,
 range:({occultist:520,arcanist:520,ranger:680,explorer:960})[key]||105
}]));
const town=settlement({world,save,definitions,statsFor,equipmentItems,classes,maxhp,map});
const zones=[{id:'findikli',name:'Saimin Vadisi',level:1}];
const city={x:360,y:360}, merchant={x:390,y:330}, cityRadius=340;
const keeper={x:325,y:430}, slots=['seal','armor','helmet','boots','necklace','earrings'];
const slotNames={seal:'Ruh Mührü',armor:'Zırh',helmet:'Kask',boots:'Ayakkabı',necklace:'Kolye',earrings:'Küpe'};
const storageCapacity=90;
const sizes={seal:[1,2],armor:[2,3],helmet:[2,2],boots:[2,2],necklace:[1,2],earrings:[1,1]};
function layout(bag,gear,rows){
 const cells=Array(5*rows).fill(null), entries=[];
 const objects=[...(gear||[]).map(g=>({key:'g:'+g.id,size:sizes[g.slot||'seal']||[1,2]})),
  ...Object.entries(bag||{}).filter(([,n])=>n>0).map(([k])=>({key:'i:'+k,size:[1,1]}))];
 objects.sort((a,b)=>b.size[1]-a.size[1]||b.size[0]-a.size[0]);
 for(const obj of objects){
  let [w,h]=obj.size,placed=false;
  for(let y=0;y<=rows-h&&!placed;y++)for(let x=0;x<=5-w&&!placed;x++){
   let indexes=[];for(let dy=0;dy<h;dy++)for(let dx=0;dx<w;dx++)indexes.push((y+dy)*5+x+dx);
   if(indexes.some(i=>cells[i]!==null))continue;
   for(let i of indexes)cells[i]=obj.key;
   entries.push({key:obj.key,x,y,w,h});placed=true;
  }
  if(!placed)return null;
 }
 return entries;
}
// Bag rows grow with the number of distinct stacks and unequipped pieces.
function inventoryLayout(p){
 const entries=[];
 function append(key){
  const i=entries.length;
  entries.push({key,x:i%5,y:Math.floor(i/5),w:1,h:1});
 }
 for(const gear of p.gear)if(!worn(p,gear))append('g:'+gear.id);
 for(const [key,count] of Object.entries(p.bag))if(count>0)append('i:'+key);
 return entries;
}
function fitsStorage(bag,gear){return !!layout(bag,gear,18)}
function starterEquipment(p){
 initLife(p);
 if(p.loadoutVersion===1)return;
 p.equipment??={};p.gear??=[];
 for(const slot of slots.slice(1)){
  if(p.equipment[slot])continue;
  let g={id:randomUUID(),slot,name:'Başlangıç '+slotNames[slot],power:0,vitality:0,up:0};
  p.gear.push(g);p.equipment[slot]=g.id;
 }
 p.loadoutVersion=1;
}
function distanceFromCity(x,y){return Math.hypot(x-city.x,y-city.y)}
const wallPoints=Array.from({length:8},(_,i)=>[15.5*Math.cos(i*Math.PI/4),15.5*Math.sin(i*Math.PI/4)]);
function wallBlocked(x,y){
 let a=(x-city.x)/20,b=(y-city.y)/20;
 if(Math.hypot(a,b)>18)return false;
 if(map.obstacles?.some(([cx,cy,w,h])=>Math.abs(x-cx)<w&&Math.abs(y-cy)<h))return true;
 for(let i=0;i<8;i++){
  let [x1,y1]=wallPoints[i],[x2,y2]=wallPoints[(i+1)%8],dx=x2-x1,dy=y2-y1;
  if(Math.hypot(a-x1,b-y1)<1.8)return true;
  let t=Math.max(0,Math.min(1,((a-x1)*dx+(b-y1)*dy)/(dx*dx+dy*dy)));
  if(i===0&&Math.abs(t-.5)*Math.hypot(dx,dy)<1.55)continue;
  if(Math.hypot(a-x1-t*dx,b-y1-t*dy)<.78)return true;
 }
 return false;
}
function movePlayer(p,dx,dy){
 let steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/8));
 for(let i=0;i<steps;i++){
  let x=Math.max(20,Math.min(bounds.maxX,p.x+dx/steps)),y=Math.max(20,Math.min(bounds.maxY,p.y+dy/steps));
  if(!wallBlocked(x,y)){p.x=x;p.y=y}
  else{
   if(!wallBlocked(x,p.y))p.x=x;
   if(!wallBlocked(p.x,y))p.y=y;
  }
 }
}
function regionLevel(x,y){return Math.min(60,1+Math.floor(Math.max(0,distanceFromCity(x,y)-cityRadius)/550))}
const items={shard:'Mana Parçası',ore:'Vaditaşı',essence:'Öz Kristali',relic:'Kadim Mühür'};
const chatLog=[],chatCursors=new Map(),lastChatAt=new Map();let chatSequence=0;
const life=new LifeSkillSystem(gearBonus,save);
let nextMob=0;
function spawn(z,near){
 const id=++nextMob;let x,y;
 do{
  x=near?Math.max(20,Math.min(bounds.maxX,near.x+(Math.random()-.5)*300)):30+Math.random()*(bounds.width-60);
  y=near?Math.max(20,Math.min(bounds.maxY,near.y+(Math.random()-.5)*300)):30+Math.random()*(bounds.height-60);
 }while(distanceFromCity(x,y)<cityRadius+35);
 const level=regionLevel(x,y),hp=55+level*8;
 return {id,name:'Vadi Goblini',z,x,y,level,hp,max:hp,attack:0,aggro:null,strikeAt:0,swingStart:0,damageEvent:null};
}
for(let i=0;i<60;i++)mobs.push(i<9?spawn('findikli',{x:700+Math.random()*500,y:350+Math.random()*450}):spawn('findikli'));
for(const def of enemyDefs){
 const x=740+(def.spawn.x+43)*6,y=400+(def.spawn.z-29)*6;
 mobs.push({...spawn('findikli'),id:def.id,name:def.name,x,y,home:{x,y},level:def.level,
  hp:def.maxHp,max:def.maxHp,power:def.attack,armor:def.armor,lootTable:def.lootTable,respawnMs:def.respawnMs});
}
function worn(p,g){return (g.slot||'seal')==='seal'?p.equipped===g.id:p.equipment?.[g.slot]===g.id}
function gearBonus(p,key){return (p.gear||[]).filter(g=>worn(p,g)).reduce((n,g)=>n+(g[key]||0),0)}
function used(bag,gear){return Object.values(bag||{}).filter(n=>n>0).length+(gear||[]).reduce((n,g)=>{let [w,h]=sizes[g.slot||'seal']||[1,2];return n+w*h},0)}
function maxhp(p){return p.baseMax+(p.level-1)*8+p.up*5+p.talents*3+gearBonus(p,'vitality')}
function xpNeeded(level){return Math.round(100*Math.pow(1.19,level-1))}
function state(p,includeStorage=false){return {...p,life:life.view(p,Date.now()),token:undefined,input:undefined,last:undefined,storage:includeStorage?p.storage:undefined,maxHp:maxhp(p),xpNext:xpNeeded(p.level),storageCapacity,storageUsed:includeStorage?used(p.storage?.bag,p.storage?.gear):undefined,inventoryLayout:inventoryLayout(p),storageLayout:includeStorage?layout(p.storage?.bag,p.storage?.gear,18)||[]:undefined}}
function publicState(p){return {weapon:p.weapon,offhand:p.offhand,jumpAt:p.jumpAt,crouch:p.crouch,block:p.block,work:life.view(p,Date.now()).job,id:p.id,name:p.name,cls:p.cls,x:p.x,y:p.y,level:p.level,hp:p.hp,maxHp:maxhp(p),effect:p.effect,damageEvent:p.damageEvent}}
function act(p,a){
 if(a.type==='input'&&(!Number.isFinite(a.x)||!Number.isFinite(a.y)))return;
 if(a.type==='dodge'&&(!Number.isFinite(a.x)||!Number.isFinite(a.y)))return;
 const c=classes[p.cls], now=Date.now();
 if(a.type==='butcher')return life.start(p,a.corpse,now);
 if(a.type==='jump'&&now-(p.jumpAt||0)>900){p.jumpAt=now;p.crouch=false}
 if(a.type==='cancelGather'||a.type==='jump'){life.cancel(p,now);return}
 if(['dodge','attack','skill'].includes(a.type))life.cancel(p,now);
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
 if(a.type==='transfer'){
  if(distanceFromCity(p.x,p.y)>=cityRadius&&Math.hypot(p.x-keeper.x,p.y-keeper.y)>200)return {error:'Depocuya yaklaş.'};
  p.storage??={bag:{},gear:[]};p.storage.bag??={};p.storage.gear??=[];p.equipment??={};
  const deposit=a.direction==='deposit';
  if(!deposit&&a.direction!=='withdraw')return {error:'Geçersiz aktarım.'};
  const from=deposit?{bag:p.bag,gear:p.gear}:p.storage,to=deposit?p.storage:{bag:p.bag,gear:p.gear};
  const free=deposit?storageCapacity-used(to.bag,to.gear):Infinity;
  if(a.kind==='gear'){
   const i=from.gear.findIndex(g=>g.id===a.id);
   if(i<0||free<1||(deposit&&worn(p,from.gear[i])))return {error:'Eşya taşınamıyor.'};
   let candidate=from.gear[i];
   if(deposit&&!fitsStorage(to.bag,[...to.gear,candidate]))return {error:'Yeterli boş hücre yok.'};
   to.gear.push(...from.gear.splice(i,1));
  }else if(a.kind==='item'&&['shard','ore','essence','relic','healthPotion','manaPotion',...Object.keys(materials),...Object.keys(products)].includes(a.item)){
   const n=from.bag[a.item]||0;if(!n||(!(to.bag[a.item]>0)&&free<1))return {error:'Eşya yok veya alan dolu.'};
   to.bag[a.item]=(to.bag[a.item]||0)+n;from.bag[a.item]=0;
  }return {ok:true};
 }
 if(a.type==='autoTarget'){
  return;
 }
 if(a.type==='buyPotion'){
  let price={healthPotion:30,manaPotion:25}[a.item];
  if(!Number.isFinite(price)||Math.hypot(p.x-merchant.x,p.y-merchant.y)>140||p.gold<price)return;
  p.gold-=price;p.bag[a.item]=(p.bag[a.item]||0)+1;return;
 }
 if(a.type==='usePotion'){
  if(!['healthPotion','manaPotion','health_potion','travel_ration'].includes(a.item)||!(p.bag[a.item]>0)||now<(p.potionReady||0))return;
  if(a.item!=='manaPotion'){if(p.hp>=maxhp(p))return;p.hp=Math.min(maxhp(p),p.hp+65)}
  else {if(p.mana>=p.maxMana)return;p.mana=Math.min(p.maxMana,p.mana+45)}
  p.bag[a.item]--;p.potionReady=now+6000;p.effect={x:p.x,y:p.y,until:now+700,kind:a.item};return;
 }
 if(a.type==='input'){
  if(Number.isFinite(a.seq)&&a.seq<(p.inputSeq||0))return;
  if(Number.isFinite(a.seq))p.inputSeq=a.seq;
  p.crouch=a.crouch===true;p.block=a.block===true&&!!p.offhand;
  p.input={x:Math.max(-1,Math.min(1,+a.x||0)),y:Math.max(-1,Math.min(1,+a.y||0))};p.last=now;if(p.input.x||p.input.y)life.cancel(p,now);return;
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
  const skill=a.type==='skill';
  if(skill&&a.slot==='e'){
   if(now<(p.supportReady||0)||p.mana<10)return;
   p.supportReady=now+5000;p.mana-=10;
   const ability=c.skillActions.e;
   if(ability==='guard')p.guardUntil=now+3500;
   if(ability==='mana')p.mana=Math.min(p.maxMana,p.mana+50);
   if(ability==='heal')p.hp=Math.min(maxhp(p),p.hp+35);
   if(ability==='dash')movePlayer(p,-p.input.x*75,-p.input.y*75);
   p.effect={x:p.x,y:p.y,start:now,until:now+500,kind:p.cls,skill:true};
   return;
  }
  if(!a.impact && now<(skill?p.skillReady:p.hitReady))return;
  if(!skill && p.ranged && !a.impact){
   const end=a.aimPoint;
   if(!Number.isFinite(end?.x)||!Number.isFinite(end?.y))return;
   const dx=end.x-p.x,dy=end.y-p.y,len=Math.hypot(dx,dy);
   if(!len||!Number.isFinite(len))return;
   const distance=Math.min(len,c.range),speed=p.cls==='explorer'?1160:p.cls==='ranger'?640:380;
   const shot={x:p.x+dx/len*distance,y:p.y+dy/len*distance,fromX:p.x,fromY:p.y,start:now,until:now+distance/speed*1000,kind:p.cls,projectile:true};
   p.hitReady=now+450;p.effect=shot;
   shots.push({p,shot,previous:0});return;
  }
  if(skill&&p.mana<15)return;
  let m=(typeof a.target==='string'&&a.target.startsWith('lamb')?life.lambs:mobs).find(m=>m.id===a.target&&m.state!=='Hidden'&&m.z===p.zone&&m.hp>0);
  if(!m||!a.impact&&Math.hypot(m.x-p.x,m.y-p.y)>(p.ranged?c.range:105)+(skill?(p.cls==='ranger'?110:65):0))return;
  if(skill){p.mana-=15;p.skillReady=now+4000}else if(!a.impact)p.hitReady=now+750;
  const damage=Math.round((Math.random()*100<p.crit?1.5:1)*(p.strengthBonus+(skill?c.damage*(c.skillMultipliers[a.slot]||c.skillMultipliers.q):c.damage)+p.level*2+p.up*3+p.talents*2+(p.power||0)*3+gearBonus(p,'power')));
  life.strike(p,m,skill?damage:Math.min(damage,lifeConfig.lightHit),now);
  if(!a.impact)p.effect={x:m.x,y:m.y,fromX:p.x,fromY:p.y,start:now,until:now+(skill?900:450),skill,kind:p.cls};
  if(m.kind==='lamb')return;
  const dealt=Math.max(1,damage-(m.armor||0));m.hp-=dealt;m.damageEvent={amount:dealt,start:now};
  if(skill&&c.skillActions.e==='heal')p.hp=Math.min(maxhp(p),p.hp+25+p.level*2);
  if(skill&&p.cls==='vanguard')p.guardUntil=now+3500;
  if(skill&&p.cls==='arcanist'){
   for(const other of mobs)if(other!==m&&other.hp>0&&other.z===m.z&&Math.hypot(other.x-m.x,other.y-m.y)<95)
    other.hp=Math.max(1,other.hp-12-p.level*2);
  }
  m.aggro=p.id;
  if(m.hp<=0){
   p.xp+=35+m.level*6;let gold=12+m.level+Math.floor(Math.random()*15);p.gold+=gold;
   const drops=[];
   const addStack=k=>{p.bag[k]=(p.bag[k]||0)+1;drops.push(materials[k]||items[k]||({healthPotion:'Can İksiri',manaPotion:'Mana İksiri'})[k])};
   addStack(['iron_ore','green_wood','rawhide','hemp_fiber','herb','stone'][Math.floor(Math.random()*6)]);const keys=Object.keys(items);if(Math.random()<0.8)addStack(keys[Math.floor(Math.random()*keys.length)]);
   if(Math.random()<0.18)addStack('healthPotion');
   if(Math.random()<0.14)addStack('manaPotion');
   if(Math.random()<0.25){
    p.gear??=[];let rarity=Math.random()<0.12?'Kadim':'Nadir',scale=rarity==='Kadim'?3:1;
    const slot=slots[1+Math.floor(Math.random()*(slots.length-1))];
    const g={id:randomUUID(),slot,name:rarity+' '+slotNames[slot],power:scale*(1+Math.floor(Math.random()*3)),vitality:scale*5,up:0};
    p.gear.push(g);drops.push(g.name)
   }
   p.lootNotice={id:randomUUID(),items:drops,gold};
   while(p.xp>=xpNeeded(p.level)){p.xp-=xpNeeded(p.level);p.level++;p.hp=maxhp(p)}
   for(const [key,n] of Object.entries(m.lootTable||{}))for(let i=0;i<n;i++)addStack(key);
   m.hp=0;m.aggro=null;m.respawnAt=now+(m.respawnMs||14000);
  }return;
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
function advanceShots(now,online){
 for(let i=shots.length-1;i>=0;i--){
  const entry=shots[i],{p,shot:s,previous}=entry;
  if(!online.includes(p)||p.damageEvent?.start>s.start&&p.x===city.x&&p.y===city.y){shots.splice(i,1);continue}
  const t=Math.min(1,(now-s.start)/(s.until-s.start));
  const dx=s.x-s.fromX,dy=s.y-s.fromY;
  let first=null,best=Infinity;
  for(const mob of [...mobs,...life.lambs]){
   if(mob.hp<=0||mob.state==='Hidden')continue;
   const u=Math.max(previous,Math.min(t,((mob.x-s.fromX)*dx+(mob.y-s.fromY)*dy)/(dx*dx+dy*dy)));
   if(u<best&&Math.hypot(s.fromX+u*dx-mob.x,s.fromY+u*dy-mob.y)<=12){first=mob;best=u}
  }
  if(first){
    act(p,{type:'attack',target:first.id,impact:true});
    if(p.effect===s)p.effect={...s,projectile:false,x:first.x,y:first.y,start:now,until:now+220};
  }
  if(first||t>=1)shots.splice(i,1);else entry.previous=t;
 }
}
let tick=0;
function sendSnapshot(socket,p,online){
  const safe=distanceFromCity(p.x,p.y)<cityRadius,level=regionLevel(p.x,p.y);
  const nearStorage=safe||Math.hypot(p.x-keeper.x,p.y-keeper.y)<=200;
  const payload={harvestTimers:town.timers,me:{...state(p,nearStorage),nearStorage,safe,nearMerchant:Math.hypot(p.x-merchant.x,p.y-merchant.y)<=140,region:safe?'Saimin Yeri':level<3?'Yeşil Vadi':level<8?'Sisli Orman':'Yüksek Yayla',regionLevel:level},
   players:online.filter(q=>q.id!==p.id&&Math.hypot(q.x-p.x,q.y-p.y)<900).map(publicState),
   mobs:mobs.filter(m=>m.hp>0&&Math.hypot(m.x-p.x,m.y-p.y)<850).concat(life.nearby(p)),
   chat:chatLog.filter(m=>m.seq>(chatCursors.get(socket)||0))};
  if(payload.chat.length){
   socket.emit('state_snapshot',payload);
   chatCursors.set(socket,chatSequence);
  }else socket.volatile.emit('state_snapshot',payload);
 }
setInterval(()=>{
 if(!clients.size)return;const now=Date.now(), online=[...new Set(clients.values())];
 for(const p of online){
  const v=p.input&&now-p.last<1200?p.input:{x:0,y:0};const mag=Math.hypot(v.x,v.y)||1;
  const speed=p.crouch?2:p.block?3:5;
  movePlayer(p,v.x/mag*speed,v.y/mag*speed);
  while(p.xp>=xpNeeded(p.level)){p.xp-=xpNeeded(p.level);p.level++;p.hp=maxhp(p)}
  if(tick%20===0){p.mana=Math.min(p.maxMana,p.mana+4+(p.focus||0));if(tick%100===0)p.hp=Math.min(maxhp(p),p.hp+1);p.stamina=Math.min(100,(p.stamina??100)+18)}
 }
 if(tick%4===0)for(const m of mobs){
  if(m.hp<=0){
   if(now>=m.respawnAt)Object.assign(m,m.home||{},{hp:m.max,respawnAt:0,attack:0,strikeAt:0,damageEvent:null});
   continue;
  }
  if(m.home&&!m.aggro)m.aggro=online.find(q=>distanceFromCity(q.x,q.y)>cityRadius&&Math.hypot(q.x-m.x,q.y-m.y)<130)?.id;
  if(!m.aggro&&tick%40===0){
   let x=Math.max(20,Math.min(bounds.maxX,m.x+(Math.random()-.5)*12)),y=Math.max(20,Math.min(bounds.maxY,m.y+(Math.random()-.5)*12));
   if(distanceFromCity(x,y)>cityRadius+15){m.x=x;m.y=y}
  }
  const p=online.find(p=>p.id===m.aggro&&p.zone===m.z);
  if(p){let d=Math.hypot(p.x-m.x,p.y-m.y);
   if(distanceFromCity(p.x,p.y)<cityRadius){m.aggro=null;continue}
   if(m.strikeAt&&now>=m.strikeAt){
    if(d<=65){
     let amount=Math.max(1,Math.round((m.power||7+m.level)*100/(100+p.armor)*(p.block||now<(p.guardUntil||0)?0.35:1)));
     life.cancel(p,now);p.hp=Math.max(0,p.hp-amount);p.damageEvent={id:randomUUID(),amount,start:now};
    }
    m.strikeAt=0;
    if(p.hp<=0){p.zone='findikli';p.x=city.x;p.y=city.y;p.hp=maxhp(p);p.mana=100;m.aggro=null}
   }else if(m.strikeAt){continue}
   else if(d>55&&d<480){let x=m.x+(p.x-m.x)/d*5,y=m.y+(p.y-m.y)/d*5;
    if(distanceFromCity(x,y)>=cityRadius+5){m.x=x;m.y=y}else m.aggro=null}
   else if(d<=55&&now>m.attack&&!m.strikeAt){
    m.swingStart=now;m.strikeAt=now+350;m.attack=now+1800;
   }else if(d>=480)m.aggro=null;
  }
 }
 advanceShots(now,online);
 life.step(online,now,.05);
 if(tick%2===0)for(const [socket,p] of clients)sendSnapshot(socket,p,online);
 if(tick%200===0&&online.length)save();tick++;
},50);
return function join(socket,profile){
 const storedHp=profile.hp;
 const stats=statsFor(profile);
 const seal={id:randomUUID(),slot:'seal',name:'Başlangıç Ruh Mührü',power:0,vitality:0,up:0};
 if(!profile.valley){
   profile.valley={x:city.x,y:city.y,zone:'findikli',up:0,talents:0,pointsSpent:0,gear:[seal],equipped:seal.id,equipment:{},storage:{bag:{},gear:[]}};
   for(const [key,n] of Object.entries({shard:2,healthPotion:3,manaPotion:3}))profile.inventory[key]??=n;
 }
 const p=profile.valley;
 if(p.x<bounds.min||p.y<bounds.min||p.x>bounds.maxX||p.y>bounds.maxY)Object.assign(p,city);
 for(const key of ['hp','level','xp','gold','mana','inventory']){
   profile[key]??=key==='gold'?100:key==='mana'?100:0;
   Object.defineProperty(p,key==='inventory'?'bag':key,{enumerable:true,configurable:true,get:()=>profile[key],set:v=>profile[key]=v});
 }
 Object.assign(p,{id:profile.id,name:profile.name,cls:profile.classId,baseMax:stats.maxHp,
   coastQuest:profile.coastQuest,coastCount:profile.coastCount, strengthBonus:stats.attack-definitions[profile.classId].baseAttack,weapon:profile.equipment.weapon,offhand:profile.equipment.offhand,
   ranged:!!profile.equipment.weapon&&classes[profile.classId].range>105,inputSeq:0,input:{x:0,y:0},crouch:false,block:false});
 starterEquipment(p);p.hp=storedHp;if(wallBlocked(p.x,p.y))Object.assign(p,city);const train=town.bind(socket,profile,p);
 clients.set(socket,p);chatCursors.set(socket,Math.max(0,chatSequence-20));
 const dispatch=a=>{const result=act(p,a);if(result?.error)socket.emit('game:error',result.error);if(a.type!=='input')save()};

 socket.on('craft:make',id=>{
  const recipe=recipes.find(r=>r.id===id);
  if(!recipe||distanceFromCity(p.x,p.y)>=cityRadius)return socket.emit('game:error','Üretim için kaleye dön.');
  const bag={...p.bag};
  for(const [key,n] of Object.entries(recipe.inputs)){
    if(!(bag[key]>=n))return socket.emit('game:error','Malzeme yetersiz.');
    bag[key]-=n;
  }
  for(const [key,n] of Object.entries(recipe.output))bag[key]=(bag[key]||0)+n;
  p.bag=bag;save();socket.emit('game:toast',recipe.label+' üretildi.');
 });
 socket.on('move',a=>dispatch({type:'input',x:a?.x,y:a?.y,seq:a?.seq,crouch:a?.crouch,block:a?.block}));
 socket.on('attack_enemy',a=>dispatch({type:a?.skillSlot==='basic'?'attack':'skill',slot:['r','e'].includes(a?.skillSlot)?a.skillSlot:'q',target:a?.target,aimPoint:a?.aimPoint}));
 socket.on('valley_action',a=>{
  if(!['butcher','cancelGather','jump','chat','discard','transfer','buyPotion','usePotion','dodge','upgrade','equip','unequip','talent'].includes(a?.type))return;
  if(a.type==='talent')return train(a.branch);
  dispatch(a);
 });
 socket.on('disconnect',()=>{
  clients.delete(socket);chatCursors.delete(socket);
  for(let i=shots.length-1;i>=0;i--)if(shots[i].p===p)shots.splice(i,1);
  life.cancel(p);p.input={x:0,y:0};p.crouch=p.block=false;
  save();
 });
 save();
 return {classes,items:{...Object.fromEntries(equipmentItems.map(i=>[i.id,i.name])),...materials,...items,...products},zones};
};
}
