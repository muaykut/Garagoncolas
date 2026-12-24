import map from '../../shared/settlement.json';
const $=id=>document.getElementById(id);
let nearby;
export function townUI(data,meta,socket){
 const p=data.me,dist=v=>Math.hypot(p.x-v.x,p.y-v.y);
 nearby=[...map.npcs,...map.nodes].filter(v=>dist(v)<=46&&!(data.harvestTimers[v.id]>Date.now())).sort((a,b)=>dist(a)-dist(b))[0];
 const v=nearby;
 $('townHint').textContent=!v?'': '[G] '+(v.item?meta.items[v.item]+' topla':v.name+' · '+(v.id==='inn'?'Dinlen · 5 altın':v.id==='smith'?'Atölye':p.coastQuest?(p.coastCount>=3?'Görevi teslim et':'Üç kaynak topla'):'Sahil devriyesi'));
}
export function interact(socket,p,openPanel){
 if(!nearby)return;
 const npcId=nearby.id;
 if(nearby.item)return socket.emit('resource:gather',npcId);
 if(npcId==='smith')return openPanel('workbench');
 socket.emit('interact_npc',{npcId,action:npcId==='inn'?'rest':p.coastQuest?'quest-turnin':'quest-accept'});
}
