import {ores} from './miningConfig.js';
import {catches} from './fishing.js';
export const prices={...Object.fromEntries(ores.map(o=>[o.id,o.sellPrice])),...Object.fromEntries(catches.filter(([,v])=>v.sellPrice).map(([k,v])=>[k,v.sellPrice])),rawhide:8,lambMeat:12,lifeEssence:95,green_wood:6,grilledChop:32};

export const economy={
 baseNadirArmorPrice:40,
 starterItemsSellable:false,
 confirmSellThreshold:100,
 rarityMultipliers:{'Sıradan':.25,'Seçkin':.5,'Nadir':1,'Destansı':2,'Efsanevi':3.5,'Kadim':6},
 slotMultipliers:{
  boots:.6,helmet:.7,head:.7,earrings:.8,necklace:.9,armor:1,chest:1,seal:1.2,
  weapon:1.1,offhand:.75,shoulders:.8,pants:.85,ring1:.75,ring2:.75
 }
};
export const ranks=Object.keys(economy.rarityMultipliers);
export function rarityOf(item){
 const label=item.rarity||item.name?.split(' ')[0]||'';
 return ranks.find(r=>r.toLocaleLowerCase('tr')===label.toLocaleLowerCase('tr'))||'Sıradan';
}
export function calculateSellPrice(item){
 if(!item||item.locked||item.sellable===false)return 0;
 const starter=item.starter===true||/^Başlangıç(?: |$)/u.test(item.name||'');
 if(starter&&!economy.starterItemsSellable)return 0;
 const fixed=item.sellPrice??prices[item.id]??item.unitSellPrice??item.value;
 if(fixed!=null)return Number.isSafeInteger(fixed)&&fixed>0?fixed:0;
 const slot=economy.slotMultipliers[item.slot];
 const up=item.upgradeLevel??item.up??0;
 if(!Number.isFinite(slot)||!Number.isSafeInteger(up)||up<0)return 0;
 const rank=starter?'Sıradan':rarityOf(item);
 const value=Math.max(1,Math.round(economy.baseNadirArmorPrice*slot*economy.rarityMultipliers[rank]*(1+.15*up)));
 return Number.isSafeInteger(value)?value:0;
}
export const calculateBuyPrice=item=>Math.round(calculateSellPrice(item)*2.5);
export const confirmSale=(item,quantity)=>rarityOf(item)==='Kadim'||calculateSellPrice(item)*quantity>=economy.confirmSellThreshold;
