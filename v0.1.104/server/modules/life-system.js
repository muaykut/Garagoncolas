import {config as C,trees,logging,trader,prices} from '../../src/valley/life-config.js';
import {pos,trailZ,terrainHeight} from '../../src/valley/world-geometry.js';
import {randomUUID} from 'node:crypto';
const dist=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y)/20;
const profile=C.loot.ButcherKnife;
export const products={...Object.fromEntries(Object.entries(profile).map(([k,v])=>[k,v.name])),green_wood:'Yeşil Odun',grilledChop:'Kızarmış Pirzola'};
export const registry={Gathering:{Butchering:butcher,Lumbering:chop}};
const levels=C.ranks.flatMap(([rank,n])=>Array.from({length:n},(_,i)=>({rank,level:i+1})));
function index(p){return Math.max(0,levels.findIndex(l=>l.rank===p.gatheringRank&&l.level===p.gatheringLevel))}
export function initLife(p){
 p.gatheringXP??=0;p.gatheringRank??=levels[0].rank;p.gatheringLevel??=1;p.butcheredCount??=0;
 p.axeDurability??=C.toolMaxDurability;p.choppedCount??=0;
 p.currentEnergy??=C.maxEnergy;
 if(!Object.hasOwn(p,'lifeTool')){p.lifeTool='ButcherKnife';p.toolDurability??=C.toolMaxDurability}
}
function butcher(p,stats){
 const t=Math.min(1,stats.mastery/C.masteryCap),drops={};
 for(const [key,row] of Object.entries(profile)){
  if(row.chance!=null){if(Math.random()<row.chance+t*(row.topChance-row.chance))drops[key]=1;continue}
  const lo=Math.round(row.min+t*(row.topMin-row.min)),hi=Math.round(row.max+t*(row.topMax-row.max));
  drops[key]=(lo+Math.floor(Math.random()*(hi-lo+1)))*(Math.random()<row.double*t?2:1);
 }
 if(C.requireTool)p.toolDurability--;
 p.butcheredCount++;
 return reward(p,stats,drops,C.xpPerButcher);
}
function chop(p,stats){
 const t=Math.min(1,stats.mastery/C.masteryCap);
 const drops={green_wood:2+Math.floor(Math.random()*3+t*3)};
 if(Math.random()<.02+t*.03)drops.lifeEssence=1;
 p.choppedCount++;p.axeDurability--;
 return reward(p,stats,drops,logging.xp);
}
function reward(p,stats,drops,xp){
 for(const [key,n] of Object.entries(drops))p.bag[key]=(p.bag[key]||0)+n;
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
 constructor(bonus,save){
  this.bonus=bonus;this.save=save;
  this.jobs=new Map();this.notices=new Map();this.lambs=[];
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
 trade(p,a,now){
  if(a.type==='eatChop'){
   if(!(p.bag.grilledChop>0))return {error:'Çantanda pirzola yok.'};
   if(p.mealUntil>now)return {error:'Pirzola etkisi hâlâ aktif.'};
   p.bag.grilledChop--;p.mealUntil=now+600000;
   return {message:'Kızarmış Pirzola · 10 dakika +%15 hasar'};
  }
  if(!this.nearTrader(p))return {error:'Erzakçı Selim’e yaklaş.'};
  if(a.type==='repairTools'){
   if(p.gold<10||p.axeDurability>=C.toolMaxDurability&&p.toolDurability>=C.toolMaxDurability)return {error:'Onarım yapılamıyor.'};
   p.gold-=10;p.axeDurability=p.toolDurability=C.toolMaxDurability;
   return {message:'Balta ve bıçak onarıldı.'};
  }
  const k=a.item,n=a.qty;
  if(typeof k!=='string'||!Object.hasOwn(prices,k)||!Number.isSafeInteger(n)||n<1||!(p.bag[k]>=n))return {error:'Geçersiz satış.'};
  p.bag[k]-=n;p.gold+=n*prices[k];
  return {message:products[k]+' ×'+n+' satıldı · +'+n*prices[k]+' altın'};
 }
 check(p,m){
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
  const m=job?.m||[...this.lambs.filter(q=>q.state==='Dead'),...this.trees.filter(t=>!t.until)].filter(q=>dist(p,q)<=C.interactRange).sort((a,b)=>dist(p,a)-dist(p,b))[0];
  return {...this.stats(p),nearTrader:this.nearTrader(p),cut:this.trees.filter(t=>t.until).map(t=>t.id),tree:m?.tree?m.id:null,notice:this.notices.get(p.id),corpse:m?.token,reason:m&&this.check(p,m),
   job:job&&{chopping:!!m.tree,x:m.x,y:m.y,progress:Math.min(1,(now-job.start)/(job.end-job.start))}};
 }
 start(p,token,now,loggingJob=false){
  if(this.jobs.has(p.id))return;
  const m=loggingJob?this.trees.find(t=>t.id===token):this.lambs.find(q=>token&&q.token===token);
  const error=!m?'Kaynak bulunamadı':this.check(p,m);
  if(error)return {error};
  if((!m.tree&&now>=m.until)||p.hp<=0)return {error:'İşlem yapılamıyor'};
  if(now-p.last<1200&&(p.input?.x||p.input?.y))return {error:'Önce dur'};
  m.owner=p.id;this.jobs.set(p.id,{m,start:now,end:now+(m.tree?logging.duration:1000*C.gatherDuration),x:p.x,y:p.y,hp:p.hp});
 }
 cancel(p,now=Date.now()){
  const job=this.jobs.get(p.id);if(!job)return;
  if(!job.m.tree)job.m.until+=now-job.start;job.m.owner=null;this.jobs.delete(p.id);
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
  for(const t of this.trees)if(t.until&&now>=t.until)t.until=0;
  for(const p of online){
   p.currentEnergy=Math.min(C.maxEnergy,p.currentEnergy+C.energyRegenRate*dt);
   const job=this.jobs.get(p.id);if(!job)continue;
   const m=job.m;
   if(p.x!==job.x||p.y!==job.y||p.hp<job.hp||this.check(p,m)||m.owner!==p.id){this.cancel(p,now);continue}
   if(now<job.end)continue;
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
