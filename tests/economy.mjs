import assert from 'node:assert/strict';
import {gearStats,rollMonsterRarity} from '../shared/loot.js';
import {economy,calculateSellPrice as sell,calculateBuyPrice as buy,ranks,confirmSale} from '../shared/prices.js';
import {calculateItemPower,bagLayout,describe,slots} from '../shared/inventory.js';
import {LifeSkillSystem} from '../server/modules/life-system.js';
import {trader} from '../src/valley/life-config.js';
const expected={
 boots:[6,12,24,48,84,144],helmet:[7,14,28,56,98,168],earrings:[8,16,32,64,112,192],
 necklace:[9,18,36,72,126,216],armor:[10,20,40,80,140,240],seal:[12,24,48,96,168,288]
};
assert.deepEqual(ranks,['Sıradan','Seçkin','Nadir','Destansı','Efsanevi','Kadim']);
for(const slot of Object.keys(slots))assert.ok(economy.slotMultipliers[slot]);
for(const [slot,row] of Object.entries(expected)){
 assert.deepEqual(ranks.map(rarity=>sell({slot,rarity})),row);
 for(const [i,rarity] of ranks.entries())for(const up of [1,3,5,9]){
  assert.equal(sell({slot,rarity,up}),Math.round(row[i]*(1+.15*up)));
 }
 assert.ok(row[0]<row[1]&&row[1]<row[2]&&row[2]<row[5]);
}
// Exhaustively sample the two independent percentile draws, without flaky statistics.
const outcomes={};
for(let i=0;i<100;i++)for(let j=0;j<100;j++){
 const draws=[i/100,j/100];
 const rarity=rollMonsterRarity(()=>draws.shift())??'gold';
 outcomes[rarity]=(outcomes[rarity]||0)+1;
}
assert.deepEqual(outcomes,{gold:7500,Sıradan:1375,Seçkin:750,Nadir:325,Kadim:50});
let previous=0;
for(const rarity of ['Sıradan','Seçkin','Nadir','Kadim']){
 const score=r=>calculateItemPower({slot:'armor',...gearStats(rarity,()=>r)});
 assert.ok(score(0)>previous);
 previous=score(.999999);
}
assert.equal(sell({slot:'armor',rarity:'Kadim',sellPrice:13}),13);
assert.equal(sell({slot:'armor',rarity:'Kadim',sellPrice:0}),0);
assert.equal(buy({slot:'armor',rarity:'Nadir'}),100);
for(const [id,n] of [['sudak_fish',20],['clam',10],['seaweed',3]])assert.equal(describe(id).price,n);
const seal={slot:'seal',name:'Başlangıç Ruh Mührü'};
assert.equal(sell(seal),0);
economy.starterItemsSellable=true;
assert.equal(sell(seal),12);
economy.starterItemsSellable=false;
assert.equal(confirmSale({rarity:'Kadim',sellPrice:5},1),true);
assert.equal(confirmSale({id:'clam'},9),false);
assert.equal(confirmSale({id:'clam'},10),true);
const life=new LifeSkillSystem(()=>0,()=>{});
const p={...trader,zone:'findikli',bag:{clam:10,healthPotion:20},gold:100,equipment:{armor:'worn'},gear:[
 {id:'worn',name:'Nadir Zırh',slot:'armor'},
 {id:'starter',...seal},
 {id:'lock',slot:'helmet',name:'Kadim Kask',locked:true},
 {id:'gem',slot:'seal',name:'Nadir Ruh Mührü',up:9}
]};
const layout=bagLayout(p,()=>false).map((e,slotIndex)=>({...e,slotIndex}));
const idx=k=>layout.find(e=>e.key===k).slotIndex;
const trade=(slotIndex,quantity=1,extra={})=>life.trade(p,{type:'sellLife',slotIndex,quantity,...extra},0,layout);
const before=JSON.stringify(p);
for(const id of ['g:worn','g:starter','g:lock','i:healthPotion'])assert.ok(trade(idx(id)).error);
for(const invalid of [-1,999,.5,'1',null])assert.ok(trade(invalid).error);
for(const invalid of [0,-1,11,'2',.5,null])assert.ok(trade(idx('i:clam'),invalid).error);
for(const field of ['itemId','price','goldDelta','item'])assert.ok(trade(idx('i:clam'),1,{[field]:9}).error);
assert.equal(JSON.stringify(p),before);
for(const dir of ['asc','desc']){
 const order=bagLayout({...p,bagSort:{by:'price',dir}},(_,g)=>g.id==='worn').map(e=>e.key);
 assert.deepEqual(order.slice(0,2),dir==='asc'?['i:clam','g:gem']:['g:gem','i:clam']);
}
assert.ok(trade(idx('g:gem')).message);
assert.equal(p.gold,213);
assert.equal(p.gear.length,3);
console.log('36 fiyat, geliştirmeler, ganimet, korumalar, onay ve sıralama doğrulandı.');
