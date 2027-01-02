import {ores} from './miningConfig.js';
import equipment from './equipment.json' with {type:'json'};
import materials from './items.json' with {type:'json'};
import {catches} from './fishing.js';
import {calculateSellPrice,ranks,rarityOf} from './prices.js';

export const catalog=new Map(equipment.items.map(i=>[i.id,i]));
const goods=new Map([...materials,...ores].map(i=>[i.id,i]));
const types=['Silah','Zırh / Ekipman','Aksesuar','Alet','Tüketilebilir','Balık / Yiyecek','Malzeme','Görev / Diğer'];
const labels={attack:'Hasar',armor:'Savunma',maxHp:'Can',maxMana:'Mana',crit:'Kritik şansı',power:'Güç',vitality:'Can'};
export const slots={head:'Miğfer',helmet:'Miğfer',armor:'Zırh',chest:'Göğüslük',shoulders:'Omuzluk',necklace:'Kolye',weapon:'Ana silah',pants:'Pantolon',boots:'Ayakkabı',ring1:'Yüzük I',ring2:'Yüzük II',offhand:'Yan silah',earrings:'Küpe',seal:'Ruh mührü'};
import {forgeNames} from './kadim-forge.js';
const names={...forgeNames,healthPotion:'Can İksiri',manaPotion:'Mana İksiri',shard:'Mana Parçası',ore:'Vaditaşı',essence:'Öz Kristali',relic:'Kadim Mühür',lambMeat:'Kuzu Eti',lifeEssence:'Saf Yaşam Özü',grilledChop:'Kızarmış Pirzola',...Object.fromEntries(catches.map(([id,v])=>[id,v.name]))};
function category(id,slot,kind){
 if(['weapon','offhand'].includes(slot)||kind==='weapon')return 0;
 if(['ring1','ring2','necklace','earrings','seal'].includes(slot))return 2;
 if(slot||kind==='armor')return 1;
 if(kind==='tool')return 3;
 if(['sudak_fish','clam','grilledChop','lambMeat','travel_ration'].includes(id)||kind==='food')return 5;
 if(['healthPotion','manaPotion'].includes(id)||kind==='consumable')return 4;
 return (kind&&kind!=='camp')||['shard','essence','ore','relic','lifeEssence','seaweed'].includes(id)?6:7;
}
export function statsOf(item){
 if(item.stats)return item.stats;
 const up=item.slot==='seal'?item.up||0:0;
 return {power:(item.power||0)+3*up,vitality:(item.vitality||0)+5*up};
}
// A seal upgrade contributes the same damage and health as in valley.mjs.
export function calculateItemPower(item){
 if(Number.isFinite(item.itemPower))return item.itemPower;
 if(!item.slot)return null;
 const {attack=0,armor=0,power=0,vitality=0,maxHp=0,maxMana=0,crit=0}=statsOf(item);
 return Math.round(2*(attack+power)+armor+(vitality+maxHp+maxMana)/5+3*crit);
}
export function describe(id,gear){
 const base=gear||catalog.get(id)||goods.get(id)||{};
 const slot=gear?gear.slot||'seal':base.slot;
 const group=category(id,slot,base.category);
 const name=base.name||names[id]||base.label||'Bilinmeyen eşya';
 const rarity=rarityOf({...base,name});
 const price=calculateSellPrice({...base,id,name,slot,rarity});
 const item={...base,id,name,slot,group,type:types[group],rarity,rank:ranks.indexOf(rarity),price:Number.isFinite(price)&&price>0?price:null};
 return {...item,score:calculateItemPower(item)};
}
export function equippedFor(p,item,extra){
 if(!item.slot)return;
 if(!extra){
  const id=p.kit?.[item.slot];
  if(catalog.has(id))return describe(id);
 }else{
  const id=item.slot==='seal'?p.equipped:p.equipment?.[item.slot];
  const gear=p.gear.find(g=>g.id===id);
  if(gear)return describe(id,gear);
 }
}
export function compareStats(item,worn){
 const a=statsOf(item),b=worn?statsOf(worn):{};
 const rows=[],lost=[];
 for(const [key,label] of Object.entries(labels)){
  const value=a[key]||0,old=b[key]||0;
  if(!value&&!old)continue;
  const delta=worn?Number((value-old).toFixed(4)):0;
  const row={key,label,value,old,delta,change:delta>0?'gain':delta<0?'loss':''};
  rows.push(row);
  if(old&&!value)lost.push(row);
 }
 return {rows,lost};
}
export function validSort(s){
 return ['type','price','power'].includes(s?.by)&&['asc','desc'].includes(s.dir);
}
const byName=(a,b)=>a.name.localeCompare(b.name,'tr')||a.id.localeCompare(b.id,'tr');
function numeric(a,b,sign){
 if(a==null||b==null)return Number(a==null)-Number(b==null);
 return (a-b)*sign;
}
const order=['weapon','offhand','head','helmet','chest','armor','shoulders','pants','boots','necklace','earrings','ring1','ring2','seal'];
function subtype(i){
 const slot=i.slot||i.category;
 const index=order.indexOf(slot);
 return index===-1?order.length:index;
}
export const bagFilters=['gear','potion','material'];
export function bagKind(key){
 const id=key.slice(2);
 if(key.startsWith('g:')||catalog.has(id))return 'gear';
 return ['healthPotion','manaPotion','health_potion'].includes(id)?'potion':'material';
}
export function sortFor(p,filter){
 const specific=p.bagFilters?.[filter];
 if(bagFilters.includes(filter)&&validSort(specific))return specific;
 return validSort(p.bagSort)?p.bagSort:{by:'type',dir:'asc'};
}
export function compareItems(a,b,sort){
 const sign=sort.dir==='asc'?1:-1;
 const group=a.group-b.group,price=numeric(a.price,b.price,-1);
 if(sort.by==='type')return sign*(group||subtype(a)-subtype(b)||
  (a.category||'').localeCompare(b.category||'','tr')||b.rank-a.rank||
  numeric(a.score,b.score,-1)||price||byName(a,b));
 if(sort.by==='price')return numeric(a.price,b.price,sign)||group||subtype(a)-subtype(b)||byName(a,b);
 return numeric(a.score,b.score,sign)||group||price||byName(a,b);
}
// Quantities live in the existing ID -> count bag. Only the view is split for capped stacks.
export function stackLimit(id,definitions=goods){
 const item=definitions.get(id);
 const cap=item?.stackable===false?1:item?.maxStack;
 return Number.isSafeInteger(cap)&&cap>0?cap:Number.MAX_SAFE_INTEGER;
}
export function stacks(bag,definitions=goods){
 const rows=[];
 for(const [id,n] of Object.entries(bag)){
  if(!Number.isSafeInteger(n)||n<=0)continue;
  const limit=stackLimit(id,definitions);
  for(let left=n;left>0;left-=limit)rows.push({key:'i:'+id,qty:Math.min(left,limit)});
 }
 return rows;
}
export function emptySlots(count){
 return Math.max(45,Math.ceil(count/9)*9)-count;
}
export function bagLayout(p,worn){
 const entries=[];
 for(const g of p.gear)if(!worn(p,g))entries.push({key:'g:'+g.id,gear:g});
 entries.push(...stacks(p.bag));
 const sort=sortFor(p,'all');
 for(const e of entries)e.item=describe(e.key.slice(2),e.gear);
 entries.sort((a,b)=>compareItems(a.item,b.item,sort));
 // Filtered orders are permutations of only the matching positions.
 for(const filter of bagFilters){
  const rule=p.bagFilters?.[filter];
  if(!validSort(rule))continue;
  const indices=[];
  entries.forEach((e,i)=>{if(bagKind(e.key)===filter)indices.push(i)});
  const subset=indices.map(i=>entries[i]).sort((a,b)=>compareItems(a.item,b.item,rule));
  indices.forEach((index,i)=>entries[index]=subset[i]);
 }
 return entries.map(({key,qty},i)=>({key,qty,x:i%5,y:Math.floor(i/5),w:1,h:1}));
}
