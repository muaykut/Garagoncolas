import {ores} from '../../shared/miningConfig.js';
import {lootConfig} from '../../shared/loot.js';
const mineral=id=>ores.find(o=>o.id===id);
import {confirmSale} from '../../shared/prices.js';
import {emptySlots,bagKind,describe,catalog} from '../../shared/inventory.js';
import {kitIcon} from './kit.js';
import {craftIcon} from './workshop.js';
import {bindCard,hideCard} from './item-card.js';

export const potionNames={healthPotion:'Can İksiri',manaPotion:'Mana İksiri',health_potion:'Can İksiri',travel_ration:'Sahil Azığı'};
export function itemInfo(key,p,storage=false){
 let bag=storage?p.storage?.bag:p.bag,gear=storage?p.storage?.gear:p.gear;
 if(key.startsWith('g:')){let g=gear?.find(g=>g.id===key.slice(2));if(g)return {name:g.name,icon:g.slot||'seal',gear:g,desc:'Güç +'+g.power+' · Can +'+g.vitality+' · +'+g.up}}
 let k=key.slice(2);return {kit:catalog.get(k),name:catalog.get(k)?.name||potionNames[k]||describe(k).name,icon:k==='lambMeat'?'meat':k==='manaPotion'?'manaPotion':k.includes('Potion')?'potion':'crystal',qty:bag?.[k]||0,item:k};
}
export function itemIcon(id){return '<svg class="itemicon" aria-hidden="true"><use href="#'+
 (['potion','manaPotion','crystal','seal','armor','helmet','boots','necklace','earrings'].includes(id)?'art-':'i-')+id+'"/></svg>'}
export function itemArt(info){
 const ore=mineral(info.item);
 if(ore){
  const color=ore.id==='copper_ore'?'#d68350':ore.id==='rough_stone'?'#b9ad97':lootConfig.profiles.find(r=>r.name===ore.rarity).color;
  return '<svg class="itemicon" viewBox="0 0 40 40"><path fill="#544e4b" stroke="#af9784" d="M3 28L10 15 24 11 36 23 32 34 12 35Z"/><path fill="'+color+'" d="M10 24L14 12 20 6 25 13 21 28 28 17 34 16 30 29 19 33Z"/><path fill="#fff8" d="M14 12L20 6 17 22Z M28 17L34 16 27 23Z"/></svg>';
 }
 return info.kit?kitIcon(info.kit.slot,info.item):craftIcon(info.item)||itemIcon(info.icon);
}
export function renderGrid(el,p,storage,onSelect,inventoryFilter){
 hideCard();el.replaceChildren();
 const compact=el.id==='bagGrid';
 let entries=(storage?p.storageLayout:p.inventoryLayout)||[];
 if(compact){
  if(inventoryFilter!=='all')entries=entries.filter(e=>bagKind(e.key)===inventoryFilter);
  document.getElementById('bagCount').textContent=entries.length+' dolu yuva';
 }
 if(!compact)el.style.setProperty('--rows',storage?18:Math.max(9,Math.ceil(entries.length/5)));
 for(const e of entries){
  let info=itemInfo(e.key,p,storage),b=document.createElement('button');b.className='griditem';
  if(!compact){b.style.gridColumn=(e.x+1)+' / span '+e.w;b.style.gridRow=(e.y+1)+' / span '+e.h}
  b.dataset.kind=bagKind(e.key);b.dataset.key=e.key;b.dataset.item=info.item||'';
  if(e.qty)info.qty=e.qty;
  const ore=mineral(info.item);
  if(ore)b.style.borderColor=lootConfig.profiles.find(r=>r.name===ore.rarity).color;
  b.setAttribute('aria-label',info.name+(info.qty>1?' × '+info.qty:''));
  b.innerHTML=itemArt(info);
  bindCard(b,info,p);
  if(info.qty>1){let n=document.createElement('small');n.textContent=info.qty;b.append(n)}
  b.draggable=true;b.ondragstart=ev=>ev.dataTransfer.setData('text/plain',e.key);
  b.onclick=()=>{if(compact){el.querySelector('.picked')?.classList.remove('picked');b.classList.add('picked')}onSelect(e.key,info)};el.append(b);
 }
 if(compact)for(let i=emptySlots(entries.length);i>0;i--){
  let empty=document.createElement('span');empty.className='empty-cell';empty.setAttribute('aria-hidden','true');el.append(empty);
 }
}

export function bindFilters(onChange){
 const tabs=document.querySelectorAll('[data-filter]');
 for(const b of tabs)b.onclick=()=>{
  for(const x of tabs)x.classList.toggle('active',x===b);
  onChange(b.dataset.filter);
  document.getElementById('bagGrid').scrollTop=0;
 };
}

const fmt=n=>n.toLocaleString('tr-TR');
let lastSale=-Infinity;
export function drawSales(p,send){
 const list=document.getElementById('saleList'),dialog=document.getElementById('saleDialog');
 hideCard();
 dialog.onclose=null;
 if(dialog.open)dialog.close();
 list.replaceChildren();
 for(const {key,slotIndex,qty=1} of p.inventoryLayout){
  const info=itemInfo(key,p),item=describe(key.slice(2),info.gear);
  const row=document.createElement('div');
  const label=item.name+(item.up?' +'+item.up:'');
  row.innerHTML=(info.kit?kitIcon(item.slot,item.id):craftIcon(info.item)||itemIcon(info.icon))+'<span><b></b><small></small></span>';
  row.querySelector('b').textContent=label+(qty>1?' ×'+fmt(qty):'');
  row.querySelector('small').textContent=item.price?'Birim Fiyat: '+fmt(item.price)+' Altın':item.locked?'Kilitli · Satılamaz':'Satılamaz';
  bindCard(row,info,p);
  if(item.price)for(const quantity of qty>1?[1,qty]:[1]){
   const button=document.createElement('button'),total=item.price*quantity;
   button.textContent=quantity===1?'1 Adet Sat':'Tüm Yığını Sat · '+fmt(total)+' Altın';
   function sell(){
    if(!row.isConnected||button.disabled||performance.now()-lastSale<450)return;
    lastSale=performance.now();
    for(const b of row.querySelectorAll('button'))b.disabled=true;
    send('sellLife',{slotIndex,quantity});
    setTimeout(()=>{if(row.isConnected)for(const b of row.querySelectorAll('button'))b.disabled=false},1100);
   }
   button.onclick=e=>{
    if(e.detail>1||performance.now()-lastSale<450)return;
    hideCard();
    if(!confirmSale(item,quantity))return sell();
    document.getElementById('saleQuestion').textContent=label+' eşyasını '+fmt(total)+' Altın karşılığında satmak istiyor musun?';
    dialog.returnValue='';
    dialog.onclose=()=>{if(dialog.returnValue==='sell')sell()};
    dialog.showModal();
   };
   row.append(button);
  }
  list.append(row);
 }
 if(!list.children.length)list.textContent='Envanterin boş.';
}
