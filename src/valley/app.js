import {lootConfig as mineralColors} from '../../shared/loot.js';
import {mineSites} from '../../shared/mine-sites.js';
import {miningConfig as mining} from '../../shared/miningConfig.js';
let lastPick='';
function strikeSound(ctx,wood=false){
 if(!ctx||ctx.state!=='running')return;
 const t=ctx.currentTime;
 for(const hz of wood?[96,182,323]:[180,1140,2610]){
  const o=ctx.createOscillator(),g=ctx.createGain();
  o.type='triangle';o.frequency.value=hz;g.gain.setValueAtTime(.085,t);
  g.gain.exponentialRampToValueAtTime(.0001,t+.22);
  o.connect(g).connect(ctx.destination);o.start(t);o.stop(t+.24);
 }
}
import {lootUI} from './loot-ui.js';
import {clickRoute} from './click-route.js';
import {setupFrames} from './frame-settings.js';
import {FramePacer,performanceConfig as perf} from './frame-budget.js';
import {AtlasMarkers} from './atlas-markers.js';
import {bound,keyLabel,physical,actionFor,setupBindings} from './keybinds.js';
import {atlasBase} from './atlas-base.js';
import {fishingSpot} from './world-geometry.js';
import {fishingHUD,reel} from './fishing.js';
import {fishing as F} from '../../shared/fishing.js';
import {bladeTarget,limitPitch} from './aiming.js';
import {updateAbilities} from './abilities.js';
import {sprintTap,modes,nearestIsoEnemy,selectedTarget,movementFilter} from './controls.js';
import {config as C,bounds,trader,trees} from './life-config.js';
import {GameInterface} from './ui-interface.js';
const $=id=>document.getElementById(id);
let interfaceUI=null,inventoryFilter='all';
import {io} from 'socket.io-client';
import {drawWorkshop} from './workshop.js';
const invite=new URLSearchParams(location.hash.slice(1)).get('davet');
const socket=io({auth:{zone:'valley',invite},autoConnect:false});
import {roster} from './roster.js';
import {focusSlot,drawKit} from './kit.js';
import './kit.css';
import {renderGrid as drawGrid,bindFilters,drawSales,potionNames} from './inventory-grid.js';
import {hideCard,sortControls} from './item-card.js';
const syncSort=sortControls(action);
import './menu.css';
import {townUI,interact} from './town-ui.js';
let character=null,block=false,crouch=false;
const locked=()=>document.pointerLockElement===$('game');
// Native Escape may release the pointer before keydown, or consume the key.
let aiming=false,unlockTimer,requesting=false,ignoreUnlockUntil=0;
function aimState(on){
 aiming=on;
 $('reticle').hidden=!on;
 canvas.style.cursor=on?'none':'';
 if(on)mouse={x:canvas.width/2,y:canvas.height*.48};
}
function release(){
 clearTimeout(unlockTimer);aimState(false);block=false;
 if(locked())document.exitPointerLock();
}
async function lock(){
 if(scene.tactical||activeTab||!active)return;
 aimState(true);
 if(locked()||requesting)return;
 requesting=true;
 try{await canvas.requestPointerLock?.()}
 catch{/* Escape can suppress immediate recapture. Keep centered aim until the next gesture. */}
 finally{requesting=false}
}
let restoreLoot=false;
const loot=lootUI(socket,()=>{restoreLoot=aiming;release();stopInput()},()=>{
 canvas.focus();if(restoreLoot)lock();restoreLoot=false;
});
function menu(){
 loot.close(false);
 release();closePanel(false);closeService();socket.disconnect();if(scene?.ready)scene.sync(null,colors);active=false;character=null;data=meta=target=dest=pendingService=mouse=null;
 pendingRoute=[];keys.clear();crouch=false;lastBag=lastStorage=lastDamage='';motion={x:0,y:0,since:performance.now()};
 $('overlay').classList.remove('hidden');$('townHint').textContent='';joinStatus(graphicsProblem);
 roster(r=>{
  if(graphicsProblem)return;
  setMode('shoulder');
  character={username:r.username,password:r.password,characterId:r.characterId};
  joinStatus('Fındıklı’ya bağlanılıyor…');socket.disconnect().connect();
 },invite);
}
let data=null,meta=null,target=null,keys=new Set(),dest=null,active=false,pendingService=null,graphicsProblem='';

let snapshotAt=performance.now(),motion={x:0,y:0,since:performance.now()};
let pendingRoute=[];
const colors={ranger:'#66d5a6'};
function toast(s){$('toast').textContent=s;$('toast').style.display='block';clearTimeout(toast.t);toast.t=setTimeout(()=>$('toast').style.display='none',2200)}

function joinStatus(message){$('joinStatus').textContent=message}
function action(type,extra={}){
 if(!active||!socket.connected)return;
 if(type==='input')socket.emit('move',extra);
 else if(type==='attack'||type==='skill')socket.emit('attack_enemy',{skillSlot:type==='skill'?'q':'basic',...extra});
 else socket.emit('valley_action',{type,...extra});
}
$('returnMenu').onclick=menu;
$('resumeGame').onclick=()=>{closePanel(false);lock()};
$('sensitivity').value=localStorage.getItem('lookSpeed')||4;
$('reverseY').checked=localStorage.getItem('lookReverse')==='true';
$('sensitivity').oninput=e=>localStorage.setItem('lookSpeed',e.target.value);
$('reverseY').onchange=e=>localStorage.setItem('lookReverse',e.target.checked);
socket.on('connect',()=>socket.emit('select_class',{...character,zone:'valley'},response=>{
 if(response.error){
  socket.disconnect();
  return joinStatus(response.error);
 }
 meta=response;
}));
socket.on('connect_error',err=>joinStatus(err.message==='Davet gecersiz.'?'Davet geçersiz. Güncel bağlantıyı aç.':'Sunucuya ulaşılamadı. Bağlantını kontrol et.'));
socket.on('game:error',toast);
socket.on('game:toast',toast);
socket.on('disconnect',()=>{loot.close(false);release();if(activeTab)closePanel(false);held.clear();discardDialog.close();active=false;meta=null;keys.clear();dest=pendingService=null;
 pendingRoute.length=0;block=crouch=false;motion.x=motion.y=0;$('overlay').classList.remove('hidden');joinStatus('Yeniden bağlanılıyor…')});
// Local visual preview only. No server action or collectible entries.
const previewRank={efsanevi:4,kadim:5}[new URLSearchParams(location.search).get('ganimet')];
let previewDrop;
socket.on('state_snapshot',snapshot=>{
 if(!meta)return;
 data=snapshot;snapshotAt=performance.now();
 if(Number.isInteger(previewRank)){
  const yaw=scene?.yaw||0;
  if(!active)previewDrop={dropId:'preview',position:{x:data.me.x-55*Math.sin(yaw),y:data.me.y-55*Math.cos(yaw)},
   rank:previewRank,createdAt:data.serverNow,expiresAt:data.serverNow+20000,available:false};
  if(previewDrop&&data.serverNow<previewDrop.expiresAt)data.drops=[...(data.drops||[]),previewDrop];
 }
 if(document.hidden&&active)return;
 const atlasOpen=activeTab==='atlas'&&!document.hidden;
 const refresh=atlasOpen&&atlasMarkers.begin(data.me,snapshotAt);
 if(scene?.ready)scene.sync(data,colors,refresh?atlasMarkers:null);
 if(atlasOpen&&(atlasMarkers.removeFallen(snapshot.fallenIds)||refresh))drawMap();
 update();
 if(!active){
   const roster=JSON.parse(localStorage.getItem('saim-characters')||'[]');
   const record=roster.find(r=>r.id===character?.characterId);
   if(record){record.level=data.me.level;localStorage.setItem('saim-characters',JSON.stringify(roster))}
   shouldSend=movementFilter();
   active=true;
   $('overlay').classList.add('hidden');
   canvas.focus();
   if(!scene.tactical)lock();
   toast(scene.tactical?'Sol tıkla yürü veya hedef seç.':keyLabel('g')+' konuş · '+keyLabel('v')+' kamera · '+keyLabel('x')+' imleç');
 }
});

let lastBag='',lastStorage='';
let lastDamage='',inputSequence=Date.now()*1000;
function renderGrid(el,p,storage,onSelect){
 drawGrid(el,p,storage,onSelect,inventoryFilter);
}
const discardDialog=$('discardDialog');
$('discardCancel').onclick=()=>discardDialog.close();
discardDialog.onclose=()=>{delete discardDialog.dataset.key};
$('discardForm').onsubmit=e=>{
 e.preventDefault();
 const key=discardDialog.dataset.key,qty=$('discardQty').valueAsNumber;
 if(!discardDialog.open||!key||!Number.isSafeInteger(qty)||qty<1||qty>Number($('discardQty').max))return;
 discardDialog.close();
 action('discard',{key,qty});
};
function askDiscard(key,info){
 const count=info.gear?1:info.qty;
 discardDialog.dataset.key=key;
 $('discardName').textContent=info.name+(info.gear?' +'+info.gear.up:' × '+count);
 $('discardQty').max=count;$('discardQty').value=1;
 $('discardAmount').hidden=count===1;
 discardDialog.showModal();
}
function renderBag(p){
 $('itemDetail').textContent='Ayrıntılar için bir eşya seç.';
 syncSort(p,inventoryFilter);
 renderGrid($('bagGrid'),p,false,(key,info)=>{
  const detail=$('itemDetail');detail.replaceChildren();
  let label=document.createElement('span');label.textContent=info.name+' · '+(info.desc||'Adet '+info.qty);detail.append(label);
  const add=(title,fn)=>{let b=document.createElement('button');b.textContent=title;b.onclick=fn;detail.append(b)};
  if(info.gear){
   add('Kuşan',()=>{focusSlot(info.gear.slot||'seal',true);action('equip',{id:info.gear.id})});
  }else if(info.kit){
   add('Kuşan',()=>{focusSlot(info.kit.slot);socket.emit('equip_item',{slot:info.kit.slot,itemId:info.item})});
  }else if(info.item==='grilledChop')add('Ye · 10 dk +%15 hasar',()=>action('eatChop'));
  else if(potionNames[info.item])add('Kullan',()=>potion(info.item));
  add('Sil',()=>askDiscard(key,info));
 });
}
bindFilters(filter=>{
 inventoryFilter=filter;
 if(data?.me)renderBag(data.me);
});
function transfer(key,direction){
 if(!key)return;
 action('transfer',key.startsWith('g:')?{direction,kind:'gear',id:key.slice(2)}:{direction,kind:'item',item:key.slice(2)});
}
function renderStorage(p){
 renderGrid($('storageBag'),p,false,key=>transfer(key,'deposit'));
 renderGrid($('storageGrid'),p,true,key=>transfer(key,'withdraw'));
 $('storageBag').ondragover=e=>e.preventDefault();$('storageBag').ondrop=e=>{e.preventDefault();transfer(e.dataTransfer.getData('text/plain'),'withdraw')};
 $('storageGrid').ondragover=e=>e.preventDefault();$('storageGrid').ondrop=e=>{e.preventDefault();transfer(e.dataTransfer.getData('text/plain'),'deposit')};
}
function setText(id,value){let el=$(id),text=String(value);if(el.textContent!==text)el.textContent=text}
let lastMapDraw=0,lastGather='',audio;
window.addEventListener('pointerdown',()=>{if(window.AudioContext){audio??=new AudioContext();audio.resume().catch(()=>{})}},{once:true});
const sounds=new Map();
function castYaw(){return scene.yaw+Math.PI}
function readyToCast(p){
 return !p.life.cast&&!p.life.job&&!p.life.mine&&!p.life.tree&&!p.life.corpse&&!p.life.nearTrader&&
  fishingSpot(p,castYaw());
}
function updateLife(p){
 const life=p.life;if(!life)return;
 $('lifeHud').classList.remove('hidden');
 const knife=p.lifeTool?p.toolDurability+'/'+C.toolMaxDurability:'Yok';
 const remaining=Math.ceil((p.mealUntil-data.serverNow)/1000);
 const food=remaining>0?'  ·  +%15 hasar '+Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0'):p.bag.grilledChop?'  ·  ['+keyLabel('3')+'] Pirzola ×'+p.bag.grilledChop:'';
 setText('lifeHud','Enerji '+Math.floor(p.currentEnergy)+'/'+C.maxEnergy+' · Kazma '+p.pickaxeDurability+' · Balta '+p.axeDurability+' ['+keyLabel('l')+']'+food);
 setText('rodLife',p.rodDurability+'/'+C.toolMaxDurability);
 setText('axeLife',p.axeDurability+'/'+C.toolMaxDurability);setText('treesCut',p.choppedCount);
 const rank=p.gatheringRank+' '+p.gatheringLevel;
 setText('rankName',rank);setText('lifeXp',life.next?p.gatheringXP+' / '+life.next+' Deneyim':'En yüksek seviye');
 $('xpLife').max=life.next||1;$('xpLife').value=life.next?p.gatheringXP:1;
 setText('mastery',life.mastery);setText('energySave','%'+(life.saveChance*100).toFixed(1));
 setText('knife',knife);setText('lambCount',p.butcheredCount);
 setText('fishRank',p.fishingRank+' '+p.fishingLevel+' · '+p.fishingXP+' Deneyim');
 setText('fishCount',p.totalCasts+' / '+Object.values(p.catchesById).reduce((a,b)=>a+b,0));
 const ready=readyToCast(p);
 const ms=life.mining;
 setText('miningRank',p.miningRank+' '+p.miningLevel+' · '+p.miningXP+'/'+(ms?.next||'∞')+' Deneyim');
 setText('miningTool',p.pickaxeDurability+'/100 · '+ms?.mastery+' · %'+Math.round(100*ms?.saveChance)+' tasarruf');
 const vein=mineSites.find(t=>t.id===life.nearMine)?.vein;
 $('gatherLabel').style.color=vein&&!life.tree&&!life.corpse?mineralColors.profiles.find(t=>t.name===vein.rarity).color:'';
 $('gatherBox').classList.toggle('hidden',!!life.cast||!(ready||life.corpse||life.tree||vein));
 if(ready){setText('gatherLabel',F.requireRod&&!p.rodDurability?'Oltanı Erzakçı Selim’de onar':'['+keyLabel('j')+'] Olta At');$('gatherBar').hidden=true}
 if(vein&&!life.tree&&!life.corpse){
  const info=vein.name+' · '+vein.rarity+' · Acemi '+vein.level;
  const job=life.job;
  setText('gatherLabel',job?vein.name+' kazılıyor · Esc ile iptal':!life.mine?info:life.reason?info+' · '+life.reason:'['+keyLabel('chop')+'] Kaz · '+info);
  $('gatherBar').hidden=!job;$('gatherBar').value=job?.progress||0;

 }else if(life.tree){
  setText('gatherLabel',life.job?'Huş kesiliyor · Esc ile iptal':life.reason||keyLabel('chop')+'  Kesilebilir huş · 1 enerji');
  $('gatherBar').hidden=!life.job;$('gatherBar').value=life.job?.progress||0;
 }else if(life.corpse){
  setText('gatherLabel',life.job?'Kasaplık yapılıyor · Esc ile iptal':life.reason||keyLabel('butcher')+'  Kasaplık Yap — Kuzu Cesedi'+(C.requireEnergy?' ('+C.energyCost+' Enerji)':''));
  $('gatherBar').hidden=!life.job;$('gatherBar').value=life.job?.progress||0;
 }
 if(life.job?.chopping){
  const wood=!life.job.mining;
  const i=Math.floor((life.job.progress*life.job.duration-(wood?525.2:442))/(wood?760:600));
  const hit=(life.tree||life.mine)+':'+i;
  if(i>=0&&lastPick!==hit){lastPick=hit;strikeSound(audio,wood)}
 }else lastPick='';
 const n=life.notice;
 if(n&&lastGather!==n.id){
  lastGather=n.id;
  if(Date.now()-n.at<5000)toast(n.error||Object.entries(n.drops).map(([k,v])=>(k==='lambMeat'?'🍖 ':'◆ ')+meta.items[k]+' ×'+v).join(' · ')+'   +'+n.xp+(n.mining?' Madencilik deneyimi': ' Toplama deneyimi')+(n.loggingXP?' · +'+n.loggingXP+' Odunculuk XP':'')+(n.levelUp?'  ↑ '+(n.mining?p.miningRank+' '+p.miningLevel:rank):''));
 }
 for(const m of data.mobs)if(m.kind==='lamb'&&audio&&m.damageEvent&&Date.now()-m.damageEvent.start<400&&sounds.get(m.id)!==m.damageEvent.start){
  sounds.set(m.id,m.damageEvent.start);
  const tone=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime;
  tone.frequency.setValueAtTime(490,t);tone.frequency.exponentialRampToValueAtTime(210,t+.17);
  gain.gain.setValueAtTime(.035,t);gain.gain.exponentialRampToValueAtTime(.0001,t+.2);
  tone.connect(gain).connect(audio.destination);tone.start();tone.stop(t+.21);
 }
}
let lastHud=-Infinity;
function update(){
 const stamp=performance.now();
 const hudDue=stamp-lastHud>=95;
 if(hudDue)lastHud=stamp;
 townUI(data);
 loot.update(data,audio,!!activeTab||!active);
 updateLife(data.me);
 const p=data.me;
 if($('panels').classList.contains('kit-mode'))setText('kitIdentity',p.name+'   ·   Sv. '+p.level+' '+meta.classes[p.cls].name);
 if(!$('panels').classList.contains('hidden')&&!$('kit').classList.contains('hidden')){
  drawKit(p,meta,removeKit,showBag);
  const loadout=JSON.stringify([p.weapon,p.offhand]);
  if(loadout!==previewKey){previewKey=loadout;interfaceUI.showCharacter(scene,p)}
 }
 if(p.damageEvent&&p.damageEvent.id!==lastDamage){
  lastDamage=p.damageEvent.id;
  if(Date.now()-p.damageEvent.start<1000)$('damageFlash').animate([{opacity:.8},{opacity:0}],{duration:480,easing:'ease-out'});
 }

 if(!$('supplyWindow').classList.contains('hidden')){
  if(!p.life.nearTrader)closeService();else renderSales(p);
 }
 if(pendingService&&nearService(pendingService,p)){
  let service=pendingService;pendingService=null;dest=null;openService(service);
 }
 const atEdge=Math.min(p.x-bounds.min,p.y-bounds.min,bounds.maxX-p.x,bounds.maxY-p.y)<28;
 setText('zone',atEdge?'Harita sınırı':p.region||'Saimin Vadisi');setText('levelBadge','BÖLGE '+p.regionLevel);
 setText('count',(data.players.length+1)+' oyuncu');
 setText('name',p.name);setText('className',meta.classes[p.cls].name);
 $('safeBadge').classList.toggle('hidden',!p.safe);
 $('merchantButton').classList.toggle('hidden',!p.nearMerchant);
 $('storageButton').classList.toggle('hidden',!p.nearStorage);
 if(!p.nearMerchant&&!$('shopWindow').classList.contains('hidden'))closeService();
 if(!p.nearStorage&&!$('storageWindow').classList.contains('hidden'))closeService();
 setText('healthCount','Can ×'+(p.bag.healthPotion||0));
 setText('manaCount','Mana ×'+(p.bag.manaPotion||0));
 if(scene.tactical||(!activeTab&&hudDue))target=scene.tactical?selectedTarget(data,target,$("autoTarget").checked):mouse?scene.pick(data.mobs,mouse.x,mouse.y)?.id??null:null;
 $('avatar').style.color=colors[p.cls];setText('lvl',p.level);setText('gold',p.gold);setText('up','+'+p.up);
 if(p.lastArrow&&p.lastArrow.at!==lastArrow&&Math.abs(data.serverNow-p.lastArrow.at)<1400){
  lastArrow=p.lastArrow.at;
  const {zone,amount}=p.lastArrow;
  if(zone!=='body')toast((zone==='head'?'Kafa · ×2':'Kalp · ×1,5')+'   −'+amount);
 }
 if(hudDue||p.lastCast?.at>data.serverNow-150)updateAbilities(p,meta.classes[p.cls].skills,data.serverNow);
 for(const [id,v,max] of [['health',p.hp,p.maxHp],['mana',p.mana,p.maxMana],['stamina',p.stamina??100,100],['xp',p.xp,p.xpNext]]){
  $(id).style.width=Math.max(0,Math.min(100,v/max*100))+'%';setText(id+'Text',Math.ceil(v)+' / '+max);
 }
 let mapNow=performance.now();if(!activeTab&&mapNow-lastMapDraw>=250){
  lastMapDraw=mapNow;interfaceUI?.drawMini(data,scene?.yaw);
 }
 const m=data.mobs.find(m=>m.id===target);
 setText('target',m?(m.kind==='lamb'?'Kuzu · ':m.name+' · ')+Math.ceil(m.hp)+' / '+m.max:'Hedef seçilmedi');

 if($('panels').classList.contains('hidden')&&$('storageWindow').classList.contains('hidden'))return;
 syncSort(p,inventoryFilter);
 const bag=JSON.stringify([p.kit,p.bag,p.gear,p.equipped,p.equipment,p.inventoryLayout,p.bagSort,p.bagFilters]);
 if(bag!==lastBag){
  lastBag=bag;renderBag(p);
 }
 if(!$('panels').classList.contains('hidden')&&!$('workbench').classList.contains('hidden'))drawWorkshop(p,meta,socket,data.serverNow);
 if(!$('storageWindow').classList.contains('hidden')){
  let sig=JSON.stringify([p.bag,p.gear,p.equipped,p.equipment,p.kit,p.storage,p.storageLayout,p.inventoryLayout]);
  if(sig!==lastStorage){lastStorage=sig;renderStorage(p)}
 }
 if($('growth').classList.contains('hidden')||$('panels').classList.contains('hidden'))return;
 setText('upgradeText','Geliştirme +'+p.up+' → +'+(p.up+1)+' · '+(50*(p.up+1))+' altın ve 1 Mana Parçası. Can ve yetenek gücü artar.');
 $('upgrade').disabled=!p.equipped||p.up>=20||p.gold<50*(p.up+1)||!p.bag.shard;
 setText('talentText','Kullanılabilir puan · '+(p.level-1-p.pointsSpent)+'　 Sınıf özelliği · '+document.querySelector('[data-branch="'+meta.classes[p.cls].primaryAttribute+'"]').textContent.split(' · ')[0]);
 for(const b of document.querySelectorAll('[data-branch]')){
  b.dataset.label??=b.textContent;
  const label=b.dataset.label+' · '+p.attributes[b.dataset.branch];
  if(b.textContent!==label)b.textContent=label;
 }
 document.querySelectorAll('[data-branch]').forEach(b=>b.disabled=p.level-1<=p.pointsSpent);
 setText('sealLevel',p.equipped?'+'+p.up:'Mühür takılı değil');
 if(!p.equipped||p.up>=20)setText('upgradeText',p.equipped?'En yüksek seviyeye ulaştın.':'Vadi ekipmanından bir ruh mührü kuşan.');
}
$('upgrade').onclick=()=>action('upgrade');
document.querySelectorAll('[data-branch]').forEach(b=>b.onclick=()=>action('talent',{branch:b.dataset.branch}));
let previewKey='';
function showBag(){document.querySelector('[data-filter=gear]').click();$('bagGrid').scrollTop=0}
function removeKit(extra,slot,id){
 if(inventoryFilter!=='all'&&inventoryFilter!=='gear')showBag();
 if(extra)action('unequip',{id});
 else socket.emit('equip_item',{slot,itemId:null});
}
const atlasMarkers=new AtlasMarkers();
const worldMap=$('worldmap'),mapContext=worldMap.getContext('2d');
let activeTab=null,restorePanelLock=false;
const panelKeys={i:'kit',f:'workbench',l:'growth',m:'atlas'};
function openPanel(tab){
 $('saleDialog').close();
 hideCard();
 editor.cancel();
 if(activeTab==='atlas'&&tab!=='atlas')atlasMarkers.clear();
 // Preserve the original state across tab changes and service panels.
 if(!activeTab)restorePanelLock=!scene.tactical&&(loot.open?restoreLoot:aiming);
 loot.close(false);
 activeTab=tab;
 release();
 pendingService=null;pendingRoute=[];
 $('panels').classList.remove('hidden');
 $('panels').classList.add('character-mode','kit-mode');
 previewKey='';
 if(tab!=='kit')interfaceUI?.closeCharacter();
 document.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('active',x.dataset.tab===tab));
 document.querySelectorAll('#panels .tab').forEach(x=>x.classList.toggle('hidden',x.id!==tab));
 stopInput();if(data)update();if(data&&tab==='atlas'){atlasMarkers.center.set(data.me.x,data.me.y);drawMap()}
}
function closePanel(resume=true){
 clearTimeout(unlockTimer);
 if(activeTab)ignoreUnlockUntil=performance.now()+300;
 $('saleDialog').close();
 hideCard();
 const restore=restorePanelLock;
 restorePanelLock=false;
 if(activeTab==='atlas')atlasMarkers.clear();
 activeTab=null;editor.cancel();
 document.querySelectorAll('#panels .tab').forEach(el=>el.classList.add('hidden'));
 discardDialog.close();$('panels').classList.add('hidden');$('panels').classList.remove('character-mode','kit-mode');interfaceUI?.closeCharacter();
 canvas.focus();
 if(resume&&restore&&active&&!scene.tactical)lock();
}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>openPanel(b.dataset.tab));
document.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>openPanel(b.dataset.open));
$('openMap').onclick=()=>openPanel('atlas');$('closePanel').onclick=()=>closePanel();
function nearService(type,p){return type==='supply'?p.life.nearTrader:type==='storage'?p.nearStorage:p.nearMerchant}
let saleKey='';
function renderSales(p){
 const key=JSON.stringify([p.id,p.inventoryLayout,p.gear,p.kit,p.gold,p.toolDurability,p.axeDurability,p.rodDurability]);
 if(saleKey===key)return;
 saleKey=key;
 setText('saleBalance','Kesende '+p.gold+' altın var. Satmak istediğin miktarı seç.');
 setText('toolStatus','Kazma '+p.pickaxeDurability+'/100 · Olta '+p.rodDurability+'/100 · Balta '+p.axeDurability+'/100 · Bıçak '+p.toolDurability+'/100');
 $('mend').disabled=p.gold<10||(p.axeDurability===100&&p.toolDurability===100&&p.rodDurability===100);
 drawSales(p,action);
}
$('mend').onclick=()=>action('repairTools');
$('kitchen').onclick=()=>{openPanel('workbench');$('plans').firstElementChild?.click()};
$('traderTag').onclick=()=>approachService('supply');
function openService(type){
 if(type==='storage')lastStorage='';
 openPanel(type+'Window');
}
function closeService(){
 if(activeTab?.endsWith('Window'))closePanel();
}
$('merchantButton').onclick=()=>openService('shop');
$('storageButton').onclick=()=>openService('storage');
$('keeperTag').onclick=()=>approachService('storage');
$('merchantTag').onclick=()=>approachService('shop');
function approachService(type){
 if(!data)return;
 if(nearService(type,data.me)){openService(type);return}
 pendingService=type;
 let goal=type==='supply'?trader:type==='storage'?{x:325,y:430}:{x:390,y:330};
 let dx=data.me.x-360,dy=data.me.y-360,r=Math.hypot(dx,dy),angle=Math.atan2(dy,dx);
 let sector=Math.floor(((angle+Math.PI*2)%(Math.PI*2))/(Math.PI/4));
 let mid=(sector+.5)*Math.PI/4,wallRadius=310*Math.cos(Math.PI/8)/Math.cos(angle-mid);
 let outside=r>wallRadius+10;
 pendingRoute=[];
 if(outside){
  let gate=Math.PI/8,delta=Math.atan2(Math.sin(gate-angle),Math.cos(gate-angle));
  const ring=a=>({x:Math.max(20,360+345*Math.cos(a)),y:Math.max(20,360+345*Math.sin(a))});
  pendingRoute.push(ring(angle));
  let steps=Math.max(1,Math.ceil(Math.abs(delta)/.35));
  for(let i=1;i<=steps;i++)pendingRoute.push(ring(angle+delta*i/steps));
  pendingRoute.push({x:563,y:444});
 }
 pendingRoute.push(goal);
 dest=pendingRoute.shift();sendMovement();
 toast(type==='storage'?'Depocuya gidiliyor.':'Satıcıya gidiliyor.');
}
document.querySelectorAll('[data-buy]').forEach(b=>b.onclick=()=>{
 if(!data?.me.nearMerchant)return toast('Satıcıya yaklaş.');
 let price=b.dataset.buy==='healthPotion'?30:25;
 if(data.me.gold<price)return toast('Yeterli altın yok.');
 action('buyPotion',{item:b.dataset.buy});toast('İksir satın alındı.');
});
function potion(item){
 if(!data)return;
 let p=data.me;
 if(!p.bag[item])return toast('İksir kalmadı.');
 if(Date.now()<(p.potionReady||0))return toast('İksir henüz hazır değil.');
 if(item!=='manaPotion'?p.hp>=p.maxHp:p.mana>=p.maxMana)return toast('Bu değer zaten dolu.');
 action('usePotion',{item});
}
$('healthQuick').onclick=()=>{potion('healthPotion');canvas.focus()};
$('manaQuick').onclick=()=>{potion('manaPotion');canvas.focus()};
$('fullscreen').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen?.().catch(()=>toast('Tam ekran açılamadı.'))};
function drawMap(){
 if(!data)return;
 const c=mapContext,w=worldMap.width,h=worldMap.height;
 c.drawImage(atlasBase(),0,0,w,h);
 let sx=w/bounds.width,sy=h/bounds.height;
 c.strokeStyle='#dfbb76';c.lineWidth=2;
 c.strokeRect(bounds.min*sx,bounds.min*sy,(bounds.maxX-bounds.min)*sx,(bounds.maxY-bounds.min)*sy);
 c.lineWidth=1;
 for(let i=1;i<10;i++){c.fillStyle='#4e684733';c.fillRect(i*w/10,0,1,h)}
 for(let i=1;i<6;i++){c.fillStyle='#4e684733';c.fillRect(0,i*h/6,w,1)}
 c.shadowColor='#101710';c.shadowBlur=3;
 c.fillStyle='#e7c884';c.font='13px Segoe UI';c.fillText('Saimin Yeri',360*sx-31,360*sy-30);
 for(let i=0;i<C.pastures.length;i++){
  const pasture=C.pastures[i];
  const x=pasture.x*sx,y=pasture.y*sy;
  c.strokeStyle='#f5e6ab99';c.beginPath();c.arc(x,y,C.herdRadius*20*sx,0,Math.PI*2);c.stroke();
  c.fillStyle='#fff3c6';c.fillText(pasture.name,x-20,y+54);
 }
 c.shadowBlur=0;c.fillStyle='#4ffff0';
 for(let i=0;i<trees.length;i++){
  const t=trees[i];if(data.me.life?.cut?.includes(t.id))continue;
  const x=t.x*sx,y=t.y*sy;c.beginPath();c.moveTo(x,y-5);c.lineTo(x-4,y+3);c.lineTo(x+4,y+3);c.fill();
 }
 const depleted=new Set(data.me.life?.depleted);
 for(const m of mineSites){
  const x=m.x*sx,y=m.y*sy;
  c.fillStyle=depleted.has(m.id)?'#625b50':mineralColors.profiles.find(p=>p.name===m.vein.rarity).color;
  c.strokeStyle='#281f16';c.beginPath();c.moveTo(x,y-4);c.lineTo(x+3,y);c.lineTo(x,y+4);c.lineTo(x-3,y);c.closePath();c.fill();c.stroke();
 }
 atlasMarkers.draw(c,sx,sy,trader);
 for(let i=0;i<data.players.length;i++){const p=data.players[i];c.fillStyle='#81bde3';c.fillRect(p.x*sx-2,p.y*sy-2,4,4)}
 c.fillStyle='#ffe2a1';c.strokeStyle='#251e14';c.lineWidth=2;c.beginPath();c.arc(data.me.x*sx,data.me.y*sy,5,0,Math.PI*2);c.fill();c.stroke();
}

let mouse=null,lastArrow=0;
function facing(){
 const p=scene.actors.players[0];
 if(!scene.tactical)return (scene.yaw)+Math.PI;
 const t=data.mobs.find(m=>m.id===target&&m.hp>0);
 return t?Math.atan2(t.x-data.me.x,t.y-data.me.y):p?.angle??0;
}
function support(){
 if(!data)return;
 if(data.me.cls==='ranger'){dest=null;pendingRoute=[];crouch=false;sendMovement()}
 const x=Number(keys.has('d'))-Number(keys.has('a'));
 const y=Number(keys.has('s'))-Number(keys.has('w'));
 const yaw=scene.yaw;
 action('skill',{skillSlot:'e',facing:x||y?yaw+Math.atan2(x,y):facing()});
}
function knife(strong=false,event){
 if(!data||data.me.cls!=='ranger')return;
 if(data.me.life?.job)return;
 const r=canvas.getBoundingClientRect();
 const x=event&&!aiming?(event.clientX-r.left)*canvas.width/r.width:mouse?.x??canvas.width/2;
 const y=event&&!aiming?(event.clientY-r.top)*canvas.height/r.height:mouse?.y??canvas.height*.48;
 const yaw=scene.tactical?facing():scene.yaw+Math.PI;
 const aimed=scene.tactical?(event&&scene.pick(data.mobs,x,y)?.id||target):scene.aim(x,y).hitId;
 const m=scene.tactical?data.mobs.find(t=>t.id===aimed&&t.hp>0&&Math.hypot(t.x-data.me.x,t.y-data.me.y)<=(strong?60:46)):bladeTarget(data.mobs,data.me,aimed,yaw,strong);
 dest=null;pendingRoute=[];sendMovement();
 action(strong?'skill':'attack',{skillSlot:strong?'r':'knife',target:m?.id,facing:yaw});
 canvas.focus();
}
function hit(skill,slot='q'){
 if(slot==='r'&&data?.me.cls==='ranger')return knife(true);
 if(!data)return;
 if(data.me.life?.job)return;
 const x=aiming?canvas.width/2:mouse?.x??canvas.width/2,y=aiming?canvas.height*.48:mouse?.y??canvas.height*.48;
 if(scene.tactical)target=selectedTarget(data,target,$('autoTarget').checked);
 const mob=scene.tactical?data.mobs.find(m=>m.id===target&&m.hp>0):null;
 if(scene.tactical&&$("autoTarget").checked&&!mob)return toast('Menzilde düşman yok. Av için kuzuya tıkla.');
 const aimPoint=scene.tactical&&mob?undefined:scene.aim(x,y);
 action(skill?'skill':'attack',{target:mob?.id,autoAim:!!mob,aimPoint,skillSlot:skill?slot:'basic'});
 canvas.focus();
}

$('support').onclick=support;
$('ultimate').onclick=()=>hit(true,'r');
$('hit').onclick=()=>hit(false);$('skill').onclick=()=>hit(true);
const editor=setupBindings(()=>refreshKeys());
const held=new Map(),sprint=sprintTap();
function stopInput(){
 sprint.reset();
 keys.clear();held.clear();dest=pendingService=orbit=null;pendingRoute=[];block=false;
 sendMovement();
}
function typing(target){
 return target?.isContentEditable||target?.matches?.('textarea,select,input:not([type=checkbox]):not([type=range])');
}
window.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&active&&!editor.waiting&&!discardDialog.open&&!$('saleDialog').open&&(loot.open||activeTab)){
  e.preventDefault();e.stopPropagation();
  clearTimeout(unlockTimer);
  if(!e.repeat){
   ignoreUnlockUntil=performance.now()+300;
   if(loot.open)loot.close();else closePanel();
  }
  return;
 }
 if(!active||discardDialog.open||$('saleDialog').open||editor.waiting||typing(e.target)||e.isComposing)return;
 const key=physical(e);
 const k=actionFor(key,data?.me.life,!activeTab&&bound('j',key)&&!!data?.me.life&&readyToCast(data.me));
 if(key!=='escape'&&(e.target?.matches?.('input')||document.activeElement?.matches?.('input,textarea,select,[contenteditable=true]')))return;
 if(e.repeat){if(k)e.preventDefault();return}
 if(loot.open&&!movementKeys.has(k)){
  e.preventDefault();
  if(k==='g')loot.takeAll();
  return;
 }
 if(key==='escape'){
  clearTimeout(unlockTimer);e.preventDefault();
  if(activeTab){closePanel();return}
  const life=data?.me.life;
  if(life?.cast)action('cancel',{id:life.cast.id});
  else if(life?.job?.mining)socket.emit('mine_cancel',{nodeId:life.mine});
  else if(life?.job)action('cancelGather');
  else openPanel('options');
  return;
 }
 if(aiming&&!locked()&&!activeTab&&k!=='x'&&k!=='v')lock();
 if(key===' '&&!activeTab&&scene.tactical&&data&&!data.me.life?.job){
  const enemy=nearestIsoEnemy(data);
  if(enemy!==null){
   e.preventDefault();target=enemy;hit(false);return;
  }
 }
 if(activeTab?.endsWith('Window')&&k==='g'){closePanel();return}
 if(activeTab==='supplyWindow'&&k==='f'){$('kitchen').click();return}
 if(activeTab==='kit'&&k==='f'){e.preventDefault();$('kitAction')?.click();return}
 if(panelKeys[k]){
  e.preventDefault();
  if(activeTab===panelKeys[k])closePanel();else openPanel(panelKeys[k]);
  return;
 }
 if(activeTab)return;
 if(key==='enter'){e.preventDefault();$('chatInput').focus();return}
 if(!k)return;
 e.preventDefault();
 const life=data.me.life,cast=life?.cast;
 const pull=k==='j';
 if(cast&&pull){reel(cast,action);return}
 if((life?.job||cast)&&['chop','butcher'].includes(k))return;
 if(k==='mine'&&life.mine){
  if(window.AudioContext){audio??=new AudioContext();audio.resume().catch(()=>{})}
  if(!life.job&&!cast){
   dest=null;pendingRoute=[];sendMovement();
   socket.emit('mine_start',{nodeId:life.mine});
  }
  return;
 }
 if(life?.tree&&k==='chop'){
  if(!life.reason){dest=null;pendingRoute=[];sendMovement();action('chop',{tree:life.tree})}
  return;
 }
 if(life?.corpse&&k==='butcher'){
  if(!life.reason){dest=null;pendingRoute=[];sendMovement();action('butcher',{corpse:life.corpse})}
  return;
 }
 if(!cast&&pull){
  if(window.AudioContext){audio??=new AudioContext();audio.resume().catch(()=>{})}
  dest=pendingService=null;pendingRoute=[];sendMovement();action('cast',{yaw:castYaw()});return;
 }
 if(k==='3')return action('eatChop');
 if(k==='1'||k==='2')return potion(k==='1'?'healthPotion':'manaPotion');
 if(k==='t'&&data.me.nearStorage)return openService('storage');
 if(k==='control')return dodge();
 if(k==='g')return loot.interact()||interact(socket,data.me,openPanel,openService);
 if(k==='c'){crouch=!crouch;sendMovement();return}
 if(k==='x'){if(aiming)release();else lock();return}
 if(k==='v'){setMode(scene.tactical?'shoulder':'iso');if(!scene.tactical)lock();return}
 if(movementKeys.has(k)){
  held.set(key,k);keys.add(k);sendMovement();
  if(k==='shift'){
   if(loot.open||life?.job||cast||!bound('control',key))sprint.reset();
   else if(sprint.press(performance.now()))dodge();
  }
  return;
 }
 if(k==='jump'&&!scene.tactical){crouch=false;action('jump');return}
 if(k==='attack')hit(false);
 if(k==='knife')knife();
 if(k==='e')support();
 if(k==='q')hit(true);
 if(k==='r')hit(true,'r');
});
function dodge(){
 let x=+(keys.has('d'))-+(keys.has('a'));
 let y=+(keys.has('s'))-+(keys.has('w'));
 if(x||y){let s=Math.sin(scene.yaw),c=Math.cos(scene.yaw);action('dodge',{x:c*x+s*y,y:-s*x+c*y})}else toast('Kaçınmak için bir yön seç.');
}
$('dodge').onclick=dodge;
window.addEventListener('keyup',e=>{
 const key=physical(e),k=held.get(key);
 if(!k)return;
 if(k==='shift')sprint.release(performance.now());
 held.delete(key);keys.delete(k);
 if(movementKeys.has(k))sendMovement();
});
window.addEventListener('blur',()=>{editor.cancel();stopInput()});
document.addEventListener('focusin',e=>{if(active&&typing(e.target))stopInput()});
import {RealmScene} from './three-scene.js';
import {createMovement} from './movement.js';
const canvas=$('game');
let scene=null;
try{
 scene=new RealmScene(canvas);
 if(!scene.ready)graphicsProblem='3D görüntü açılamadı. Tarayıcıda donanım hızlandırmayı açıp sayfayı yenile.';
}catch(error){
 console.error('3D görüntü başlatılamadı:',error);
 graphicsProblem='3D görüntü başlatılamadı. Başka bir tarayıcıyla tekrar dene.';
}
if(graphicsProblem)joinStatus(graphicsProblem,true);
interfaceUI=new GameInterface(async text=>{
 if(!active)throw Error('Önce oyuna gir.');
 action('chat',{text});
});
let restoreChatLock=false;
$('chatInput').addEventListener('focus',()=>{
 restoreChatLock=!scene.tactical&&aiming;
 release();keys.clear();sendMovement();
});
$('chatInput').addEventListener('keydown',e=>{
 if(e.key!=='Escape')return;
 if(restoreChatLock&&active&&!activeTab&&!scene.tactical){
  canvas.focus();lock();
 }
 restoreChatLock=false;
});
let orbit=null,mode=null,shouldSend=movementFilter();
const cameras={};
$('autoTarget').checked=localStorage.getItem('saim-iso-lock')!=='false';
$('autoTarget').onchange=()=>{localStorage.setItem('saim-iso-lock',String($('autoTarget').checked));canvas.focus()};
function setControlsHint(){
 const attack=keyLabel('attack');
 const text=attack+' · Saldırı　 '+keyLabel('q')+' · Güçlü atış　 '+keyLabel('knife')+' · Bıçak　 '+keyLabel('v')+' · Mod';
 const el=document.querySelector('.controls');
 if(el.textContent!==text)el.textContent=text;
}
function refreshKeys(){
 const iso=scene?.tactical;
 const hud={hit:'attack',skill:'q',support:'e',ultimate:'r',dodge:'control',healthQuick:'1',manaQuick:'2'};
 for(const [id,key] of Object.entries(hud))$(id).querySelector('kbd').textContent=keyLabel(key);
 for(const el of document.querySelectorAll('[data-open]')){
  const id={kit:'i',workbench:'f',growth:'l',atlas:'m'}[el.dataset.open];
  if(!id)continue;
  el.title=el.title.split(' · ')[0]+' · '+keyLabel(id);
  const tag=el.querySelector('small');if(tag)tag.textContent=keyLabel(id);
 }
 $('dodge').title='Kaçınma · '+keyLabel('control')+(keyLabel('control')===keyLabel('shift')?' tuşuna yön seçerek iki kez bas':'');
 $('openMap').title='Dünya haritası · '+keyLabel('m');
 $('kitchen').textContent='Mutfağa geç · '+keyLabel('f');
 $('shoulderHint').textContent=keyLabel('g')+' · Etkileşim　'+keyLabel('v')+' · Kamera　Esc · Ayarlar';
 for(const el of document.querySelectorAll('[data-key-hint]'))el.textContent=keyLabel(el.dataset.keyHint);
 for(const [button,id,title] of [['merchantButton','g','Satıcı'],['storageButton','t','Depo']]){
  $(button).querySelector('small').textContent=keyLabel(id);
  $(button).title=title+' · '+keyLabel(id);
 }
 $('modeHelp').textContent=(iso?'Sol tıkla yürü veya hedef seç. '+(bound('attack','mouse0')?'Saldırmak için seçili hedefe tekrar tıkla. ':'')+'Sağ sürüklemeyle kamerayı çevir.':'Nişan almak için sahneye tıkla.')+'\nFare tekerleği yakınlaştırır.';
 setControlsHint();
}
function setMode(next){
 if(!scene||next===mode)return;
 if(mode)cameras[mode]={yaw:scene.yaw,pitch:scene.pitch,distance:scene.distance};
 release();keys.clear();held.clear();pendingRoute=[];dest=pendingService=target=mouse=orbit=null;
 crouch=false;mode=next;
 const iso=next==='iso';
 Object.assign(scene,cameras[next]||modes[next],{tactical:iso});
 localStorage.setItem('saim-play',next);
 for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===next));
 refreshKeys();
 $('shoulderHint').classList.toggle('hidden',iso);
 $('isoHint').classList.toggle('hidden',!iso);
 sendMovement();
}
for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>{
 setMode(b.dataset.mode);
 if(activeTab)restorePanelLock=!scene.tactical;
};
setMode('shoulder');
document.addEventListener('pointerlockchange',()=>{
 clearTimeout(unlockTimer);
 if(locked()){
  if(!aiming||activeTab||scene.tactical||!active)release();
  else aimState(true);
  return;
 }
 stopInput();
 if(!aiming){mouse=null;return}
 if(loot.open||activeTab||performance.now()<ignoreUnlockUntil)return;
 // Wait for a possible Escape keydown before handling a native unlock.
 unlockTimer=setTimeout(()=>{
  if(!aiming||locked()||!active||activeTab||loot.open||!document.hasFocus())return;
  const life=data?.me.life;
  if(life?.cast)action('cancel',{id:life.cast.id});
  else if(life?.job?.mining)socket.emit('mine_cancel',{nodeId:life.mine});
  else if(life?.job)action('cancelGather');
  else openPanel('options');
 },80);
});
document.addEventListener('mousemove',e=>{
 if(!aiming||activeTab||(!locked()&&e.target!==canvas))return;
 const speed=Number($('sensitivity').value)*.00065;
 scene.yaw-=e.movementX*speed;
 scene.pitch=limitPitch(scene.pitch+e.movementY*speed*($('reverseY').checked?-1:1));
 mouse={x:canvas.width/2,y:canvas.height*.48};
});

canvas.addEventListener('pointermove',e=>{
 if(!scene||aiming)return;
 const r=canvas.getBoundingClientRect();
 mouse={x:(e.clientX-r.left)*canvas.width/r.width,y:(e.clientY-r.top)*canvas.height/r.height};

});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('pointerdown',e=>{if(loot.open||!active||activeTab||editor.waiting)return;
 if(e.button===2&&data?.me.cls==='ranger'&&!scene.tactical){
  e.preventDefault();
  if(bound('knife','mouse2'))knife(false,e);

  return;
 }if(locked()&&e.button===2){block=true;sendMovement();return}if(scene?.ready&&e.button===2){orbit={x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,drag:false};canvas.setPointerCapture(e.pointerId);e.preventDefault()}});
canvas.addEventListener('pointermove',e=>{if(orbit){if(Math.hypot(e.clientX-orbit.startX,e.clientY-orbit.startY)>5)orbit.drag=true;if(!orbit.drag)return;const speed=Number($('sensitivity').value)/4;scene.yaw-=(e.clientX-orbit.x)*.008*speed;scene.pitch=Math.max(.18,Math.min(1.12,scene.pitch+(e.clientY-orbit.y)*.005*speed*($('reverseY').checked?-1:1)));orbit.x=e.clientX;orbit.y=e.clientY}});
canvas.addEventListener('pointerup',e=>{if(e.button===2&&orbit&&!orbit.drag&&scene.tactical&&bound('knife','mouse2'))knife(false,e);orbit=null;block=false;sendMovement()});
canvas.addEventListener('pointercancel',()=>orbit=null);
canvas.addEventListener('wheel',e=>{if(!scene?.ready)return;e.preventDefault();scene.distance=Math.max(.6,Math.min(scene.tactical?2.1:25/5.55,scene.distance+e.deltaY*.001))},{passive:false});
canvas.onclick=e=>{
 if(loot.open||activeTab||editor.waiting||!data||!scene.ready)return;canvas.focus();
 if(data.me.life?.cast)return;
 const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)*canvas.width/r.width,y=(e.clientY-r.top)*canvas.height/r.height;
 if(!scene.tactical&&!locked()){const resuming=aiming;lock();if(!resuming)return}
 if(!scene.tactical){if(bound('attack','mouse0'))hit(false);return}
 const npc=scene.pickService(x,y);
 if(npc){approachService(npc);return}
 pendingService=null;pendingRoute=[];
 const m=scene.pick(data.mobs,x,y);
 if(m){
  const strike=target===m.id&&bound('attack','mouse0');
  target=m.id;mouse={x,y};dest=null;sendMovement();
  if(strike)hit(false);
 }
 else{const point=scene.ground(x,y);if(point){
  pendingRoute=clickRoute(data.me,point);
  dest=pendingRoute.shift()||null;
  if(!dest)toast('Bu noktaya ulaşılamıyor.');
  sendMovement();
 }}
};
const movementKeys=new Set(['shift','w','a','s','d']);
function sendMovement(){
 if(!data)return;
 let x=+(keys.has('d'))-+(keys.has('a'));
 let y=+(keys.has('s'))-+(keys.has('w'));
 if(x||y){dest=null;pendingService=null;pendingRoute.length=0;let s=Math.sin(scene.yaw),c=Math.cos(scene.yaw),a=x;x=c*a+s*y;y=-s*a+c*y}
 else if(dest){
  let dx=dest.x-data.me.x,dy=dest.y-data.me.y,d=Math.hypot(dx,dy);
  if(d<12){dest=pendingRoute.shift()||null;if(dest){dx=dest.x-data.me.x;dy=dest.y-data.me.y;d=Math.hypot(dx,dy);x=dx/(d||1);y=dy/(d||1)}}
  else{x=dx/d;y=dy/d}
 }
 let mag=Math.hypot(x,y)||1;x/=mag;y/=mag;
 const walk=!keys.has('shift');
 if(Math.abs(x-motion.x)>.01||Math.abs(y-motion.y)>.01||walk!==motion.walk)motion={x,y,walk,since:performance.now()};
 if(shouldSend({x,y,walk,crouch,block},performance.now()))action('input',{x,y,walk,crouch,block,seq:++inputSequence});
}
let movementTimer;

const predict=createMovement();
const pacer=new FramePacer();
const frames=setupFrames(editor,restartFrames);
let rafId=0,timerId=0,unfocused=false;
function cancelFrames(){
 cancelAnimationFrame(rafId);clearTimeout(timerId);
 rafId=timerId=0;
}
function restartFrames(){
 cancelFrames();pacer.reset();
 if(scene?.ready&&!document.hidden)rafId=requestAnimationFrame(frame);
}
function timedFrame(){frame(performance.now())}
function frame(t){
 if(!scene?.ready||document.hidden)return;
 const idle=!data||unfocused||activeTab||typing(document.activeElement);
 const rate=idle?Math.min(frames.fps||Infinity,data?perf.menuFps:perf.lobbyFps):frames.fps;
 const draw=pacer.due(t,rate);
 // rAF timestamps use the performance time origin. Timers target absolute
 // deadlines rather than sleeping for a full period after each render.
 if(frames.vsync||idle)rafId=requestAnimationFrame(frame);
 else timerId=setTimeout(timedFrame,rate?Math.max(0,Math.ceil(pacer.deadline-performance.now())):0);
 if(!draw)return;
 const {ms,delta}=pacer;
 interfaceUI?.compass(scene.yaw);
 const predicted=!data?null:data.me.effect?.kind==='dash'&&data.me.effect.until>Date.now()?data.me:predict(data.me,motion,snapshotAt,t,delta,data.players);
 scene.sprinting=keys.has('shift');
 if(data)loot.expire(data,data.serverNow+performance.now()-snapshotAt,scene.loot,!!activeTab||!active);
 scene.render(data,target,delta,ms,predicted,motion);
 fishingHUD(data?.me.life?.cast,(data?.serverNow||0)+performance.now()-snapshotAt,audio,toast,scene);
}
function visibility(){
 cancelFrames();clearInterval(movementTimer);pacer.reset();
 if(document.hidden){
  if(active)stopInput();
  return;
 }
 lastHud=-Infinity;
 if(active&&data&&scene?.ready){
  scene.sync(data,colors);scene.shadowDirty=true;update();
 }
 if(scene?.ready)scene.pumpTerrain();
 movementTimer=setInterval(sendMovement,75);
 rafId=requestAnimationFrame(frame);
}
function focusChange(event){
 unfocused=event.type==='blur';
 restartFrames();
}
function textFocus(event){
 if(typing(event.target))restartFrames();
}
window.addEventListener('blur',focusChange);
window.addEventListener('focus',focusChange);
document.addEventListener('focusin',textFocus);
document.addEventListener('focusout',textFocus);
document.addEventListener('visibilitychange',visibility);
visibility();
function shutdown(){
 window.removeEventListener('blur',focusChange);
 window.removeEventListener('focus',focusChange);
 document.removeEventListener('focusin',textFocus);
 document.removeEventListener('focusout',textFocus);
 cancelFrames();
 document.removeEventListener('visibilitychange',visibility);
 clearInterval(movementTimer);clearTimeout(toast.t);
 socket.removeAllListeners();socket.disconnect();
 interfaceUI?.dispose();
 scene?.dispose();
}
window.addEventListener('pagehide',event=>{if(!event.persisted)shutdown()});
if(import.meta.hot)import.meta.hot.dispose(shutdown);

menu();

