import {ranks} from './prices.js';

export const monsterSlots=['armor','helmet','boots','necklace','earrings'];
export const lootConfig={
 equipmentChance:.25,
 manaShardChance:.02,
 tiers:{
  'Sıradan':{weight:55,min:1,max:1,vitality:1},
  'Seçkin':{weight:30,min:2,max:2,vitality:3},
  'Nadir':{weight:13,min:3,max:4,vitality:5},
  'Kadim':{weight:2,min:6,max:9,vitality:15}
 },
 lootInteractRange:3,lootCloseRange:4.5,tolerance:.2,ownerLockSec:30,
 lootLifetimeSec:45,maxActiveDrops:128,
 bagSlots:180,viewRange:65,
 profiles:[
  {color:'#fff9ec',beam:false,height:0,width:.1,rings:0,particles:5,pulse:2,sound:null},
  {color:'#69ee92',beam:false,height:0,width:.2,rings:1,particles:8,pulse:1.6,sound:null},
  {color:'#48abff',beam:true,height:.85,width:.26,rings:1,particles:12,pulse:2.6,sound:null},
  {color:'#c073ff',beam:true,height:2.1,width:.31,rings:1,particles:19,pulse:3,sound:null},
  {color:'#ff8629',beam:true,height:4.6,width:.42,rings:1,particles:32,pulse:3.4,sound:'ember'},
  {color:'#ffda42',beam:true,height:7,width:.55,rings:2,particles:52,pulse:4,sound:'bell'}
 ].map((profile,i)=>({...profile,name:ranks[i]}))
};
export const rollManaShard=(random=Math.random)=>random()<lootConfig.manaShardChance;

// The second draw is conditional on a successful equipment roll.
export function rollMonsterRarity(random=Math.random){
 if(random()>=lootConfig.equipmentChance)return null;
 const roll=random()*100;
 let cumulative=0;
 for(const [name,tier] of Object.entries(lootConfig.tiers)){
  cumulative+=tier.weight;
  if(roll<cumulative)return name;
 }
 throw Error('Nadirlik ağırlıkları toplamı 100 olmalı');
}
export function gearStats(rarity,random=Math.random){
 const {min,max,vitality}=lootConfig.tiers[rarity];
 return {power:min+Math.floor(random()*(max-min+1)),vitality};
}
export const lootRank=items=>items.reduce((rank,e)=>Math.max(rank,ranks.indexOf(e.rarity)),0);
export const lootDistance=(p,d)=>Math.hypot(p.x-d.position.x,p.y-d.position.y)/20;
export function nearestLoot(data){
 const {me,serverNow}=data;
 if(me.hp<=0||me.life?.cast||me.life?.job)return;
 let best,range=lootConfig.lootInteractRange;
 for(const d of data.drops||[]){
  const distance=lootDistance(me,d);
  if(d.available&&d.expiresAt>serverNow&&distance<=range){best=d;range=distance}
 }
 return best;
}
