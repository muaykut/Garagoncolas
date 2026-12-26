export const bounds=Object.freeze({width:2800,height:1680,min:20,maxX:2780,maxY:1660});
export const config={
 maxHP:8,lightHit:4,spawnCount:4,respawnTime:90,corpseDespawnTime:60,herdRadius:15,
 // World coordinates use 20 network units per metre, timers use seconds.
 pastures:[{name:'Doğu çayırı',x:980,y:400},{name:'Kıyı ovası',x:1510,y:230},{name:'Yayla eteği',x:2080,y:1260}],
 interactRange:2.5,gatherDuration:2,requireEnergy:true,energyCost:1,maxEnergy:30,energyRegenRate:.2,
 requireTool:true,toolMaxDurability:100,xpPerButcher:15,
 ranks:[['Acemi',10],['Çırak',10],['Becerikli',10],['Profesyonel',10],['Zanaatkar',10],['Usta',30],['Guru',50]],
 xpNeeded:i=>Math.round(30+8*i+1.4*i*i),masteryPerLevel:5,masteryCap:650,saveChance:.35,
 loot:{ButcherKnife:{lambMeat:{name:'Kuzu Eti',min:1,max:2,topMin:2,topMax:4,double:.22},
 lifeEssence:{name:'Saf Yaşam Özü',chance:.02,topChance:.05}}}
};
export const inPasture=(x,z)=>config.pastures.some(p=>Math.hypot(x+30-p.x/20,z+18-p.y/20)<config.herdRadius+1.5);

export const trader={id:'provisions',name:'Erzakçı Selim',color:'#257568',x:490,y:385};
import {catches} from '../../shared/fishing.js';
export const prices={...Object.fromEntries(catches.filter(([,v])=>v.sellPrice).map(([k,v])=>[k,v.sellPrice])),rawhide:8,lambMeat:12,lifeEssence:95,green_wood:6,grilledChop:32};
export const trees=[[763,606],[820,620],[881,543],[760,290],[823,205],[936,748],[1035,820],[1120,519],[1200,489],[1320,512],[1350,858],[1550,940],[1680,741],[1790,518],[1970,560],[2100,765],[2340,925],[2510,1190],[1500,1250],[1310,1320],[865,1110],[530,975],[320,841],[166,924],[683,535]].map(([x,y],i)=>({id:'birch'+i,x,y}));
export const logging={duration:3200,respawn:90000,xp:18};
