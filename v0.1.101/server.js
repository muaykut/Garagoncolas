import {LifeSkillSystem,initLife,products} from './life-system.js';
import {config as lifeConfig} from './life-config.js';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
const ROOT=path.dirname(fileURLToPath(import.meta.url));
const zones=[{id:'findikli',name:'Saimin Vadisi',level:1}];
const city={x:360,y:360}, merchant={x:390,y:330}, cityRadius=340;
const keeper={x:325,y:430}, slots=['seal','armor','helmet','boots','necklace','earrings'];
const slotNames={seal:'Ruh Mührü',armor:'Zırh',helmet:'Kask',boots:'Ayakkabı',necklace:'Kolye',earrings:'Küpe'};
const bagCapacity=45,storageCapacity=90;
const sizes={seal:[1,2],armor:[2,3],helmet:[2,2],boots:[2,2],necklace:[1,2],earrings:[1,1]};
function layout(bag,gear,rows){
 const cells=Array(5*rows).fill(null), entries=[];
 const objects=[...(gear||[]).map(g=>({key:'g:'+g.id,size:sizes[g.slot||'seal']||[1,2]})),
  ...Object.entries(bag||{}).filter(([,n])=>n>0).map(([k])=>({key:'i:'+k,size:[1,1]}))];
 objects.sort((a,b)=>b.size[1]-a.size[1]||b.size[0]-a.size[0]);
 for(const obj of objects){
  let [w,h]=obj.size,placed=false;
  for(let y=0;y<=rows-h&&!placed;y++)for(let x=0;x<=5-w&&!placed;x++){
   let indexes=[];for(let dy=0;dy<h;dy++)for(let dx=0;dx<w;dx++)indexes.push((y+dy)*5+x+dx);
   if(indexes.some(i=>cells[i]!==null))continue;
   for(let i of indexes)cells[i]=obj.key;
   entries.push({key:obj.key,x,y,w,h});placed=true;
  }
  if(!placed)return null;
 }
 return entries;
}
function inventoryGear(p){return (p.gear||[]).filter(g=>!worn(p,g))}
function fitsBag(p,bag=p.bag,gear=inventoryGear(p)){return !!layout(bag,gear,9)}
function fitsStorage(bag,gear){return !!layout(bag,gear,18)}
function starterEquipment(p){
 initLife(p);
 if(p.loadoutVersion===1)return;
 p.equipment??={};p.gear??=[];
 for(const slot of slots.slice(1)){
  if(p.equipment[slot])continue;
  let g={id:randomUUID(),slot,name:'Başlangıç '+slotNames[slot],power:0,vitality:0,up:0};
  p.gear.push(g);p.equipment[slot]=g.id;
 }
 p.loadoutVersion=1;
}
function distanceFromCity(x,y){return Math.hypot(x-city.x,y-city.y)}
const wallPoints=Array.from({length:8},(_,i)=>[15.5*Math.cos(i*Math.PI/4),15.5*Math.sin(i*Math.PI/4)]);
function wallBlocked(x,y){
 let a=(x-city.x)/20,b=(y-city.y)/20;
 if(Math.hypot(a,b)>18)return false;
 for(let i=0;i<8;i++){
  let [x1,y1]=wallPoints[i],[x2,y2]=wallPoints[(i+1)%8],dx=x2-x1,dy=y2-y1;
  if(Math.hypot(a-x1,b-y1)<1.8)return true;
  let t=Math.max(0,Math.min(1,((a-x1)*dx+(b-y1)*dy)/(dx*dx+dy*dy)));
  if(i===0&&Math.abs(t-.5)*Math.hypot(dx,dy)<1.55)continue;
  if(Math.hypot(a-x1-t*dx,b-y1-t*dy)<.78)return true;
 }
 return false;
}
function movePlayer(p,dx,dy){
 let steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/8));
 for(let i=0;i<steps;i++){
  let x=Math.max(20,Math.min(4780,p.x+dx/steps)),y=Math.max(20,Math.min(2860,p.y+dy/steps));
  if(!wallBlocked(x,y)){p.x=x;p.y=y}
  else{
   if(!wallBlocked(x,p.y))p.x=x;
   if(!wallBlocked(p.x,y))p.y=y;
  }
 }
}
function regionLevel(x,y){return Math.min(60,1+Math.floor(Math.max(0,distanceFromCity(x,y)-cityRadius)/550))}
const classes={
 vanguard:{name:'Muhafız',hp:155,damage:17,skill:34,range:105,color:'#e7b66e'},
 arcanist:{name:'Arkanist',hp:100,damage:20,skill:44,range:250,color:'#ae95ff'},
 ranger:{name:'Gezgin',hp:115,damage:18,skill:38,range:210,color:'#66d5a6'},
 mystic:{name:'Mistik',hp:120,damage:16,skill:32,range:190,color:'#74c9ef'}
};
const items={shard:'Mana Parçası',ore:'Vaditaşı',essence:'Öz Kristali',relic:'Kadim Mühür'};
const file=process.env.WORLD_FILE?path.resolve(process.env.WORLD_FILE):path.join(ROOT,'world.json');
let saved={players:{},orders:[]};
try{saved=JSON.parse(fs.readFileSync(file,'utf8'))}catch(e){
 if(e.code!=='ENOENT'){console.error('Oyun kaydı okunamadı. Kayıt dosyasını kontrol edin.',e.message);process.exit(1)}
}
const players=saved.players, orders=saved.orders, clients=new Map(), mobs=[];
const chatLog=[],chatCursors=new Map(),lastChatAt=new Map();let chatSequence=0;
const life=new LifeSkillSystem(fitsBag,gearBonus,save);
let nextMob=0;
function spawn(z,near){
 const id=++nextMob;let x,y;
 do{
  x=near?Math.max(20,Math.min(4780,near.x+(Math.random()-.5)*300)):30+Math.random()*4740;
  y=near?Math.max(20,Math.min(2860,near.y+(Math.random()-.5)*300)):30+Math.random()*2820;
 }while(distanceFromCity(x,y)<cityRadius+35);
 const level=regionLevel(x,y),hp=55+level*8;
 return {id,z,x,y,level,hp,max:hp,attack:0,aggro:null,strikeAt:0,swingStart:0,damageEvent:null};
}
for(let i=0;i<200;i++)mobs.push(i<45?spawn('findikli',{x:700+Math.random()*500,y:350+Math.random()*450}):spawn('findikli'));
for(const p of Object.values(players)){
 if(p.worldVersion!==3){if(p.worldVersion!==2||Math.hypot(p.x-150,p.y-150)<300){p.x=city.x;p.y=city.y}p.zone='findikli';p.worldVersion=3}
 p.bag??={};p.bag.healthPotion??=0;p.bag.manaPotion??=0;
 p.equipment??={};p.storage??={bag:{},gear:[]};p.gear??=[];
 for(const g of p.gear)g.slot??='seal';
 starterEquipment(p);
}
function worn(p,g){return (g.slot||'seal')==='seal'?p.equipped===g.id:p.equipment?.[g.slot]===g.id}
function gearBonus(p,key){return (p.gear||[]).filter(g=>worn(p,g)).reduce((n,g)=>n+(g[key]||0),0)}
function used(bag,gear){return Object.values(bag||{}).filter(n=>n>0).length+(gear||[]).reduce((n,g)=>{let [w,h]=sizes[g.slot||'seal']||[1,2];return n+w*h},0)}
function bagUsed(p){return used(p.bag,(p.gear||[]).filter(g=>!worn(p,g)))}
function maxhp(p){return classes[p.cls].hp+(p.level-1)*8+p.up*5+p.talents*3+gearBonus(p,'vitality')}
function xpNeeded(level){return Math.round(100*Math.pow(1.19,level-1))}
function save(){fs.writeFileSync(file,JSON.stringify({players,orders}));}
function state(p,includeStorage=false){return {...p,life:life.view(p,Date.now()),token:undefined,input:undefined,last:undefined,storage:includeStorage?p.storage:undefined,maxHp:maxhp(p),xpNext:xpNeeded(p.level),bagUsed:bagUsed(p),bagCapacity,storageCapacity,storageUsed:includeStorage?used(p.storage?.bag,p.storage?.gear):undefined,inventoryLayout:layout(p.bag,inventoryGear(p),9)||[],storageLayout:includeStorage?layout(p.storage?.bag,p.storage?.gear,18)||[]:undefined}}
function publicState(p){return {work:life.view(p,Date.now()).job,id:p.id,name:p.name,cls:p.cls,x:p.x,y:p.y,level:p.level,hp:p.hp,maxHp:maxhp(p),effect:p.effect,damageEvent:p.damageEvent}}
function send(res,obj,code=200){res.writeHead(code,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(obj))}
function act(p,a){
 const c=classes[p.cls], now=Date.now();
 if(a.type==='butcher')return life.start(p,a.corpse,now);
 if(a.type==='cancelGather'||a.type==='jump'){life.cancel(p,now);return}
 if(['dodge','attack','skill'].includes(a.type))life.cancel(p,now);
 if(a.type==='chat'){
  let text=String(a.text||'').replace(/[\r\n]+/g,' ').trim();
  if(!text||text.length>180)return {error:'Mesaj 1–180 karakter olmalı.'};
  if(now-(lastChatAt.get(p.id)||0)<800)return {error:'Yeni mesaj için biraz bekle.'};
  lastChatAt.set(p.id,now);chatLog.push({id:randomUUID(),seq:++chatSequence,name:p.name,text,at:now});
  if(chatLog.length>50)chatLog.shift();return;
 }
 if(a.type==='transfer'){
  if(distanceFromCity(p.x,p.y)>=cityRadius&&Math.hypot(p.x-keeper.x,p.y-keeper.y)>200)return {error:'Depocuya yaklaş.'};
  p.storage??={bag:{},gear:[]};p.storage.bag??={};p.storage.gear??=[];p.equipment??={};
  const deposit=a.direction==='deposit';
  if(!deposit&&a.direction!=='withdraw')return {error:'Geçersiz aktarım.'};
  const from=deposit?{bag:p.bag,gear:p.gear}:p.storage,to=deposit?p.storage:{bag:p.bag,gear:p.gear};
  const free=deposit?storageCapacity-used(to.bag,to.gear):bagCapacity-bagUsed(p);
  if(a.kind==='gear'){
   const i=from.gear.findIndex(g=>g.id===a.id);
   if(i<0||free<1||(deposit&&worn(p,from.gear[i])))return {error:'Eşya taşınamıyor.'};
   let candidate=from.gear[i];
   if(deposit?!fitsStorage(to.bag,[...to.gear,candidate]):!fitsBag(p,p.bag,[...inventoryGear(p),candidate]))return {error:'Yeterli boş hücre yok.'};
   to.gear.push(...from.gear.splice(i,1));
  }else if(a.kind==='item'&&['shard','ore','essence','relic','healthPotion','manaPotion',...Object.keys(products)].includes(a.item)){
   const n=from.bag[a.item]||0;if(!n||(!(to.bag[a.item]>0)&&free<1))return {error:'Eşya yok veya alan dolu.'};
   to.bag[a.item]=(to.bag[a.item]||0)+n;from.bag[a.item]=0;
  }return {ok:true};
 }
 if(a.type==='autoTarget'){
  return;
 }
 if(a.type==='buyPotion'){
  let price={healthPotion:30,manaPotion:25}[a.item];
  if(!price||Math.hypot(p.x-merchant.x,p.y-merchant.y)>140||p.gold<price)return;
  if(!fitsBag(p,{...p.bag,[a.item]:(p.bag[a.item]||0)+1}))return;
  p.gold-=price;p.bag[a.item]=(p.bag[a.item]||0)+1;return;
 }
 if(a.type==='usePotion'){
  if(!['healthPotion','manaPotion'].includes(a.item)||!(p.bag[a.item]>0)||now<(p.potionReady||0))return;
  if(a.item==='healthPotion'){if(p.hp>=maxhp(p))return;p.hp=Math.min(maxhp(p),p.hp+65)}
  else {if(p.mana>=100)return;p.mana=Math.min(100,p.mana+45)}
  p.bag[a.item]--;p.potionReady=now+6000;p.effect={x:p.x,y:p.y,until:now+700,kind:a.item};return;
 }
 if(a.type==='input'){
  if(Number.isFinite(a.seq)&&a.seq<(p.inputSeq||0))return;
  if(Number.isFinite(a.seq))p.inputSeq=a.seq;
  p.input={x:Math.max(-1,Math.min(1,+a.x||0)),y:Math.max(-1,Math.min(1,+a.y||0))};p.last=now;if(p.input.x||p.input.y)life.cancel(p,now);return;
 }
 if(a.type==='dodge'){
  const x=Math.max(-1,Math.min(1,+a.x||0)),y=Math.max(-1,Math.min(1,+a.y||0)),d=Math.hypot(x,y);
  if(d&&(p.stamina??100)>=30&&now>=(p.dodgeReady||0)){
   let fromX=p.x,fromY=p.y;
   movePlayer(p,x/d*85,y/d*85);
   p.effect={kind:'dodge',fromX,fromY,x:p.x,y:p.y,start:now,until:now+550};
   p.stamina=(p.stamina??100)-30;p.dodgeReady=now+700;
  }return;
 }
 if(a.type==='attack'||a.type==='skill'){
  const skill=a.type==='skill';
  if(now<(skill?p.skillReady:p.hitReady))return;
  if(skill&&p.mana<15)return;
  let m=(typeof a.target==='string'?life.lambs:mobs).find(m=>m.id===a.target&&m.state!=='Hidden'&&m.z===p.zone&&m.hp>0);
  if(!m||Math.hypot(m.x-p.x,m.y-p.y)>c.range+(skill?(p.cls==='ranger'?110:65):0))return;
  if(skill){p.mana-=15;p.skillReady=now+4000}else p.hitReady=now+750;
  const damage=Math.round((skill?c.skill:c.damage)+p.level*2+p.up*3+p.talents*2+(p.power||0)*3+gearBonus(p,'power'));
  life.strike(p,m,skill?damage:Math.min(damage,lifeConfig.lightHit),now);
  p.effect={x:m.x,y:m.y,fromX:p.x,fromY:p.y,start:now,until:now+(skill?900:450),skill,kind:p.cls};
  if(m.kind==='lamb')return;
  m.hp-=damage;m.damageEvent={amount:damage,start:now};
  if(skill&&p.cls==='mystic')p.hp=Math.min(maxhp(p),p.hp+25+p.level*2);
  if(skill&&p.cls==='vanguard')p.guardUntil=now+3500;
  if(skill&&p.cls==='arcanist'){
   for(const other of mobs)if(other!==m&&other.z===m.z&&Math.hypot(other.x-m.x,other.y-m.y)<95)
    other.hp=Math.max(1,other.hp-12-p.level*2);
  }
  m.aggro=p.id;
  if(m.hp<=0){
   p.xp+=35+m.level*6;let gold=12+m.level+Math.floor(Math.random()*15);p.gold+=gold;
   const drops=[];
   const addStack=k=>{if(fitsBag(p,{...p.bag,[k]:(p.bag[k]||0)+1})){p.bag[k]=(p.bag[k]||0)+1;drops.push(items[k]||({healthPotion:'Can İksiri',manaPotion:'Mana İksiri'})[k])}};
   const keys=Object.keys(items);if(Math.random()<0.8)addStack(keys[Math.floor(Math.random()*keys.length)]);
   if(Math.random()<0.18)addStack('healthPotion');
   if(Math.random()<0.14)addStack('manaPotion');
   if(Math.random()<0.25&&bagUsed(p)<bagCapacity){
    p.gear??=[];let rarity=Math.random()<0.12?'Kadim':'Nadir',scale=rarity==='Kadim'?3:1;
    const slot=slots[1+Math.floor(Math.random()*(slots.length-1))];
    const g={id:randomUUID(),slot,name:rarity+' '+slotNames[slot],power:scale*(1+Math.floor(Math.random()*3)),vitality:scale*5,up:0};
    if(fitsBag(p,p.bag,[...inventoryGear(p),g])){p.gear.push(g);drops.push(g.name)}
   }
   p.lootNotice={id:randomUUID(),items:drops,gold};
   while(p.xp>=xpNeeded(p.level)){p.xp-=xpNeeded(p.level);p.level++;p.hp=maxhp(p)}
   Object.assign(m,spawn(m.z,m));
  }return;
 }
 if(a.type==='upgrade'&&p.gold>=50*(p.up+1)&&p.up<20&&(p.bag.shard||0)>=1){
  p.gold-=50*(p.up+1);p.bag.shard--;p.up++;let g=p.gear?.find(g=>g.id===p.equipped);if(g)g.up=p.up;p.hp=maxhp(p);return;
 }
 if(a.type==='equip'){
  let g=p.gear?.find(g=>g.id===a.id);if(g){let slot=g.slot||'seal';p.equipment??={};
   if(slot==='seal'){p.equipped=g.id;p.up=g.up}else p.equipment[slot]=g.id;
   p.hp=Math.min(p.hp,maxhp(p))}return;
 }
 if(a.type==='talent'&&p.pointsSpent<p.level-1&&['power','vitality','focus'].includes(a.branch)){
  p[a.branch]=(p[a.branch]||0)+1;p.talents++;p.pointsSpent++;p.hp=maxhp(p);return;
 }
 if(a.type==='list'){
  const n=Number(a.qty),price=Number(a.price);
  if(!(items[a.item]||products[a.item])||!Number.isInteger(n)||n<1||n>999||!Number.isInteger(price)||price<1||price>1000000||(p.bag[a.item]||0)<n)return;
  p.bag[a.item]-=n;orders.push({id:randomUUID(),seller:p.id,name:p.name,item:a.item,qty:n,price});return;
 }
 if(a.type==='listGear'){
  let price=Number(a.price),i=p.gear?.findIndex(g=>g.id===a.id)??-1;
  if(i<0||worn(p,p.gear[i])||!Number.isInteger(price)||price<1||price>1000000)return;
  let [gear]=p.gear.splice(i,1);orders.push({id:randomUUID(),seller:p.id,name:p.name,gear,qty:1,price});return;
 }
 if(a.type==='buy'){
  const o=orders.find(o=>o.id===a.id);if(!o||o.seller===p.id||p.gold<o.price)return;
  if(o.gear?!fitsBag(p,p.bag,[...inventoryGear(p),o.gear]):!fitsBag(p,{...p.bag,[o.item]:(p.bag[o.item]||0)+1}))return;
  p.gold-=o.price;if(o.gear){p.gear??=[];p.gear.push(o.gear)}else p.bag[o.item]=(p.bag[o.item]||0)+1;
  if(players[o.seller])players[o.seller].gold+=o.price;
  if(--o.qty<=0)orders.splice(orders.indexOf(o),1);return;
 }
 if(a.type==='cancel'){
  const i=orders.findIndex(o=>o.id===a.id&&o.seller===p.id);if(i>=0){let o=orders[i];
   if(o.gear?!fitsBag(p,p.bag,[...inventoryGear(p),o.gear]):!fitsBag(p,{...p.bag,[o.item]:(p.bag[o.item]||0)+o.qty}))return;
   if(o.gear){p.gear??=[];p.gear.push(o.gear)}else p.bag[o.item]=(p.bag[o.item]||0)+o.qty;orders.splice(i,1)}return;
 }
}
const server=http.createServer(async(req,res)=>{
 try{
 const url=new URL(req.url,'http://localhost');
 if(req.method==='POST'&&['/join','/action'].includes(url.pathname)){
  let body='';for await(const chunk of req){body+=chunk;if(body.length>12000){res.writeHead(413);res.end();return}}
  let a;try{a=JSON.parse(body)}catch{return send(res,{error:'Geçersiz veri'},400)}
  if(url.pathname==='/join'){
   let p=Object.values(players).find(p=>p.token===a.token&&a.token),created=false;
   if(!p){
    if(!classes[a.cls]||!String(a.name||'').trim())return send(res,{error:'İsim ve sınıf seçin'},400);
    const id=randomUUID(),g={id:randomUUID(),slot:'seal',name:'Başlangıç Ruh Mührü',power:0,vitality:0,up:0};p=players[id]={id,token:randomUUID(),name:String(a.name).trim().slice(0,20),cls:a.cls,zone:'findikli',worldVersion:3,x:city.x,y:city.y,level:1,xp:0,hp:classes[a.cls].hp,mana:100,gold:150,up:0,talents:0,pointsSpent:0,gear:[g],equipped:g.id,equipment:{},storage:{bag:{},gear:[]},bag:{shard:2,ore:0,essence:0,relic:0,healthPotion:3,manaPotion:3}};
    created=true;
   }
   try{starterEquipment(p);save()}catch(e){if(created)delete players[p.id];throw e}
   return send(res,{token:p.token,id:p.id,classes,items:{...items,...products},zones});
  }
  let p=Object.values(players).find(p=>p.token===a.token&&a.token);
  if(!p)return send(res,{error:'Oturum bulunamadı'},401);
  const result=act(p,a);if(result?.error)return send(res,result,400);
  if(!['input','attack','skill','dodge','chat'].includes(a.type))save();return send(res,{ok:true});
 }
 if(url.pathname==='/events'){
  let p=Object.values(players).find(p=>p.token===url.searchParams.get('token'));
  if(!p){res.writeHead(401);res.end();return}
  res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache','Connection':'keep-alive'});
  res.write(': connected\n\n');clients.set(res,p);chatCursors.set(res,Math.max(0,chatSequence-20));
  req.on('close',()=>{clients.delete(res);chatCursors.delete(res);if(![...clients.values()].includes(p))life.cancel(p);p.input={x:0,y:0}});return;
 }
 if(url.pathname.startsWith('/assets/models/')){
  let relative;try{relative=decodeURIComponent(url.pathname.slice('/assets/models/'.length))}catch{res.writeHead(400);res.end();return}
  const root=path.join(ROOT,'assets','models'),file=path.resolve(root,relative);
  const types={'.glb':'model/gltf-binary','.gltf':'model/gltf+json','.bin':'application/octet-stream',
   '.json':'application/json; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp'};
  const type=types[path.extname(file).toLowerCase()];
  if(!file.startsWith(root+path.sep)||!type||!fs.existsSync(file)||!fs.statSync(file).isFile()){
   res.writeHead(404);res.end();return;
  }
  res.writeHead(200,{'Content-Type':type});fs.createReadStream(file).pipe(res);return;
 }
 if(url.pathname.startsWith('/three/')){
  const base=path.join(ROOT,'node_modules','three');
  const rel=decodeURIComponent(url.pathname.slice('/three/'.length)),file=path.resolve(base,rel);
  if(!file.startsWith(base+path.sep)||!file.endsWith('.js')||!fs.existsSync(file)||!fs.statSync(file).isFile()){
   res.writeHead(404);res.end();return;
  }
  res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8'});fs.createReadStream(file).pipe(res);return;
 }
 if(url.pathname==='/assets/surfaces.bin'){
  res.writeHead(200,{'Content-Type':'application/octet-stream'});
  fs.createReadStream(path.join(ROOT,'assets','surfaces.bin')).pipe(res);return;
 }
 const assets={'/life-config.js':'life-config.js','/':'index.html','/app.js':'app.js',
  '/art-direction.js':'art-direction.js',
  '/style.css':'style.css','/three-scene.js':'three-scene.js','/world-geometry.js':'world-geometry.js',
  '/terrain-worker.js':'terrain-worker.js','/mesh-arrays.js':'mesh-arrays.js',
  '/ui-theme.css':'ui-theme.css','/ui-interface.js':'ui-interface.js'};
 const f=assets[url.pathname];if(!f){res.writeHead(404);res.end();return}
 res.writeHead(200,{'Content-Type':f.endsWith('.js')?'text/javascript; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/html; charset=utf-8'});res.end(fs.readFileSync(path.join(ROOT,f)));
 }catch(e){
  console.error('İstek tamamlanamadı:',e.message);
  if(res.headersSent){res.end();return}
  send(res,{error:'Sunucu işlemi tamamlayamadı. Kayıt dosyasının yazılabilir olduğunu kontrol edin.'},500);
 }
});
let tick=0;
setInterval(()=>{
 const now=Date.now(), online=[...new Set(clients.values())];
 for(const p of online){
  const v=p.input&&now-p.last<1200?p.input:{x:0,y:0};const mag=Math.hypot(v.x,v.y)||1;
  movePlayer(p,v.x/mag*5,v.y/mag*5);
  if(tick%20===0){p.mana=Math.min(100,p.mana+4+(p.focus||0));p.hp=Math.min(maxhp(p),p.hp+2+(p.vitality||0));p.stamina=Math.min(100,(p.stamina??100)+18)}
 }
 if(tick%4===0)for(const m of mobs){
  if(!m.aggro&&tick%40===0){
   let x=Math.max(20,Math.min(4780,m.x+(Math.random()-.5)*12)),y=Math.max(20,Math.min(2860,m.y+(Math.random()-.5)*12));
   if(distanceFromCity(x,y)>cityRadius+15){m.x=x;m.y=y}
  }
  const p=online.find(p=>p.id===m.aggro&&p.zone===m.z);
  if(p){let d=Math.hypot(p.x-m.x,p.y-m.y);
   if(distanceFromCity(p.x,p.y)<cityRadius){m.aggro=null;continue}
   if(m.strikeAt&&now>=m.strikeAt){
    if(d<=65){
     let amount=Math.round((7+m.level)*(now<(p.guardUntil||0)?0.35:1));
     life.cancel(p,now);p.hp=Math.max(0,p.hp-amount);p.damageEvent={id:randomUUID(),amount,start:now};
    }
    m.strikeAt=0;
    if(p.hp<=0){p.zone='findikli';p.x=city.x;p.y=city.y;p.hp=maxhp(p);p.mana=100;m.aggro=null}
   }else if(m.strikeAt){continue}
   else if(d>55&&d<480){let x=m.x+(p.x-m.x)/d*5,y=m.y+(p.y-m.y)/d*5;
    if(distanceFromCity(x,y)>=cityRadius+5){m.x=x;m.y=y}else m.aggro=null}
   else if(d<=55&&now>m.attack&&!m.strikeAt){
    m.swingStart=now;m.strikeAt=now+350;m.attack=now+1800;
   }else if(d>=480)m.aggro=null;
  }
 }
 life.step(online,now,.05);
 if(tick%2===0)for(const [res,p] of clients){
  const nearStorage=distanceFromCity(p.x,p.y)<cityRadius||Math.hypot(p.x-keeper.x,p.y-keeper.y)<=200;
  const payload={me:{...state(p,nearStorage),nearStorage,safe:distanceFromCity(p.x,p.y)<cityRadius,nearMerchant:Math.hypot(p.x-merchant.x,p.y-merchant.y)<=140,region:distanceFromCity(p.x,p.y)<cityRadius?'Saimin Yeri':regionLevel(p.x,p.y)<3?'Yeşil Vadi':regionLevel(p.x,p.y)<8?'Sisli Orman':'Yüksek Yayla',regionLevel:regionLevel(p.x,p.y)},players:online.filter(q=>q.id!==p.id&&Math.hypot(q.x-p.x,q.y-p.y)<900).map(publicState),mobs:mobs.filter(m=>Math.hypot(m.x-p.x,m.y-p.y)<850).concat(life.nearby(p)),orders,chat:chatLog.filter(m=>m.seq>(chatCursors.get(res)||0))};
  chatCursors.set(res,chatSequence);
  res.write('data: '+JSON.stringify(payload)+'\n\n');
 }
 if(tick%200===0&&online.length)save();tick++;
},50);
process.on('SIGINT',()=>{save();process.exit()});
export const listening=new Promise((resolve,reject)=>{
 const first=Number(process.env.PORT)||3003;
 if(!Number.isInteger(first)||first<1||first>65535){reject(Error('Geçersiz port'));return}
 let port=first;
 const onError=error=>{
  if(error.code==='EADDRINUSE'&&port<Math.min(first+10,65535)){
   port++;server.listen(port,'0.0.0.0');return;
  }
  server.off('error',onError);reject(error);
 };
 server.on('error',onError);
 server.once('listening',()=>{
  server.off('error',onError);
  const actual=server.address().port;
  console.log('Karadeniz Realm http://127.0.0.1:'+actual);resolve(actual);
 });
 server.listen(port,'0.0.0.0');
});
listening.catch(error=>{console.error('Oyun açılamadı:',error.message);process.exitCode=1});
