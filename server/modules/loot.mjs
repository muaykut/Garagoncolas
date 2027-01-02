import {randomUUID} from 'node:crypto';
import {monsterSlots,lootConfig,lootDistance,lootRank} from '../../shared/loot.js';
import {describe} from '../../shared/inventory.js';
import {pos} from '../../src/valley/world-geometry.js';

function permittedDrop({gear,itemId,quantity}){
 if(itemId==='shard')return gear==null&&quantity===1;
 return quantity===1&&typeof itemId==='string'&&gear?.id===itemId&&monsterSlots.includes(gear.slot);
}

export function createLoot(world,layout,save,config=lootConfig){
 const drops=world.groundLoot??=[];
 const lifetime=config.lootLifetimeSec*1000,loadedAt=Date.now();
 let nextExpiry=Infinity;
 // Older saves may still contain materials in unclaimed monster drops.
 for(const d of [...drops]){
  if(!Number.isFinite(d.createdAt))d.createdAt=loadedAt;
  d.expiresAt=Math.min(Number.isFinite(d.expiresAt)?d.expiresAt:Infinity,d.createdAt+lifetime);
  d.items=d.items.filter(permittedDrop);
  d.rank=lootRank(d.items);
  if(!d.gold&&!d.items.length)drops.splice(drops.indexOf(d),1);
 }
 const sessions=new Map();
 function remove(d){
  drops.splice(drops.indexOf(d),1);
  for(const [socket,id] of sessions)if(id===d.dropId)sessions.delete(socket);
 }
 function prune(now){
  if(now<nextExpiry&&drops.length<=config.maxActiveDrops)return;
  for(let i=drops.length-1;i>=0;i--)if(drops[i].expiresAt<=now)remove(drops[i]);
  while(drops.length>config.maxActiveDrops){
   remove(drops.reduce((a,b)=>a.rank<b.rank||a.rank===b.rank&&a.createdAt<=b.createdAt?a:b));
  }
  nextExpiry=Infinity;
  for(const d of drops)nextExpiry=Math.min(nextExpiry,d.expiresAt);
 }
 nextExpiry=loadedAt;
 prune(loadedAt);
 function spawn(m,p,entries,gold,now){
  if(m.kind==='lamb'||(!entries.length&&!gold))return;
  const items=entries.filter(permittedDrop).map(({itemId,gear,quantity})=>({
   entryId:randomUUID(),itemId,gear,quantity,rarity:describe(itemId,gear).rarity
  }));
  if(!items.length&&!gold)return;
  const rank=lootRank(items);
  const d={dropId:randomUUID(),position:{x:m.x,y:m.y,height:pos(m.x,m.y)[1]},zone:m.z,
   monsterType:m.name,items,gold,goldEntryId:randomUUID(),rank,ownerId:p.id,
   createdAt:now,ownerLockUntil:now+config.ownerLockSec*1000,
   expiresAt:now+lifetime};
  nextExpiry=Math.min(nextExpiry,d.expiresAt);
  drops.push(d);prune(now);
  return d;
 }
 const allowed=(p,d,now)=>p.id===d.ownerId||now>=d.ownerLockUntil;
 function nearby(socket,p,now){
  const result=[];
  for(const d of drops){
   if(d.zone!==p.zone||d.expiresAt<=now||lootDistance(p,d)>config.viewRange)continue;
   const {dropId,position,rank,createdAt,expiresAt}=d;
   const info={dropId,position,rank,createdAt,expiresAt,available:allowed(p,d,now)};
   if(sessions.get(socket)===dropId&&lootDistance(p,d)<=config.lootCloseRange){
    Object.assign(info,{items:d.items,gold:d.gold,goldEntryId:d.goldEntryId,monsterType:d.monsterType});
   }
   result.push(info);
  }
  if(sessions.has(socket)&&!result.some(d=>d.items))sessions.delete(socket);
  return result;
 }
 function bind(socket,p){
  socket.on('disconnect',()=>sessions.delete(socket));
  for(const event of ['loot_open','loot_take_item','loot_take_all'])socket.on(event,async a=>{
   const fail=message=>socket.emit('game:error',message);
   const single=event==='loot_take_item';
   if(!a||typeof a.dropId!=='string'||(single&&typeof a.entryId!=='string')||
     Object.keys(a).length!==(single?2:1))return fail('Geçersiz ganimet isteği.');
   const now=Date.now(),d=drops.find(x=>x.dropId===a.dropId);
   if(!d||now>=d.expiresAt)return fail('Ganimet artık burada değil.');
   if(!allowed(p,d,now))return fail('Bu ganimet henüz başka bir oyuncuya ait.');
   if(p.hp<=0||p.zone!==d.zone||!(lootDistance(p,d)<=config.lootInteractRange+config.tolerance))
    return fail('Ganimete biraz daha yaklaş.');
   if(event==='loot_open'){
    sessions.set(socket,d.dropId);
    socket.emit('loot_opened',{dropId:d.dropId});
    return;
   }
   if(sessions.get(socket)!==d.dropId)return fail('Önce ganimeti aç.');
   const matches=id=>!single||a.entryId===id;
   let changed=false,full=false;
   // Mutate both sides synchronously before any save or socket notification.
   if(d.gold&&matches(d.goldEntryId)&&Number.isSafeInteger(p.gold+d.gold)){
    p.gold+=d.gold;d.gold=0;changed=true;
   }
   for(const entry of [...d.items]){
    if(!matches(entry.entryId))continue;
    if(entry.itemId==='shard'){
     const count=p.bag.shard??0;
     if(!Number.isSafeInteger(count+1)||count<0||(!count&&layout(p).length>=config.bagSlots)){full=true;continue}
     p.bag.shard=count+1;
    }else{
     if(layout(p).length>=config.bagSlots){full=true;continue}
     if(p.gear.some(g=>g.id===entry.gear.id))continue;
     p.gear.push(entry.gear);
    }
    d.items.splice(d.items.indexOf(entry),1);
    changed=true;
   }
   if(changed){
    d.rank=lootRank(d.items);
    if(!d.items.length&&!d.gold)remove(d);
    try{await save({immediate:true})}catch{return fail('Ganimet kaydı yeniden denenecek.')}
   }
   if(full)return fail('Envanterde yer yok, bazı eşyalar yerde kaldı.');
   if(!changed)return fail('Bu ganimet zaten alındı.');
   socket.emit('game:toast',single?'Ganimet alındı.':'Tüm ganimet alındı.');
  });
 }
 return {spawn,prune,nearby,bind};
}
