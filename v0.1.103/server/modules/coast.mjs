const services={
 merchant:['buy-potion','buy-food','sell-hide'],smith:['repair'],inn:['rest'],
 storage:['deposit','withdraw'],quest:['quest-accept','quest-turnin']
};
export function service(p,v,action,position=p.position){
 if(!v||!services[v.id]?.includes(action)||Math.hypot(position.x-v.x,position.z-v.z)>4.5)return 'Önce ilgili köylüye yaklaş.';
 const fee={'buy-potion':15,'buy-food':8,repair:20,rest:5}[action]||0;
 p.gold??=100;
 if(p.gold<fee)return 'Altının yetmiyor.';
 p.gold-=fee;
 if(action==='buy-potion'||action==='buy-food'){
   const item=action==='buy-potion'?'health_potion':'travel_ration';
   p.inventory[item]=(p.inventory[item]||0)+1;return 'Satın aldığın eşya çantanda.';
 }
 if(action==='sell-hide'){
   if(!p.inventory.rawhide)return 'Satacak ham postun yok.';
   p.inventory.rawhide--;p.gold+=5;return 'Ham post satıldı.';
 }
 if(action==='rest'){p.hp=p.maxHp;p.mana=100;return 'Dinlendin.'}
 if(action==='repair'){p.durability=100;return 'Ekipmanın onarıldı.'}
 if(action==='quest-accept'){p.coastQuest=true;return 'Sahil devriyesi başladı. Üç kaynak topla.'}
 if(action==='quest-turnin'){
   if(!p.coastQuest||!(p.coastCount>=3))return 'Üç kaynak topla.';
   p.coastQuest=false;p.coastCount=0;p.gold+=30;p.xp+=50;return 'Devriye tamamlandı. +30 altın · +50 XP';
 }
 p.coastBank??={};
 const [from,to]=action==='deposit'?[p.inventory,p.coastBank]:[p.coastBank,p.inventory];
 for(const [key,n] of Object.entries(from))if(n>0){to[key]=(to[key]||0)+n;from[key]=0}
 return 'Depo aktarımı tamamlandı.';
}
