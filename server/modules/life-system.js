import {miningConfig as M,ores} from '../../shared/miningConfig.js';
import {mineSites} from '../../shared/mine-sites.js';
import {lootConfig,rollManaShard} from '../../shared/loot.js';
import {bagLayout} from '../../shared/inventory.js';
import {describe} from '../../shared/inventory.js';
import {calculateSellPrice} from '../../shared/prices.js';
import {config as C,trees,logging,trader} from '../../src/valley/life-config.js';
import {fishingSpot,pos,trailZ,terrainHeight} from '../../src/valley/world-geometry.js';
import {randomUUID} from 'node:crypto';
const dist=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y)/20;
const profile=C.loot.ButcherKnife;
import {fishing as F,catches,phase,needle} from '../../shared/fishing.js';
import {forgeNames,speed} from '../../shared/kadim-forge.js';
export const products={...forgeNames,...Object.fromEntries(ores.map(o=>[o.id,o.name])),rawhide:'Ham Post',...Object.fromEntries(catches.filter(([,v])=>v.sellPrice).map(([k,v])=>[k,v.name])),...Object.fromEntries(Object.entries(profile).map(([k,v])=>[k,v.name])),green_wood:'Yeşil Odun',grilledChop:'Kızarmış Pirzola'};
export const registry={Gathering:{Butchering:butcher,Lumbering:chop,Mining:mine}};
const levels=C.ranks.flatMap(([rank,n])=>Array.from({length:n},(_,i)=>({rank,level:i+1})));
function index(p){return Math.max(0,levels.findIndex(l=>l.rank===p.gatheringRank&&l.level===p.gatheringLevel))}
export function trainTrade(p,skill,xp){
 if(skill==='mining'){
  let i=miningStats(p).i;
  p.miningXP+=xp;
  while(i<levels.length-1&&p.miningXP>=C.xpNeeded(i))p.miningXP-=C.xpNeeded(i++);
  if(i===levels.length-1)p.miningXP=0;
  p.miningRank=levels[i].rank;p.miningLevel=levels[i].level;
  return i;
 }
 const total=(p[skill+'XP']||0)+xp;
 p[skill+'Level']=(p[skill+'Level']||1)+Math.floor(total/300);
 p[skill+'XP']=total%300;
}
export function initLife(p){
 p.smithLevel??=1;p.smithXP??=0;p.loggingLevel??=1;p.loggingXP??=0;
 p.tempering??={};p.luck??={5:3,10:2,15:1};
 p.miningXP??=0;p.miningLevel??=1;p.miningRank??=levels[0].rank;p.minedCountByRarity??={};
 if(!Object.hasOwn(p,'pickaxe'))p.pickaxe='basic_pickaxe';
 p.pickaxeDurability??=M.tools.basic_pickaxe.durability;
 p.fishingXP??=0;p.fishingRank??=levels[0].rank;p.fishingLevel??=1;p.totalCasts??=0;p.catchesById??={};p.baitId??=F.baitId;
 // Migrate the former free item into a permanent life tool, once per character.
 p.rodDurability??=C.toolMaxDurability;
 delete p.rodIssued;
 for(const bag of [p.bag,p.storage?.bag])if(bag)delete bag.basic_fishing_rod;
 p.gatheringXP??=0;p.gatheringRank??=levels[0].rank;p.gatheringLevel??=1;p.butcheredCount??=0;
 p.axeDurability??=C.toolMaxDurability;p.choppedCount??=0;
 p.currentEnergy??=C.maxEnergy;
 if(!Object.hasOwn(p,'lifeTool')){p.lifeTool='ButcherKnife';p.toolDurability??=C.toolMaxDurability}
}
function miningStats(p){
 const i=Math.max(0,levels.findIndex(l=>l.rank===p.miningRank&&l.level===p.miningLevel));
 const tool=M.tools[p.pickaxe];
 const mastery=i*C.masteryPerLevel+(tool?.masteryBonus||0);
 const t=Math.min(1,mastery/C.masteryCap);
 return {i,mastery,t,saveChance:C.saveChance*t,next:i<levels.length-1?C.xpNeeded(i):0};
}
function mine(p,m){
 const {i,t,saveChance}=miningStats(p),v=m.vein;
 let n=v.min+Math.floor(Math.random()*(1+v.max-v.min))+Math.floor(t*3);
 if(Math.random()<.22*t)n*=2;
 const drops={[v.id]:n,rough_stone:1+Math.floor(Math.random()*2)};
 return {drops,saveChance,i};
}
function fits(p,drops){
 const bag={...p.bag};
 for(const [id,n] of Object.entries(drops)){
  bag[id]=(bag[id]||0)+n;
  if(!Number.isSafeInteger(bag[id]))return false;
 }
 return bagLayout({...p,gear:p.gear||[],bag},(q,g)=>q.equipped===g.id||q.equipment?.[g.slot]===g.id).length<=lootConfig.bagSlots;
}
// Reserve slots for the primary reward before rolling the bonus.
export function awardManaShard(p){
 if(!rollManaShard()||!fits(p,{shard:1}))return false;
 p.bag.shard=(p.bag.shard||0)+1;
 return true;
}
function butcher(p,stats){
 const t=Math.min(1,stats.mastery/C.masteryCap),drops={};
 for(const [key,row] of Object.entries(profile)){
  if(row.chance!=null){if(Math.random()<row.chance+t*(row.topChance-row.chance))drops[key]=1;continue}
  const lo=Math.round(row.min+t*(row.topMin-row.min)),hi=Math.round(row.max+t*(row.topMax-row.max));
  drops[key]=(lo+Math.floor(Math.random()*(hi-lo+1)))*(Math.random()<row.double*t?2:1);
 }
 if(C.requireTool)p.toolDurability--;
 const amount=drops.lambMeat+(p.hideCarry||0);
 p.hideCarry=amount%2;
 if(amount>=2)drops.rawhide=Math.floor(amount/2);
 p.butcheredCount++;
 return reward(p,stats,drops,C.xpPerButcher);
}
function chop(p,stats){
 const t=Math.min(1,stats.mastery/C.masteryCap);
 const drops={green_wood:2+Math.floor(Math.random()*3+t*3)};
 if(Math.random()<.02+t*.03)drops.lifeEssence=1;
 p.choppedCount++;p.axeDurability--;
 trainTrade(p,"logging",logging.xp*2);
 return {...reward(p,stats,drops,logging.xp),loggingXP:logging.xp*2};
}
function reward(p,stats,drops,xp){
 for(const [key,n] of Object.entries(drops))p.bag[key]=(p.bag[key]||0)+n;
 if(awardManaShard(p))drops.shard=1;
 if(C.requireEnergy&&Math.random()>=stats.saveChance)p.currentEnergy-=C.energyCost;
 let i=index(p),old=i;
 p.gatheringXP+=xp;
 while(i<levels.length-1&&p.gatheringXP>=C.xpNeeded(i)){p.gatheringXP-=C.xpNeeded(i++);}
 if(i===levels.length-1)p.gatheringXP=0;
 p.gatheringRank=levels[i].rank;p.gatheringLevel=levels[i].level;
 return {id:randomUUID(),drops,xp,levelUp:i!==old,at:Date.now()};
}
export function walkable(p,home){
 if(dist(p,home)>C.herdRadius||p.x<25||p.y<25||p.x>4775||p.y>2855)return false;
 const [x,,z]=pos(p.x,p.y);
 if(z< -11||Math.hypot(x+12,z)<20||Math.abs(z-trailZ(x))<3.4)return false;
 const h=terrainHeight(x,z);
 return h>-.18&&[[1,0],[-1,0],[0,1],[0,-1]].every(([a,b])=>Math.abs(terrainHeight(x+a,z+b)-h)<.34);
}
export class LifeSkillSystem{
 constructor(bonus,save,cooldowns={}){
  this.cooldowns=cooldowns;
  this.mines=mineSites.map(s=>({...s,get nodeState(){return this.until?'Depleted':this.owner?'Mining':'Available'},until:cooldowns[s.id]||0,z:'findikli'}));
  this.bonus=bonus;this.save=save;
  this.fishing=new Map();this.jobs=new Map();this.notices=new Map();this.lambs=[];
  this.trees=trees.map(t=>({...t,tree:true,z:'findikli',until:0}));
  for(const home of C.pastures)for(let i=0;i<C.spawnCount;i++){
   const m={id:'lamb'+this.lambs.length,kind:'lamb',z:'findikli',home};
   this.spawn(m,Date.now(),i);this.lambs.push(m);
  }
 }
 spawn(m,now,i=-1){
  for(let k=0;k<150;k++){
   let a=Math.random()*6.283,r=(i===0&&k===0?0:Math.random()*.6*C.herdRadius)*20;
   const p={x:m.home.x+r*Math.cos(a),y:m.home.y+r*Math.sin(a)};
   if(!walkable(p,m.home)||this.lambs.some(q=>q!==m&&q.state!=='Hidden'&&dist(q,p)<1.6))continue;
   Object.assign(m,p,{hp:C.maxHP,max:C.maxHP,state:i%2===0?'Graze':'Idle',until:now+1000+Math.random()*3000,
    isHarvested:false,owner:null,damageEvent:null,token:randomUUID(),angle:a});return;
  }
  m.state='Hidden';m.until=now+1000;
 }
 stats(p){
  const i=index(p);
  return {mastery:i*C.masteryPerLevel+this.bonus(p,'mastery'),saveChance:C.saveChance*i/(levels.length-1),
   next:i<levels.length-1?C.xpNeeded(i):0};
 }
 nearTrader(p){return p.zone==='findikli'&&dist(p,trader)<=3.5}
 trade(p,a,now,layout=[]){
  if(a.type==='eatChop'){
   if(!(p.bag.grilledChop>0))return {error:'Çantanda pirzola yok.'};
   if(p.mealUntil>now)return {error:'Pirzola etkisi hâlâ aktif.'};
   p.bag.grilledChop--;p.mealUntil=now+600000;
   return {message:'Kızarmış Pirzola · 10 dakika +%15 hasar'};
  }
  if(!this.nearTrader(p))return {error:'Erzakçı Selim’e yaklaş.'};
  if(a.type==='repairTools'){
   if(p.gold<10||p.axeDurability>=C.toolMaxDurability&&p.toolDurability>=C.toolMaxDurability&&p.rodDurability>=C.toolMaxDurability&&p.pickaxeDurability>=M.tools.basic_pickaxe.durability)return {error:'Onarım yapılamıyor.'};
   p.gold-=10;p.pickaxeDurability=M.tools.basic_pickaxe.durability;p.rodDurability=p.axeDurability=p.toolDurability=C.toolMaxDurability;
   return {message:'Kazma, olta, balta ve bıçak onarıldı.'};
  }
  const {slotIndex,quantity}=a;
  if(a.type!=='sellLife'||Object.keys(a).some(k=>!['type','slotIndex','quantity'].includes(k))||
     !Number.isSafeInteger(slotIndex)||slotIndex<0||!Number.isSafeInteger(quantity)||quantity<1)
   return {error:'Geçersiz satış isteği.'};
  const entry=layout.find(e=>e.slotIndex===slotIndex);
  if(!entry)return {error:'Yuva değişti. Kuşanılmış eşya satılamaz, önce envantere çıkar.'};
  const id=entry.key.slice(2),unique=entry.key.startsWith('g:');
  const index=unique?p.gear.findIndex(g=>g.id===id):-1;
  if(unique&&(p.equipped===id||Object.values(p.equipment||{}).includes(id)))
   return {error:'Kuşanılmış eşya satılamaz, önce envantere çıkar.'};
  const count=unique?1:p.bag[id];
  if((unique&&index<0)||!Number.isSafeInteger(count)||quantity>count||quantity>(entry.qty??1))
   return {error:'Geçersiz satış adedi.'};
  const item=describe(id,unique?p.gear[index]:undefined);
  if(item.locked)return {error:'Kilitli eşya satılamaz.'};
  const total=calculateSellPrice(item)*quantity;
  if(!total)return {error:'Bu eşya satılamaz.'};
  if(!Number.isSafeInteger(total)||!Number.isSafeInteger(p.gold+total))return {error:'Altın sınırı aşılıyor.'};
  // No asynchronous work between validation and the two balance changes.
  if(unique)p.gear.splice(index,1);
  else p.bag[id]-=quantity;
  p.gold+=total;
  return {message:item.name+' ×'+quantity+' satıldı · +'+total.toLocaleString('tr-TR')+' Altın'};
 }
 startMine(p,nodeId,now){
  const m=this.mines.find(q=>q.id===nodeId);
  if(!m||this.jobs.has(p.id)||this.fishing.has(p.id)||p.hp<=0||now-p.jumpAt<900||p.drawUntil>now)return {error:'Şu anda kazamazsın'};
  if(now-p.last<1200&&(p.input?.x||p.input?.y))return {error:'Önce dur'};
  const error=this.check(p,m);
  if(error)return {error};
  const reward=registry.Gathering.Mining(p,m);
  if(!fits(p,reward.drops))return {error:'Envanterde yer yok'};
  const duration=Math.max(600,m.vein.seconds*1000/speed(miningStats(p).i+1)/(1+(M.tools[p.pickaxe]?.gatherSpeedBonus||0)));
  m.owner=p.id;m.miningSessionId=randomUUID();
  this.jobs.set(p.id,{m,start:now,end:now+duration,x:p.x,y:p.y,hp:p.hp,miningSessionId:m.miningSessionId,reward});
 }
 bindMines(socket,p){
  for(const event of ['mine_start','mine_cancel'])socket.on(event,a=>{
   if(!a||typeof a.nodeId!=='string'||Object.keys(a).length!==1)return socket.emit('game:error','Geçersiz kazım isteği');
   if(event==='mine_cancel'){
    const job=this.jobs.get(p.id);
    if(job?.m.vein&&job.m.id===a.nodeId)this.cancel(p);
   }else{
    const result=this.startMine(p,a.nodeId,Date.now());
    if(result?.error)socket.emit('game:error',result.error);
   }
  });
 }
 check(p,m){
  if(m?.vein){
   if(m.nodeState==='Depleted'||p.zone!==m.z||!(dist(p,m)<=M.range+M.tolerance))return 'Damara yaklaş';
   if(m.owner&&m.owner!==p.id)return 'Bu damarı başka biri kazıyor';
   if(M.enforceLevelRequirement&&miningStats(p).i+1<m.vein.level)return 'Bu damar için Madencilik Acemi '+m.vein.level+' gerekli';
   if(M.requirePickaxe&&(!M.tools[p.pickaxe]||!(p.pickaxeDurability>0)))return 'Kazma gerekli';
   if(M.requireEnergy&&!(p.currentEnergy>=1))return 'Yetersiz enerji';
   return;
  }
  if(m?.tree){
   if(m.until||dist(p,m)>C.interactRange||p.zone!==m.z)return 'Kesilebilir huşa yaklaş';
   if(m.owner&&m.owner!==p.id)return 'Bu ağacı başkası kesiyor';
   if(!(p.axeDurability>0))return 'Baltanı Erzakçı Selim’de onar';
   if(p.currentEnergy<C.energyCost)return 'Yetersiz enerji';
   return;
  }
  if(!m||m.state!=='Dead'||m.isHarvested||dist(p,m)>C.interactRange||p.zone!==m.z)return 'Kuzu cesedine yaklaş';
  if(m.owner&&m.owner!==p.id)return 'Başka biri işlem yapıyor';
  if(C.requireTool&&(p.lifeTool!=='ButcherKnife'||!(p.toolDurability>0)))return 'Kasap Bıçağı gerekli';
  if(C.requireEnergy&&p.currentEnergy<C.energyCost)return 'Yetersiz enerji';
 }
 view(p,now){
  const job=this.jobs.get(p.id);
  const m=job?.m||[...this.mines.filter(q=>!q.until),...this.lambs.filter(q=>q.state==='Dead'),...this.trees.filter(t=>!t.until)].filter(q=>dist(p,q)<=(q.vein?M.range:C.interactRange)).sort((a,b)=>dist(p,a)-dist(p,b))[0];
  const cast=this.fishing.get(p.id);
  const near=m?.vein?m:this.mines.find(t=>!t.until&&dist(p,t)<=M.labelRange);
  return {mining:miningStats(p),mine:m?.vein?m.id:null,nearMine:near?.id,
   depleted:this.mines.filter(t=>t.until&&dist(p,t)<65).map(t=>t.id),cast:cast&&{...cast,state:phase(cast,now)},...this.stats(p),nearTrader:this.nearTrader(p),cut:this.trees.filter(t=>t.until).map(t=>t.id),gatherDistance:m?dist(p,m):undefined,tree:m?.tree?m.id:null,notice:this.notices.get(p.id),corpse:m?.token,reason:m&&this.check(p,m),
   job:job&&{mining:m.vein?m.id:null,duration:job.end-job.start,chopping:!!(m.tree||m.vein),x:m.x,y:m.y,progress:Math.min(1,(now-job.start)/(job.end-job.start))}};
 }
 start(p,token,now,loggingJob=false){
  if(this.fishing.has(p.id)||this.jobs.has(p.id))return;
  const m=loggingJob?this.trees.find(t=>t.id===token):this.lambs.find(q=>token&&q.token===token);
  const error=!m?'Kaynak bulunamadı':this.check(p,m);
  if(error)return {error};
  if((!m.tree&&now>=m.until)||p.hp<=0)return {error:'İşlem yapılamıyor'};
  if(now-p.last<1200&&(p.input?.x||p.input?.y))return {error:'Önce dur'};
  m.owner=p.id;this.jobs.set(p.id,{m,start:now,end:now+(m.tree?Math.max(Math.min(logging.duration,760),logging.duration/speed(p.loggingLevel)):1000*C.gatherDuration),x:p.x,y:p.y,hp:p.hp});
 }
 cast(p,yaw,now){
  if(this.jobs.has(p.id)||this.fishing.has(p.id)||p.hp<=0||p.drawUntil>now||now-p.jumpAt<900)return;
  if(now-p.last<1200&&(p.input?.x||p.input?.y))return {error:'Önce dur'};
  if(F.requireRod&&!(p.rodDurability>0))return {error:'Oltanı Erzakçı Selim’de onar'};
  if(F.requireBait&&(!p.baitId||!p.bag[p.baitId]))return {error:'Yem gerekli'};
  const spot=fishingSpot(p,yaw);
  if(!spot)return {error:'Olta atmak için su kenarına yaklaş'};
  const land=now+F.castMs,biteTime=land+1000*(F.minWaitSec+Math.random()*(F.maxWaitSec-F.minWaitSec));
  const reel=biteTime+2*F.dipMs,duration=F.pullWindowSec*1000;
  const center=F.mode==='bobber_only'?0:.45+Math.random()*.35;
  this.fishing.set(p.id,{...spot,id:randomUUID(),castTime:now,land,biteTime,reel,barSpeed:1/duration,
   zoneStart:center-F.goodWidth/2,zoneEnd:center+F.goodWidth/2,perfectStart:center-F.perfectWidth/2,perfectEnd:center+F.perfectWidth/2,
   ox:p.x,oy:p.y,hp:p.hp,mode:F.mode});
  p.totalCasts++;
 }
 pull(p,id,now){
  const s=this.fishing.get(p.id);
  if(!s||s.id!==id||s.result)return;
  if(p.x!==s.ox||p.y!==s.oy||p.hp<s.hp||F.requireRod&&!(p.rodDurability>0)){this.cancel(p);return}
  const q=quality(s,now),item=roll(q),v=F.catches[item],xp=q==='miss'?0:v.xp;
  s.result={q,item,xp,at:now};s.clear=now+F.resolveMs;
  if(item!=='nothing'){
   p.bag[item]=(p.bag[item]||0)+1;
   p.catchesById[item]=(p.catchesById[item]||0)+1;
   if(q!=='miss'&&awardManaShard(p))s.result.shard=1;
  }
  if(F.requireRod)p.rodDurability--;
  p.fishingXP+=xp;
  let i=Math.max(0,levels.findIndex(l=>l.rank===p.fishingRank&&l.level===p.fishingLevel));
  while(i<levels.length-1&&p.fishingXP>=F.xpNeeded(i))p.fishingXP-=F.xpNeeded(i++);
  p.fishingRank=levels[i].rank;p.fishingLevel=levels[i].level;
  this.save();
 }
 cancel(p,now=Date.now()){
  this.fishing.delete(p.id);
  const job=this.jobs.get(p.id);if(!job)return;
  if(job.m.vein)job.m.miningSessionId=null;else if(!job.m.tree)job.m.until+=now-job.start;job.m.owner=null;this.jobs.delete(p.id);
 }
 remove(m,now){
  m.state='Fade';m.until=now+450;m.respawn=now+C.respawnTime*1000;
 }
 strike(p,target,damage,now,zone='body'){
  for(const m of this.lambs){
   if(m.hp<=0||m.state==='Hidden'||(m!==target&&dist(m,target)>5&&dist(m,p)>4))continue;
   if(target===m){
    const amount=Math.min(m.hp,damage);m.hp-=amount;m.damageEvent={amount,start:now,zone};
    if(!m.hp){m.state='Dead';m.until=now+C.corpseDespawnTime*1000;continue}
   }
   m.angle=Math.atan2(m.x-p.x,m.y-p.y);m.state='Flee';m.until=now+2000+Math.random()*2000;
  }
 }
 step(online,now,dt){
  for(const t of this.mines)if(t.until&&now>=t.until){t.until=0;delete this.cooldowns[t.id]}
  for(const t of this.trees)if(t.until&&now>=t.until)t.until=0;
  for(const p of online){
   const s=this.fishing.get(p.id);
   if(s){
    if(s.result){if(now>=s.clear)this.fishing.delete(p.id)}
    else if(p.x!==s.ox||p.y!==s.oy||p.hp<s.hp||F.requireRod&&!(p.rodDurability>0))this.cancel(p);

   }
   p.currentEnergy=Math.min(C.maxEnergy,p.currentEnergy+C.energyRegenRate*dt);
   const job=this.jobs.get(p.id);if(!job)continue;
   const m=job.m;
   if(p.x!==job.x||p.y!==job.y||p.hp<job.hp||this.check(p,m)||m.owner!==p.id){this.cancel(p,now);continue}
   if(now<job.end)continue;
   if(m.vein){
    const {drops,saveChance}=job.reward,v=m.vein;
    if(job.miningSessionId!==m.miningSessionId||!fits(p,drops)){
     this.cancel(p,now);this.notices.set(p.id,{id:randomUUID(),at:now,error:'Envanterde yer yok'});continue;
    }
    this.cancel(p,now);
    m.until=this.cooldowns[m.id]=now+v.respawn*1000;
    for(const [key,n] of Object.entries(drops))p.bag[key]=(p.bag[key]||0)+n;
    if(awardManaShard(p))drops.shard=1;
    if(M.requireEnergy&&Math.random()>=saveChance)p.currentEnergy--;
    if(p.pickaxeDurability>0)p.pickaxeDurability--;
    p.minedCountByRarity[v.rarity]=(p.minedCountByRarity[v.rarity]||0)+1;
    const i=trainTrade(p,'mining',v.xp);
    this.notices.set(p.id,{id:randomUUID(),at:now,drops,xp:v.xp,mining:true,levelUp:i!==job.reward.i});
    this.save();continue;
   }
   this.jobs.delete(p.id);m.owner=null;
   if(m.tree){
    m.until=now+logging.respawn;
    this.notices.set(p.id,registry.Gathering.Lumbering(p,this.stats(p)));this.save();continue;
   }
   m.isHarvested=true;
   this.notices.set(p.id,registry.Gathering.Butchering(p,this.stats(p)));this.remove(m,now);this.save();
  }
  for(const m of this.lambs){
   if(m.state==='Hidden'){if(now>=m.until)this.spawn(m,now);continue}
   if(m.state==='Fade'){
    if(now>=m.respawn)this.spawn(m,now);
    else if(now>=m.until){m.state='Hidden';m.until=m.respawn}
    continue;
   }
   if(m.state==='Dead'){if(!m.owner&&now>=m.until)this.remove(m,now);continue}
   if(now<m.nextAI)continue;
   const near=online.some(p=>dist(p,m)<36),delta=Math.min(.45,(now-(m.lastAI||now))/1000);
   m.nextAI=now+(near?90:450);m.lastAI=now;
   if(now>=m.until){
    m.state=m.state==='Flee'?'Idle':['Wander','Graze','Idle','Wander','Graze'][Math.floor(Math.random()*5)];
    m.angle=Math.random()*Math.PI*2;m.until=now+1300+Math.random()*2600;
   }
   if(!['Wander','Flee'].includes(m.state))continue;
   const length=20*delta*(m.state==='Flee'?3.8:.78);
   for(const turn of [0,.8,-.8,1.6,-1.6,Math.PI]){
    const a=m.angle+turn,d={x:m.x+length*Math.sin(a),y:m.y+length*Math.cos(a)};
    if(walkable(d,m.home)&&!this.lambs.some(q=>q!==m&&q.state!=='Hidden'&&dist(q,d)<.95)){
     Object.assign(m,d,{angle:a});break;
    }
   }
  }
 }
 nearby(p){
  return this.lambs.filter(m=>m.state!=='Hidden'&&dist(p,m)<42.5).map(({id,x,y,hp,max,state,angle,kind,damageEvent,until})=>({id,x,y,hp,max,state,angle,kind,damageEvent,fade:state==='Fade'?until:0}));
 }
}

export function roll(q,random=Math.random){
 if(q==='miss')return 'nothing';
 let r=random();
 for(const [id,v] of catches){r-=v[q];if(r<0)return id}
 return 'nothing';
}
export function quality(s,now){
 if(now<s.reel)return 'miss';
 if(s.mode==='bobber_only')return now-s.reel<=300+F.latencyGraceMs?'perfect':'good';
 const a=needle(s,now),b=needle(s,now-F.latencyGraceMs);
 const min=Math.min(a,b),max=Math.max(a,b);
 if(max>=s.perfectStart&&min<=s.perfectEnd)return 'perfect';
 return max>=s.zoneStart&&min<=s.zoneEnd?'good':'miss';
}
