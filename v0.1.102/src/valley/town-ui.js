import equipment from '../../shared/equipment.json';
import map from '../../shared/settlement.json';
const $=id=>document.getElementById(id);
const labels={weapon:'Silah',offhand:'Sol el',head:'Başlık',chest:'Göğüslük',shoulders:'Omuzluk',pants:'Pantolon',boots:'Bot',ring1:'Yüzük I',ring2:'Yüzük II',necklace:'Kolye'};
let nearby,signature='';
export function townUI(data,meta,socket){
 const p=data.me,dist=v=>Math.hypot(p.x-v.x,p.y-v.y);
 nearby=[...map.npcs,...map.nodes].filter(v=>dist(v)<=46&&!(data.harvestTimers[v.id]>Date.now())).sort((a,b)=>dist(a)-dist(b))[0];
 const v=nearby;
 $('townHint').textContent=!v?'': '[G] '+(v.item?meta.items[v.item]+' topla':v.name+' · '+(v.id==='inn'?'Dinlen · 5 altın':v.id==='smith'?'Atölye':p.coastQuest?(p.coastCount>=3?'Görevi teslim et':'Üç kaynak topla'):'Sahil devriyesi'));
 const sig=JSON.stringify([p.kit,p.bag,p.cls,p.level]);
 if(sig===signature)return;
 signature=sig;
 $('kitStats').textContent='Saldırı '+(meta.classes[p.cls].damage+p.strengthBonus)+' · Zırh '+p.armor+' · Kritik %'+p.crit+' · Can '+p.maxHp+' · Mana '+p.maxMana;
 const rows=$('kitRows');rows.replaceChildren();
 function add(text,slot,itemId){
  const b=document.createElement('button');b.textContent=text;b.onclick=()=>socket.emit('equip_item',{slot,itemId});rows.append(b);
 }
 for(const [slot,id] of Object.entries(p.kit)){
  if(id)add(labels[slot]+' · '+meta.items[id]+'　×',slot,null);
  else {const empty=document.createElement('span');empty.textContent=labels[slot]+' · Boş';rows.append(empty)}
 }
 for(const item of equipment.items)if(p.bag[item.id])add('＋ Kuşan · '+item.name,item.slot,item.id);
 for(const item of ['health_potion','travel_ration'])if(p.bag[item]){
  const b=document.createElement('button');b.textContent='Kullan · '+meta.items[item];b.onclick=()=>socket.emit('valley_action',{type:'usePotion',item});rows.append(b);
 }
}
export function interact(socket,p,openPanel){
 if(!nearby)return;
 const npcId=nearby.id;
 if(nearby.item)return socket.emit('resource:gather',npcId);
 if(npcId==='smith')return openPanel('workbench');
 socket.emit('interact_npc',{npcId,action:npcId==='inn'?'rest':p.coastQuest?'quest-turnin':'quest-accept'});
}
