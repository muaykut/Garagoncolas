import {keyLabel} from './keybinds.js';
import map from '../../shared/settlement.json';
const $=id=>document.getElementById(id);
let nearby;
export function townUI(data,meta,socket){
 const p=data.me,dist=v=>Math.hypot(p.x-v.x,p.y-v.y);
 nearby=map.npcs.filter(v=>dist(v)<=46).sort((a,b)=>dist(a)-dist(b))[0];
 const v=nearby;
 $('townHint').textContent=v?'['+keyLabel('g')+'] '+v.name+' · '+(v.id==='inn'?'Dinlen · 5 altın':'Atölye'):'';
}
export function interact(socket,p,openPanel){
 if(!nearby)return;
 const npcId=nearby.id;
 if(npcId==='smith')return openPanel('workbench');
 socket.emit('interact_npc',{npcId,action:'rest'});
}
