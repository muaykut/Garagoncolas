import {keyLabel} from './keybinds.js';
import map from '../../shared/settlement.json';
const $=id=>document.getElementById(id);
let nearby;
export function townUI(data,meta,socket){
 const p=data.me;
 let best=46*46,closest;
 for(let i=0;i<map.npcs.length;i++){
  const npc=map.npcs[i],dx=p.x-npc.x,dy=p.y-npc.y,d=dx*dx+dy*dy;
  if(d<best||(!closest&&d===best)){best=d;closest=npc}
 }
 nearby=closest;
 const v=nearby;
 const hint=$('townHint'),text=v?'['+keyLabel('g')+'] '+v.name+' · '+(v.id==='inn'?'Dinlen · 5 altın':'Atölye'):'';
 if(hint.textContent!==text)hint.textContent=text;
}
export function interact(socket,p,openPanel){
 if(!nearby)return;
 const npcId=nearby.id;
 if(npcId==='smith')return openPanel('workbench');
 socket.emit('interact_npc',{npcId,action:'rest'});
}
