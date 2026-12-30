import {lootConfig,lootDistance,nearestLoot} from '../../shared/loot.js';
import {describe} from '../../shared/inventory.js';
import {itemArt,itemInfo} from './inventory-grid.js';
import {bindCard,hideCard} from './item-card.js';
import {closestService} from './town-ui.js';
import {keyLabel} from './keybinds.js';
import {playDrop} from './loot-effects.js';
import './loot.css';

const $=id=>document.getElementById(id);
const fmt=n=>n.toLocaleString('tr-TR');
export function lootUI(socket,release,resume){
 const panel=$('lootWindow'),list=$('lootEntries'),hint=$('lootHint');
 let nextExpiry=Infinity;
 let target,current,signature='',pending,seen=new Set();
 function close(restore=true){
  pending=null;target=null;hint.hidden=true;
  if(!current)return;
  current=null;signature='';panel.hidden=true;list.replaceChildren();hideCard();
  if(restore)resume();
 }
 $('lootClose').onclick=()=>close();
 function takeAll(){
  if(!current||panel.hidden||$('lootAll').disabled)return;
  socket.emit('loot_take_all',{dropId:current});
 }
 $('lootAll').onclick=takeAll;
 socket.on('loot_opened',({dropId})=>{
  if(dropId!==pending)return;
  pending=null;current=dropId;hint.hidden=true;release();
 });
 function row(d,entry,p){
  const button=document.createElement('button');
  button.type='button';
  if(entry){
   const {gear,itemId,quantity}=entry;
   const item=describe(itemId,gear);
   const info=gear?{gear,icon:item.slot}:{...itemInfo('i:'+itemId,p),qty:quantity};
   button.innerHTML=itemArt(info)+'<span><b></b><small></small></span><strong>Al</strong>';
   button.querySelector('b').textContent=item.name+(item.up?' +'+item.up:'')+' ×'+fmt(quantity);
   button.style.setProperty('--quality',lootConfig.profiles[item.rank].color);
   button.querySelector('small').textContent=item.rarity+' · '+(item.price?'Birim Fiyat: '+fmt(item.price)+' Altın':'Satılamaz');
   bindCard(button,info,p);
  }else{
   button.innerHTML='<i>◈</i><span><b>'+fmt(d.gold)+' Altın</b></span><strong>Al</strong>';
  }
  button.onclick=()=>socket.emit('loot_take_item',{dropId:d.dropId,entryId:entry?.entryId??d.goldEntryId});
  list.append(button);
 }
 function update(data,audio,blocked){
  const drops=data.drops||[],p=data.me;
  nextExpiry=Infinity;
  for(const d of drops){
   nextExpiry=Math.min(nextExpiry,d.expiresAt);
   if(!seen.has(d.dropId)&&data.serverNow-d.createdAt<1200)playDrop(audio,d.rank);
  }
  if(pending&&!drops.some(d=>d.dropId===pending))pending=null;
  seen=new Set(drops.map(d=>d.dropId));
  target=blocked?null:nearestLoot(data);
  const npc=closestService(p);
  if(target&&npc&&lootDistance(p,target)*20>Math.hypot(p.x-npc.x,p.y-npc.y))target=null;
  hint.hidden=!target||!!current;
  if(!hint.hidden){
   const profile=lootConfig.profiles[target.rank];
   hint.classList.toggle('secondary',p.life?.gatherDistance<lootDistance(p,target));
   hint.style.color=profile.color;
   hint.textContent='['+keyLabel('g')+'] Ganimeti Aç'+(target.rank>=4?' · '+profile.name:'');
  }
  if(!current)return;
  const d=drops.find(x=>x.dropId===current);
  if(p.hp<=0||!d?.items||!d.available||lootDistance(p,d)>lootConfig.lootCloseRange)return close();
  panel.hidden=false;
  $('lootTime').textContent=Math.max(0,Math.ceil((d.expiresAt-data.serverNow)/1000))+' sn';
  const distant=lootDistance(p,d)>lootConfig.lootInteractRange;
  $('lootRange').hidden=!distant;
  $('lootAll').disabled=distant;
  $('lootAll').textContent='Tümünü Al ['+keyLabel('g')+']';
  const key=JSON.stringify([d.dropId,d.items,d.gold,p.equipped,p.equipment,p.kit,distant]);
  if(signature===key)return;
  signature=key;hideCard();list.replaceChildren();
  $('lootSource').textContent=d.monsterType;
  if(d.gold)row(d,null,p);
  for(const entry of d.items)row(d,entry,p);
  for(const button of list.children)button.disabled=distant;
 }
 // Expire against the last server timestamp even when the next packet is late.
 function expire(data,now,effects,blocked){
  if(now<nextExpiry||!data?.drops)return;
  const drops=data.drops;
  let kept=0;
  for(const d of drops)if(d.expiresAt>now)drops[kept++]=d;
  drops.length=kept;
  effects.sync(drops);
  update({me:data.me,drops,serverNow:now},null,blocked);
 }
 return {update,close,takeAll,expire,get open(){return !!current},
  interact(){
   if(!target||hint.hidden)return false;
   pending=target.dropId;socket.emit('loot_open',{dropId:pending});return true;
  }
 };
}
