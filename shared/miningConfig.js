function vein(id,name,label,rarity,spawnWeight,level,seconds,respawn,min,max,sellPrice,xp,description){
 return {id,name,rarity,spawnWeight,enabled:true,level,seconds,respawn,min,max,xp,
  item:{id,name:label,label,description,rarity,sellPrice,stackable:true,category:'ore',
   craftTags:['ore','metal','bow_material'],refinedItemId:id.replace('_ore','_ingot')}};
}
export const miningConfig={
 maxActiveNodes:9,minNodeSpacing:24,rockRange:4,townBuffer:12,maxSlope:30,range:2.5,labelRange:4,tolerance:.15,
 requirePickaxe:true,requireEnergy:true,enforceLevelRequirement:true,
 tools:{basic_pickaxe:{name:'Temel Kazma',toolTier:1,gatherSpeedBonus:0,masteryBonus:0,durability:100}},
 veins:[
 vein('copper_ore','Bakır Damarı','Ham Bakır Cevheri','Sıradan',45,1,2.4,90,2,4,4,15,'Basit yay kabza halkası, perçin ve kiriş çentiği takviyelerinde kullanılabilen ham bakır cevheri.'),
 vein('iron_ore','Demir Damarı','Ham Demir Cevheri','Seçkin',33,3,3,150,2,3,8,28,'Yay gövde bandı, sağlam kabza kelepçesi ve uç başlığı yapımında kullanılan ham demir cevheri.'),
 vein('star_iron_ore','Gökdemir Damarı','Ham Gökdemir Cevheri','Nadir',11,6,3.8,240,1,3,18,50,'Gelişmiş yay kanat takviyesi, denge ağırlığı ve uç başlıklarında kullanılan nadir gökdemir cevheri.'),
 vein('ancient_ore','Kadim Cevher Damarı','Ham Kadim Cevher','Kadim',11,10,5,420,1,2,60,110,'Kadim alaşım yay kaplaması, uç başlığı ve efsunlu gövde işlemelerinde kullanılan kıymetli cevher.'),
 ...['Destansı','Efsanevi'].map(rarity=>({rarity,enabled:false,spawnWeight:0}))
 ]};
export const ores=[...miningConfig.veins.filter(v=>v.item).map(v=>v.item),
 {id:'rough_stone',name:'Ham Taş',label:'Ham Taş',rarity:'Sıradan',category:'stone',sellPrice:2,stackable:true,craftTags:['stone','building'],description:'Kazım sırasında ayrılan, yapı işlerinde kullanılan taş.'}];
export function quotas(c=miningConfig){
 const active=c.veins.filter(v=>v.enabled);
 if(active.reduce((n,v)=>n+v.spawnWeight,0)!==100)throw Error('Damar ağırlıkları toplamı 100 olmalı');
 const rows=active.map(v=>({v,n:v.spawnWeight*c.maxActiveNodes/100}));
 let remaining=c.maxActiveNodes-rows.reduce((n,r)=>n+Math.floor(r.n),0);
 return rows.sort((a,b)=>b.n%1-a.n%1).map(({v,n})=>[v,Math.floor(n)+(remaining-->0?1:0)]);
}
