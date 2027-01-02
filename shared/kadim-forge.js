// Kadim Diyarlar PRO-01. Mana Parçası is the valley's consumable seal input.
export const forgeNames={cleanIron:'Temiz Demir',charcoal:'Odun Kömürü',upgradeStone:'Geliştirme Taşı'};
export const formulas=[
 {id:'cleanIron',inputs:{iron_ore:1},seconds:5,skill:'mining',xp:10},
 {id:'charcoal',inputs:{green_wood:1},seconds:5,skill:'logging',xp:20},
 {id:'upgradeStone',inputs:{cleanIron:2,charcoal:1,shard:1},seconds:10,skill:'smith',xp:40}
].map(r=>({...r,label:forgeNames[r.id],station:'forge',output:{[r.id]:1}}));
export const capacity=(p,r)=>Math.min(...Object.entries(r.inputs).map(([k,n])=>Math.floor((p.bag[k]||0)/n)));
export const speed=level=>1+.1*((level||1)-1);
export const duration=(p,r)=>Math.ceil(r.seconds*1000/speed(p.smithLevel));
export const weaponLevel=p=>p.tempering?.[p.weapon]?.level||0;
export function quote(p,bonus=0){
 const record=p.tempering?.[p.weapon],level=weaponLevel(p),condition=record?.condition??100;
 if(level>=8||!p.weapon)return null;
 const base=[100,100,100,100,100,70,60,50][level];
 const gold=[10000,15000,20000,25000,30000,50000,75000,100000][level];
 const input=level<6?'iron_ore':'upgradeStone';
 const count=[3,4,6,8,10,12,8,10][level];
 const valid=bonus===0||([5,10,15].includes(bonus)&&base<100&&p.luck[bonus]>0);
 return {level,condition,gold,input,count,chance:base+bonus,
  ready:valid&&condition>0&&p.gold>=gold&&p.bag[input]>=count};
}
