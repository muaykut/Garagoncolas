export const fishing={
 mode:'hybrid',requireRod:true,requireBait:false,baitId:null,
 shoreRange:2,castMinDistance:2.5,castMaxDistance:5.5,seaLevel:-.58,minDepth:.26,
 castMs:720,minWaitSec:10,maxWaitSec:60,dipMs:450,pullWindowSec:2.2,latencyGraceMs:120,resolveMs:500,
 goodWidth:.28,perfectWidth:.08,xpNeeded:i=>50+i*15,
 catches:{
  sudak_fish:{name:'Sudak Balığı',sellPrice:20,xp:25,good:.20,perfect:.25,icon:'🐟'},
  clam:{name:'İstiridye',sellPrice:10,xp:15,good:.25,perfect:.30,icon:'🐚'},
  seaweed:{name:'Yosun',sellPrice:3,xp:8,good:.30,perfect:.30,icon:'🌿'},
  nothing:{name:'Boş',sellPrice:0,xp:2,good:.25,perfect:.15,icon:'🪝'}
 }
};
export const catches=Object.entries(fishing.catches);
for(const q of ['good','perfect']){
 const sum=catches.reduce((s,[,v])=>s+v[q],0);
 if(catches.some(([,v])=>!(v[q]>=0&&v[q]<=1))||Math.abs(sum-1)>1e-10)throw Error('Balıkçılık olasılıkları hatalı');
}
export function phase(s,t){
 if(s.result)return 'Resolving';
 if(t<s.land)return 'Casting';
 if(t<s.biteTime)return 'Waiting';
 return t<s.reel?'Biting':'Reeling';
}

// Shared triangular wave. One traversal takes pullWindowSec seconds.
export function needle(s,now){
 const u=Math.max(0,now-s.reel)*s.barSpeed%2;
 return 1-Math.abs(1-u);
}
