import {equipItem} from './equipment.mjs';
import {service} from './coast.mjs';

export function settlement({world,save,definitions,statsFor,equipmentItems,classes,fitsBag,maxhp,map}){
 const timers=world.harvestTimers??={};
 const near=(p,v)=>Math.hypot(p.x-v.x,p.y-v.y)<=46;
 function bind(socket,profile,p){
  const fail=text=>socket.emit('game:error',text);
  const done=text=>{save();socket.emit('game:toast',text)};
  profile.attributes??={strength:5,dexterity:5,intelligence:5,focus:5,constitution:5};
  function refresh(){
   const extra=maxhp(p)-p.baseMax,hp=profile.hp;
   const stats=statsFor(profile);
   Object.assign(p,{attributes:profile.attributes,kit:profile.equipment,armor:stats.armor,crit:stats.crit,maxMana:stats.maxMana,
    baseMax:stats.maxHp,strengthBonus:stats.attack-definitions[p.cls].baseAttack,
    weapon:profile.equipment.weapon,offhand:profile.equipment.offhand,
    ranged:!!profile.equipment.weapon&&classes[p.cls].range>105,
    coastQuest:profile.coastQuest,coastCount:profile.coastCount});
   p.hp=Math.min(hp,stats.maxHp+extra);p.mana=Math.min(p.mana,p.maxMana);
  }
  refresh();
  function train(branch){
   if(!Object.hasOwn(profile.attributes,branch)||p.pointsSpent>=p.level-1)return;
   profile.attributes[branch]++;p.pointsSpent++;
   if(branch==='focus')p.focus=(p.focus||0)+1;
   refresh();done('Özellik geliştirildi.');
  }
  socket.on('equip_item',a=>{
   if(typeof a?.slot!=='string')return;
   const copy={...profile,inventory:{...p.bag},equipment:{...profile.equipment}};
   const result=equipItem(copy,a.slot,a.itemId,definitions,equipmentItems);
   if(!result.ok)return fail(result.error);
   if(!fitsBag(p,copy.inventory))return fail('Çanta dolu.');
   profile.equipment=copy.equipment;p.bag=copy.inventory;refresh();done('Donanım güncellendi.');
  });
  socket.on('resource:gather',id=>{
   const node=map.nodes.find(v=>v.id===id);
   if(!node||!near(p,node))return fail('Kaynağa yaklaş.');
   const now=Date.now();
   if(timers[id]>now||p.nextGather>now)return fail('Henüz hazır değil.');
   const attr=({green_wood:'constitution',herb:'intelligence',hemp_fiber:'intelligence',fish:'focus'})[node.item]||'strength';
   const count=node.amount+Math.floor((profile.attributes[attr]-5)/5)+(p.bag.iron_pickaxe&&node.item.endsWith('_ore')?1:0);
   const bag={...p.bag,[node.item]:(p.bag[node.item]||0)+count};
   if(!fitsBag(p,bag))return fail('Çanta dolu.');
   p.bag=bag;p.xp+=15;timers[id]=now+node.respawnMs;p.nextGather=now+700;
   if(profile.coastQuest)p.coastCount=profile.coastCount=Math.min(3,(profile.coastCount||0)+1);
   p.effect={kind:'gather',x:node.x,y:node.y,start:now,until:now+650};
   done('+'+count+' malzeme · +15 deneyim');
  });
  socket.on('interact_npc',a=>{
   const v=map.npcs.find(n=>n.id===a?.npcId);
   if(!v||!near(p,v))return fail('Köylüye yaklaş.');
   const result=service(profile,{...v,x:v.x/20,z:v.y/20},a.action,{x:p.x/20,z:p.y/20});
   if(result==='Dinlendin.'){p.hp=maxhp(p);p.mana=p.maxMana}
   refresh();done(result);
  });
  return train;
 }
 return {bind,timers};
}
