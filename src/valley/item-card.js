import {describe,equippedFor,compareStats,slots,sortFor} from '../../shared/inventory.js';
import {kitIcon} from './kit.js';

const number=new Intl.NumberFormat('tr-TR',{maximumFractionDigits:3});
const fmt=value=>number.format(value);
const escape=text=>String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const effects={
 healthPotion:'65 can yeniler.',health_potion:'65 can yeniler.',manaPotion:'45 mana yeniler.',
 travel_ration:'65 can yeniler.',grilledChop:'10 dakika boyunca hasarı %15 artırır.',
 shard:'Ruh Mührü geliştirmesinde kullanılır. Canavarlardan ve başarılı yaşam becerisi işlemlerinden nadiren çıkar.',lambMeat:'Kızarmış pirzola hazırlamak için kullanılır.',
 rawhide:'Kuzu kesiminden elde edilen ham post.',green_wood:'Ağaç keserek elde edilen odun.',
 seaweed:'Balık tutarken oltaya takılan yosun.',clam:'Kıyıda avlanan kabuklu deniz canlısı.',
 sudak_fish:'Olta ile yakalanan bir balık.',lifeEssence:'Kasaplık ve odunculuk sırasında bulunabilen değerli bir öz.'
};
function delta(value,percent=false){
 if(!value)return '';
 return '<em class="'+(value>0?'gain':'loss')+'">('+(value>0?'+':'-')+(percent?'%':'')+fmt(Math.abs(value))+')</em>';
}
export function cardHTML(item,qty,icon,comparison,worn,left=false){
 const {rows,lost}=comparison;
 const kind=item.slot?'Ekipman ('+slots[item.slot]+')':item.type;
 const title=item.name+(item.up?' +'+item.up:'');
 const description=item.description||effects[item.id]||(item.slot?slots[item.slot]+' yuvasına takılır.':item.price?'Erzakçı Selim’e satılabilir.':item.group===6?'Üretim malzemesi.':'Çantada taşınır.');
 const price=item.price?'Birim Fiyat: '+fmt(item.price)+' Altın'+(qty>1?'<br>Toplam: '+fmt(item.price*qty)+' Altın':''):'Satılamaz';
 const stats=rows.map(row=>{
  const v=left?row.old:row.value,percent=row.key==='crit';
  return '<div><span>'+row.label+'</span><b>'+(v?(percent?'%':'')+fmt(v):'—')+
    (left?'':delta(row.delta,percent))+'</b></div>';
 }).join('');
 const losses=!left&&lost.length?'<section class="loss">Kuşanıldığında Kaybedilecek Özellikler:<br>'+
  lost.map(r=>r.label+' '+(r.key==='crit'?'%':'')+fmt(r.old)).join(' · ')+'</section>':'';
 return '<article class="relic rank'+item.rank+'"><header><strong>'+(left?'Takılı Eşya':'Envanter')+'</strong><span>'+kind+'</span></header>'+
  '<div class="relic-title">'+icon+'<div><h3>'+escape(title)+'</h3>'+item.rarity+(qty>1?' · '+fmt(qty)+' adet':'')+'</div></div>'+
  (item.slot?'<div class="relic-score">Eşya Gücü: '+fmt(item.score)+(worn?delta(item.score-worn.score):'')+'</div>':'')+
  (stats?'<section class="relic-stats">'+stats+'</section>':'')+losses+
  (item.buffs?.length?'<section>'+item.buffs.map(escape).join(' · ')+'</section>':'')+
  '<section>Açıklama: '+escape(description)+'</section><footer>'+price+'</footer></article>';
}

let tip,owner;
export function hideCard(){
 owner?.removeAttribute('aria-describedby');
 owner=null;
 if(tip)tip.hidden=true;
}
function show(button,info,p){
 const item=describe(info.gear?.id||info.item,info.gear);
 const worn=equippedFor(p,item,!!info.gear);
 const comparison=compareStats(item,worn);
 if(!tip){
  tip=document.createElement('div');tip.id='itemCards';tip.setAttribute('role','tooltip');
  document.body.append(tip);
  window.addEventListener('resize',hideCard);
  window.addEventListener('blur',hideCard);
  document.addEventListener('scroll',e=>{if(e.target!==tip)hideCard()},true);
 }
 hideCard();owner=button;owner.setAttribute('aria-describedby',tip.id);
 tip.innerHTML=(worn?cardHTML(worn,1,kitIcon(worn.slot,worn.id),comparison,null,true)+'<i>»</i>':'')+
  cardHTML(item,info.qty||1,button.querySelector('svg')?.outerHTML||'',comparison,worn);
 tip.classList.toggle('pair',!!worn);
 tip.hidden=false;tip.scrollTop=0;
 const rect=button.getBoundingClientRect(),w=tip.offsetWidth,h=tip.offsetHeight;
 const left=rect.left>=w+16?rect.left-w-10:rect.right+10;
 const top=rect.top+Math.min(20,rect.height/2)-h/2;
 tip.style.left=Math.max(6,Math.min(innerWidth-w-6,left))+'px';
 tip.style.top=Math.max(6,Math.min(innerHeight-h-6,top))+'px';
}
export function bindCard(button,info,p){
 const open=()=>show(button,info,p);
 const close=()=>{if(owner===button)hideCard()};
 button.onpointerenter=open;button.onfocus=open;
 button.onpointerleave=close;button.onblur=close;button.onpointerdown=close;button.addEventListener('click',close);
 button.addEventListener('wheel',e=>{
  if(owner===button&&tip.scrollHeight>tip.clientHeight){
   e.preventDefault();tip.scrollTop+=e.deltaY;
  }
 },{passive:false});
}
export function sortControls(send){
 const order=document.getElementById('bagOrder'),direction=document.getElementById('bagDirection');
 let dir='asc',previous='',filter='all';
 function change(next){
  dir=next;direction.textContent=dir==='asc'?'↑ Artan':'↓ Azalan';
 }
 function sortInventory(sortBy,sortDirection){
  change(sortDirection);
  send('sortBag',{sortBy,sortDirection,filter});
 }
 order.onchange=()=>{sortInventory(order.value,dir);order.blur()};
 direction.onclick=()=>sortInventory(order.value,dir==='asc'?'desc':'asc');
 document.getElementById('sortBag').onclick=()=>sortInventory(order.value,dir);
 return (p,tab='all')=>{
  const sort=sortFor(p,tab);
  const key=[p.id,tab,sort.by,sort.dir].join('|');
  if(key===previous)return;
  previous=key;filter=tab;order.value=sort.by;change(sort.dir);
 };
}
