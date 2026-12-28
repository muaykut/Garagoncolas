import {keyLabel} from './keybinds.js';
import map from '../../shared/settlement.json';
import {trader} from './life-config.js';

const services=[
 ...map.npcs.map(n=>({...n,range:46,label:n.id==='inn'?'Dinlen · 5 altın':'Atölye'})),
 {...trader,id:'supply',label:'Satış ve onarım',range:70},
 {id:'storage',x:325,y:430,name:'Depocu',label:'Depo',range:70},
 {id:'shop',x:390,y:330,name:'Satıcı',label:'Dükkan',range:140}
];
export function closestService(p){
 let best=null,distance=Infinity;
 for(const npc of services){
  if(npc.id==='supply'&&!p.life.nearTrader||npc.id==='shop'&&!p.nearMerchant||npc.id==='storage'&&!p.nearStorage)continue;
  const d=Math.hypot(p.x-npc.x,p.y-npc.y);
  if(d<=npc.range&&d<distance){best=npc;distance=d}
 }
 return best;
}
export function townUI(data){
 const npc=closestService(data.me);
 const hint=document.getElementById('townHint');
 const text=npc?'['+keyLabel('g')+'] '+npc.name+' · '+npc.label:'';
 if(hint.textContent!==text)hint.textContent=text;
}
export function interact(socket,p,openPanel,openService){
 const npc=closestService(p);
 if(!npc)return;
 if(npc.id==='smith')return openPanel('workbench');
 if(npc.id==='inn')return socket.emit('interact_npc',{npcId:'inn',action:'rest'});
 openService(npc.id);
}
