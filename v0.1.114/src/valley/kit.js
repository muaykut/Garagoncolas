import {keyLabel} from './keybinds.js';
import equipment from '../../shared/equipment.json';
const $=id=>document.getElementById(id);
export const catalog=new Map(equipment.items.map(item=>[item.id,item]));
const main={head:'Kask',chest:'Zırh',shoulders:'Omuzluk',necklace:'Kolye',weapon:'Ana silah',pants:'Pantolon',boots:'Ayakkabı',ring1:'Yüzük I',ring2:'Yüzük II',offhand:'Yan silah'};
const valley={helmet:'Kask',armor:'Zırh',boots:'Ayakkabı',necklace:'Kolye',earrings:'Küpe',seal:'Ruh mührü'};
const paths={
 ring:'M14 7 22 2 30 7 26 13H18Z M15 10C-3 19 6 42 22 42S47 19 29 10L26 15C38 21 32 36 22 36S6 21 18 15Z',
 pants:'M10 4H34L37 40H25L22 18 19 40H7Z M10 10H34',
 shoulders:'M4 16Q22 -5 40 16L35 30 23 25 12 33 4 24Z M6 19 18 21 26 16 38 20',
 staff:'M6 39 28 14 31 17 9 42Z M26 14 28 5 41 2 39 15 31 18Z M29 13 39 4',
 bow:'M5 6Q40 1 40 40L35 35Q31 12 9 10Z M5 6 40 40 M8 36 35 9 28 11 33 16 35 9',
 shield:'M5 8 22 2 39 8Q40 32 22 42Q4 32 5 8Z M22 3V41M6 14H38',
 hammer:'M5 37 28 12 32 16 10 41Z M17 9 25 1 43 19 35 27Z'
};
export function kitIcon(slot,id){
 const kind=/staff|spear|musket/.test(id)?'staff':/bow/.test(id)?'bow':/hammer|axe/.test(id)?'hammer':/shield/.test(id)?'shield':slot.startsWith('ring')?'ring':slot;
 const art={head:'helmet',chest:'armor',weapon:'sword',offhand:/focus|orb/.test(id)?'crystal':'sword'}[slot]||slot;
 return paths[kind]?'<svg class="itemicon" viewBox="0 0 44 44"><path stroke="#e3c694" stroke-width="1.5" fill="#84745b" d="'+paths[kind]+'"/></svg>':'<svg class="itemicon"><use href="#art-'+art+'"/></svg>';
}
let latest;
let extra=false,selected='weapon',signature='',statsKey='';
export function focusSlot(slot,isExtra=false){
 extra=isExtra;selected=slot;signature='';
}
function stat(list,name,value){
 const row=document.createElement('div'),k=document.createElement('dt'),v=document.createElement('dd');
 k.textContent=name;v.textContent=value;row.append(k,v);list.append(row);
}
export function drawKit(p,meta,send,openBag){
 latest=p;
 const labels=extra?valley:main;
 const stats=$('kitStats'),power=meta.classes[p.cls].damage+p.strengthBonus;
 const state=[p.id,p.level,p.hp,p.maxHp,p.stamina,p.mana,p.maxMana,p.gold,p.armor,p.crit,p.block,p.crouch,power].join('|');
 if(statsKey!==state){
  statsKey=state;stats.replaceChildren();

  stat(stats,'♥  Can',Math.ceil(p.hp)+' / '+p.maxHp);
  stat(stats,'ϟ  Kondisyon',Math.ceil(p.stamina??100)+' / 100');
  stat(stats,'⚔  Hasar',power);stat(stats,'◇  Zırh',p.armor);
  stat(stats,'✧  Kritik şans','%'+p.crit);stat(stats,'➤  Hız',p.crouch?40:p.block?60:100);
  $('kitHp').style.setProperty('--fill',100*p.hp/p.maxHp+'%');
  $('kitMp').style.setProperty('--fill',100*p.mana/p.maxMana+'%');
  $('kitCoins').textContent=p.gold+' ◉     ·     Esc  Kapat';
 }
 const key=JSON.stringify([p.id,p.kit,p.equipment,p.gear,p.equipped,extra,selected]);
 if(signature===key)return;
 signature=key;
 const rows=$('kitRows'),card=$('kitDetail'),toggle=$('kitSwitch');
 toggle.textContent=extra?'Sınıf ekipmanı':'Vadi ekipmanı';
 toggle.onclick=()=>{focusSlot(extra?'weapon':'seal',!extra);drawKit(latest,meta,send,openBag)};
 rows.replaceChildren();rows.classList.toggle('secondary',extra);
 const slots=Object.keys(labels);
 for(const [i,slot] of slots.entries()){
  const id=extra?(slot==='seal'?p.equipped:p.equipment[slot]):p.kit[slot];
  const item=extra?p.gear.find(g=>g.id===id):catalog.get(id);
  const title=item?item.name+(extra?' +'+item.up:''):'Boş';
  const b=document.createElement('button');
  b.className='mount '+(i<slots.length/2?'left':'right')+(item?' occupied':'')+(slot===selected?' chosen':'');
  b.dataset.slot=slot;b.dataset.id=id||'';
  b.innerHTML='<i>'+kitIcon(slot,id)+'</i><span><b>'+labels[slot]+'</b><small></small></span>';
  b.querySelector('small').textContent=title;b.title=title;
  b.onclick=()=>{selected=slot;drawKit(latest,meta,send,openBag)};
  rows.append(b);
  if(slot!==selected)continue;
  card.innerHTML='<div class="large-art">'+kitIcon(slot,id)+'</div><h2></h2><p></p><dl></dl><p></p><button id="kitAction"></button>';
  card.querySelector('h2').textContent=title;
  card.querySelector('p').textContent=labels[slot]+(item?' · '+(item.rarity||'Takılı'):'');
  const list=card.querySelector('dl');
  if(item){
   const values=extra?{power:item.power,vitality:item.vitality}:item.stats;
   for(const [attr,label] of Object.entries({attack:'Hasar',armor:'Zırh',maxHp:'Can',maxMana:'Mana',crit:'Kritik',power:'Güç',vitality:'Can'})){
    if(values[attr])stat(list,label,'+'+values[attr]);
   }
   card.querySelectorAll('p')[1].textContent=item.buffs?.join(' · ')||'';
  }
  const button=$('kitAction');
  button.textContent=item?'Çıkar   ['+keyLabel('f')+']':'Ekipmanları filtrele';
  button.onclick=()=>item?send(extra,slot,id):openBag();
 }
}