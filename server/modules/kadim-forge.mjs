import {formulas,capacity,duration,quote} from '../../shared/kadim-forge.js';
import {bagLayout} from '../../shared/inventory.js';
import {lootConfig} from '../../shared/loot.js';
import {trainTrade} from './life-system.js';

export function forgeSystem(inCastle,save,worn){
 const jobs=new Map();
 function view(p){
  const job=jobs.get(p);
  if(job)return {id:job.recipe.id,count:job.count,end:job.end,ms:job.ms};
 }
 function cancel(p){jobs.delete(p)}
 function bind(socket,p){
  const fail=text=>socket.emit('game:error',text);
  socket.on('kadim:cancel',()=>cancel(p));
  socket.on('kadim:start',a=>{
   if(!inCastle(p)||p.hp<=0||jobs.has(p))return fail('Kalede ve boşta olmalısın.');
   const recipe=formulas.find(r=>r.id===a?.id);
   if(!recipe||!Number.isSafeInteger(a.count)||a.count<1||a.count>capacity(p,recipe))return fail('Malzeme yetersiz.');
   const ms=duration(p,recipe);
   jobs.set(p,{recipe,count:a.count,ms,end:Date.now()+ms,socket});
  });
  socket.on('kadim:upgrade',a=>{
   if(!inCastle(p)||p.hp<=0||jobs.has(p)||a?.weapon!==p.weapon||![0,5,10,15].includes(a?.bonus))return;
   const cost=quote(p,a.bonus);
   if(!cost||cost.level!==a.level||a.condition!==cost.condition)return;
   if(!cost.condition){
    if(a.repair===true){p.tempering[p.weapon].condition=100;save();socket.emit('game:toast','Kondisyon yenilendi.')}
    return;
   }
   if(!cost.ready||a.repair)return fail('Malzeme veya altın yetersiz.');
   p.gold-=cost.gold;p.bag[cost.input]-=cost.count;
   if(a.bonus)p.luck[a.bonus]--;
   const ok=Math.random()*100<cost.chance;
   p.tempering[p.weapon]={level:cost.level+Number(ok),condition:cost.condition-(ok?0:5)};
   save();
   socket.emit('game:toast',ok?'Silah geliştirildi · +'+(cost.level+1):'Başarısız · Seviye korundu · −5 kondisyon');
  });
 }
 function tick(p,now){
  const job=jobs.get(p);
  if(!job)return;
  if(!inCastle(p)||p.hp<=0){cancel(p);job.socket.emit('game:error','Üretim iptal edildi.');return}
  if(now<job.end)return;
  cancel(p);
  const {recipe:r,count,socket}=job,bag={...p.bag};
  if(count>capacity(p,r))return socket.emit('game:error','Üretim için malzeme eksik.');
  for(const [key,n] of Object.entries(r.inputs))bag[key]-=n*count;
  bag[r.id]=(bag[r.id]||0)+count;
  if(!Number.isSafeInteger(bag[r.id])||bagLayout({...p,bag},worn).length>lootConfig.bagSlots)
   return socket.emit('game:error','Envanterde yer yok.');
  p.bag=bag;
  trainTrade(p,r.skill,count*r.xp);
  save();socket.emit('game:toast',r.label+' × '+count+' · +'+count*r.xp+' XP');
 }
 return {view,bind,cancel,tick};
}
