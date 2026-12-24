import {modes,selectedTarget,movementFilter} from './controls.js';
import {config as C,bounds} from './life-config.js';
import {GameInterface} from './ui-interface.js';
const $=id=>document.getElementById(id);
let interfaceUI=null,inventoryFilter='all';
import {io} from 'socket.io-client';
import {drawWorkshop,craftIcon} from './workshop.js';
const invite=new URLSearchParams(location.hash.slice(1)).get('davet');
const socket=io({auth:{zone:'valley',invite},autoConnect:false});
import {roster} from './roster.js';
import {catalog,kitIcon,focusSlot,drawKit} from './kit.js';
import './kit.css';
import {townUI,interact} from './town-ui.js';
let character=null,block=false,crouch=false;
const locked=()=>document.pointerLockElement===$('game');
function release(){block=false;if(locked())document.exitPointerLock()}
function lock(){if(!scene.tactical&&!locked())canvas.requestPointerLock?.()?.catch(()=>toast('Kamera için sahneye tıkla.'))}
function menu(){
 release();closePanel();closeService();socket.disconnect();if(scene?.ready)scene.sync(null,colors);active=false;character=null;data=meta=target=dest=pendingService=mouse=null;
 pendingRoute=[];keys.clear();crouch=false;lastBag=lastStorage=lastDamage=lastLoot='';motion={x:0,y:0,since:performance.now()};
 $('overlay').classList.remove('hidden');$('townHint').textContent='';joinStatus(graphicsProblem);
 roster(r=>{
  if(graphicsProblem)return;
  character={characterId:r.id,name:r.name,classId:r.heroClass};
  joinStatus('Fındıklı’ya bağlanılıyor…');socket.disconnect().connect();
 });
}
let data=null,meta=null,target=null,keys=new Set(),dest=null,active=false,pendingService=null,graphicsProblem='';

let snapshotAt=performance.now(),motion={x:0,y:0,since:performance.now()};
let pendingRoute=[];
const colors={vanguard:'#e7b66e',arcanist:'#ae95ff',ranger:'#66d5a6',occultist:'#74c9ef',destroyer:'#ee9955',warden:'#83dbc2',explorer:'#c9ab87'};
function toast(s){$('toast').textContent=s;$('toast').style.display='block';clearTimeout(toast.t);toast.t=setTimeout(()=>$('toast').style.display='none',2200)}

function joinStatus(message){$('joinStatus').textContent=message}
function action(type,extra={}){
 if(!active||!socket.connected)return;
 if(type==='input')socket.emit('move',extra);
 else if(type==='attack'||type==='skill')socket.emit('attack_enemy',{skillSlot:type==='skill'?'q':'basic',...extra});
 else socket.emit('valley_action',{type,...extra});
}
$('returnMenu').onclick=menu;
$('resumeGame').onclick=()=>{closePanel();lock()};
$('sensitivity').value=localStorage.getItem('lookSpeed')||4;
$('reverseY').checked=localStorage.getItem('lookReverse')==='true';
$('sensitivity').oninput=e=>localStorage.setItem('lookSpeed',e.target.value);
$('reverseY').onchange=e=>localStorage.setItem('lookReverse',e.target.checked);
socket.on('connect',()=>socket.emit('select_class',{...character,zone:'valley'},response=>{
 if(response.error)return joinStatus(response.error);
 meta=response;
}));
socket.on('connect_error',err=>joinStatus(err.message==='Davet gecersiz.'?'Davet geçersiz. Güncel bağlantıyı aç.':'Sunucuya ulaşılamadı. Bağlantını kontrol et.'));
socket.on('game:error',toast);
socket.on('game:toast',toast);
socket.on('disconnect',()=>{discardDialog.close();active=false;meta=null;keys.clear();dest=pendingService=null;
 pendingRoute.length=0;block=crouch=false;motion.x=motion.y=0;$('overlay').classList.remove('hidden');joinStatus('Yeniden bağlanılıyor…')});
socket.on('state_snapshot',snapshot=>{
 if(!meta)return;
 data=snapshot;snapshotAt=performance.now();if(scene?.ready)scene.sync(data,colors);update();
 if(!active){
   const roster=JSON.parse(localStorage.getItem('saim-characters')||'[]');
   const record=roster.find(r=>r.id===character?.characterId);
   if(record){record.level=data.me.level;localStorage.setItem('saim-characters',JSON.stringify(roster))}
   shouldSend=movementFilter();active=true;toast(scene.tactical?"Sol tıkla yürü veya hedef seç · Boşluk saldır":"Fareyle bakmak için sahneye tıkla · G konuş · V kamera");$('overlay').classList.add('hidden');$('game').focus()}
});

let lastBag='',lastStorage='';
let lastLoot='',lastDamage='',inputSequence=Date.now()*1000;
const potionNames={healthPotion:'Can İksiri',manaPotion:'Mana İksiri',health_potion:'Can İksiri',travel_ration:'Sahil Azığı'};
function itemInfo(key,p,storage=false){
 let bag=storage?p.storage?.bag:p.bag,gear=storage?p.storage?.gear:p.gear;
 if(key.startsWith('g:')){let g=gear?.find(g=>g.id===key.slice(2));if(g)return {name:g.name,icon:g.slot||'seal',gear:g,desc:'Güç +'+g.power+' · Can +'+g.vitality+' · +'+g.up}}
 let k=key.slice(2);return {kit:catalog.get(k),name:catalog.get(k)?.name||meta?.items[k]||potionNames[k]||k,icon:k==='lambMeat'?'meat':k==='manaPotion'?'manaPotion':k.includes('Potion')?'potion':'crystal',qty:bag?.[k]||0,item:k};
}
function itemIcon(id){return '<svg class="itemicon" aria-hidden="true"><use href="#'+
 (['potion','manaPotion','crystal','seal','armor','helmet','boots','necklace','earrings'].includes(id)?'art-':'i-')+id+'"/></svg>'}
function renderGrid(el,p,storage,onSelect){
 el.replaceChildren();
 const entries=(storage?p.storageLayout:p.inventoryLayout)||[],compact=el.id==='bagGrid';
 if(!compact)el.style.setProperty('--rows',storage?18:Math.max(9,Math.ceil(entries.length/5)));
 for(const e of entries){
  let info=itemInfo(e.key,p,storage),b=document.createElement('button');b.className='griditem';
  if(!compact){b.style.gridColumn=(e.x+1)+' / span '+e.w;b.style.gridRow=(e.y+1)+' / span '+e.h}
  b.dataset.kind=info.gear||info.kit?'gear':potionNames[info.item]?'potion':'material';b.dataset.item=info.item||'';
  if(compact)b.hidden=inventoryFilter!=='all'&&b.dataset.kind!==inventoryFilter;
  b.title=info.name+(info.desc?' · '+info.desc:' ×'+info.qty);b.innerHTML=info.kit?kitIcon(info.kit.slot,info.item):craftIcon(info.item)||itemIcon(info.icon);
  if(info.qty>1){let n=document.createElement('small');n.textContent=info.qty;b.append(n)}
  b.draggable=true;b.ondragstart=ev=>ev.dataTransfer.setData('text/plain',e.key);
  b.onclick=()=>{if(compact){el.querySelector('.picked')?.classList.remove('picked');b.classList.add('picked')}onSelect(e.key,info)};el.append(b);
 }
 if(compact)for(let i=entries.length;i<Math.max(45,Math.ceil(entries.length/9)*9);i++){
  let empty=document.createElement('span');empty.className='empty-cell';empty.setAttribute('aria-hidden','true');el.append(empty);
 }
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
 $('bagCount').textContent=p.inventoryLayout.length+' dolu yuva';
 renderGrid($('bagGrid'),p,false,(key,info)=>{
  const detail=$('itemDetail');detail.replaceChildren();
  let label=document.createElement('span');label.textContent=info.name+' · '+(info.desc||'Adet '+info.qty);detail.append(label);
  const add=(title,fn)=>{let b=document.createElement('button');b.textContent=title;b.onclick=fn;detail.append(b)};
  if(info.gear){
   add('Kuşan',()=>{focusSlot(info.gear.slot||'seal',true);action('equip',{id:info.gear.id})});
  }else if(info.kit){
   add('Kuşan',()=>{focusSlot(info.kit.slot);socket.emit('equip_item',{slot:info.kit.slot,itemId:info.item})});
  }else if(potionNames[info.item])add('Kullan',()=>potion(info.item));
  add('Sil',()=>askDiscard(key,info));
 });
}
document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{
 inventoryFilter=b.dataset.filter;
 $('bagGrid').querySelector('.picked')?.classList.remove('picked');
 $('itemDetail').textContent='Ayrıntılar için bir eşya seç.';
 document.querySelectorAll('[data-filter]').forEach(x=>x.classList.toggle('active',x===b));
 $('bagGrid').querySelectorAll('.griditem').forEach(x=>x.hidden=inventoryFilter!=='all'&&x.dataset.kind!==inventoryFilter);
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
function updateLife(p){
 const life=p.life;if(!life)return;
 $('lifeHud').classList.remove('hidden');
 const knife=p.lifeTool?p.toolDurability+'/'+C.toolMaxDurability:'Yok';
 setText('lifeHud','Enerji '+Math.floor(p.currentEnergy)+'/'+C.maxEnergy+'   ·   Bıçak '+knife+'   [L]');
 const rank=p.gatheringRank+' '+p.gatheringLevel;
 setText('rankName',rank);setText('lifeXp',life.next?p.gatheringXP+' / '+life.next+' XP':'En yüksek seviye');
 $('xpLife').max=life.next||1;$('xpLife').value=life.next?p.gatheringXP:1;
 setText('mastery',life.mastery);setText('energySave','%'+(life.saveChance*100).toFixed(1));
 setText('knife',knife);setText('lambCount',p.butcheredCount);
 $('gatherBox').classList.toggle('hidden',!life.corpse);
 if(life.corpse){
  setText('gatherLabel',life.job?'Kasaplık yapılıyor · E / Esc ile iptal':life.reason||'E  Kasaplık Yap — Kuzu Cesedi'+(C.requireEnergy?' ('+C.energyCost+' Enerji)':''));
  $('gatherBar').hidden=!life.job;$('gatherBar').value=life.job?.progress||0;
 }
 const n=life.notice;
 if(n&&lastGather!==n.id){
  lastGather=n.id;
  if(Date.now()-n.at<5000)toast(Object.entries(n.drops).map(([k,v])=>(k==='lambMeat'?'🍖 ':'◆ ')+meta.items[k]+' ×'+v).join(' · ')+'   +'+n.xp+' Toplama XP'+(n.levelUp?'  ↑ '+rank:''));
 }
 for(const m of data.mobs)if(m.kind==='lamb'&&audio&&m.damageEvent&&Date.now()-m.damageEvent.start<400&&sounds.get(m.id)!==m.damageEvent.start){
  sounds.set(m.id,m.damageEvent.start);
  const tone=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime;
  tone.frequency.setValueAtTime(490,t);tone.frequency.exponentialRampToValueAtTime(210,t+.17);
  gain.gain.setValueAtTime(.035,t);gain.gain.exponentialRampToValueAtTime(.0001,t+.2);
  tone.connect(gain).connect(audio.destination);tone.start();tone.stop(t+.21);
 }
}
function update(){
 townUI(data,meta,socket);
 const p=data.me;
 if($('panels').classList.contains('kit-mode'))setText('kitIdentity',p.name+'   ·   Sv. '+p.level+' '+meta.classes[p.cls].name);
 if(!$('panels').classList.contains('hidden')&&!$('kit').classList.contains('hidden')){
  drawKit(p,meta,removeKit,showBag);
  const loadout=JSON.stringify([p.weapon,p.offhand]);
  if(loadout!==previewKey){previewKey=loadout;interfaceUI.showCharacter(scene,p)}
 }
 setText('questList',p.coastQuest?'Sahil devriyesi · '+(p.coastCount||0)+'/3 kaynak · '+(p.coastCount>=3?'İlyas’a dön':'G ile topla'):'Meydanda Kâhya İlyas ile konuş · G');interfaceUI?.update(data);updateLife(p);
 if(p.damageEvent&&p.damageEvent.id!==lastDamage){
  lastDamage=p.damageEvent.id;
  if(Date.now()-p.damageEvent.start<1000)$('damageFlash').animate([{opacity:.8},{opacity:0}],{duration:480,easing:'ease-out'});
 }
 if(p.lootNotice&&p.lootNotice.id!==lastLoot){
  lastLoot=p.lootNotice.id;
  toast('+'+p.lootNotice.gold+' altın'+(p.lootNotice.items.length?' · '+p.lootNotice.items.join(', '):''));
 }
 if(pendingService&&(pendingService==='storage'?p.nearStorage:p.nearMerchant)){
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
 target=scene.tactical?selectedTarget(data,target,$("autoTarget").checked):mouse?scene.pick(data.mobs,mouse.x,mouse.y)?.id??null:null;
 $('avatar').style.color=colors[p.cls];setText('lvl',p.level);setText('gold',p.gold);setText('up','+'+p.up);
 const skills=meta.classes[p.cls].skills;
 for(const [i,id] of ['skill','support','ultimate'].entries()){
  const button=$(id),name=skills[i],text=button.querySelector('small');
  if(text.textContent!==name){text.textContent=name;button.title=name}
 }
 $('skill').title=skills[0]+' · Q · 15 mana';
 for(const [id,v,max] of [['health',p.hp,p.maxHp],['mana',p.mana,p.maxMana],['stamina',p.stamina??100,100],['xp',p.xp,p.xpNext]]){
  $(id).style.width=Math.max(0,Math.min(100,v/max*100))+'%';setText(id+'Text',Math.ceil(v)+' / '+max);
 }
 let mapNow=performance.now();if(mapNow-lastMapDraw>=250){
  lastMapDraw=mapNow;interfaceUI?.drawMini(data,scene?.yaw);
  if(!$('panels').classList.contains('hidden')&&!$('atlas').classList.contains('hidden'))drawMap($('worldmap'),false);
 }
 $('skill').classList.toggle('cooldown',Date.now()<(p.skillReady||0)||p.mana<15);
 const m=data.mobs.find(m=>m.id===target);
 setText('target',m?(m.kind==='lamb'?'Kuzu · ':m.name+' · ')+Math.ceil(m.hp)+' / '+m.max:'Hedef seçilmedi');

 if($('panels').classList.contains('hidden')&&$('storageWindow').classList.contains('hidden'))return;
 const bag=JSON.stringify([p.bag,p.gear,p.equipped,p.equipment,p.inventoryLayout]);
 if(bag!==lastBag){
  lastBag=bag;renderBag(p);
 }
 if(!$('panels').classList.contains('hidden')&&!$('workbench').classList.contains('hidden'))drawWorkshop(p,meta,socket);
 if(!$('storageWindow').classList.contains('hidden')){
  let sig=JSON.stringify([p.bag,p.gear,p.equipped,p.equipment,p.storage,p.storageLayout,p.inventoryLayout]);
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
function openPanel(tab){
 release();
 closeService(false);
 pendingService=null;pendingRoute=[];
 $('panels').classList.remove('hidden');
 const themed=tab==='kit'||tab==='growth'||tab==='workbench';
 $('panels').classList.toggle('character-mode',themed);
 $('panels').classList.toggle('kit-mode',themed);
 previewKey='';
 if(tab!=='kit')interfaceUI?.closeCharacter();
 document.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('active',x.dataset.tab===tab));
 document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('hidden',x.id!==tab));
 keys.clear();dest=null;sendMovement();if(data)update();if(data&&tab==='atlas')drawMap($('worldmap'),false);
}
function closePanel(){discardDialog.close();$('panels').classList.add('hidden');$('panels').classList.remove('character-mode','kit-mode');interfaceUI?.closeCharacter();canvas.focus()}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>openPanel(b.dataset.tab));
document.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>openPanel(b.dataset.open));
$('openMap').onclick=()=>openPanel('atlas');$('closePanel').onclick=closePanel;
function openService(type){
 release();
 pendingService=null;pendingRoute=[];
 closePanel();
 $('shopWindow').classList.add('hidden');$('storageWindow').classList.add('hidden');
 $(type==='shop'?'shopWindow':'storageWindow').classList.remove('hidden');
 keys.clear();dest=null;sendMovement();
 if(type==='storage'&&data){lastStorage='';renderStorage(data.me)}
}
function closeService(focus=true){
 $('shopWindow').classList.add('hidden');$('storageWindow').classList.add('hidden');if(focus)canvas.focus();
}
document.querySelectorAll('[data-close-service]').forEach(b=>b.onclick=()=>closeService());
$('merchantButton').onclick=()=>openService('shop');
$('storageButton').onclick=()=>openService('storage');
$('keeperTag').onclick=()=>approachService('storage');
$('merchantTag').onclick=()=>approachService('shop');
function approachService(type){
 if(!data)return;
 if(type==='storage'?data.me.nearStorage:data.me.nearMerchant){openService(type);return}
 pendingService=type;
 let goal=type==='storage'?{x:325,y:430}:{x:390,y:330};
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
function drawMap(el,mini){
 if(!data)return;
 let c=el.getContext('2d'),w=el.width,h=el.height;
 c.fillStyle='#253e2e';c.fillRect(0,0,w,h);
 let sx=w/bounds.width,sy=h/bounds.height;
 c.strokeStyle='#dfbb76';c.lineWidth=2;
 c.strokeRect(bounds.min*sx,bounds.min*sy,(bounds.maxX-bounds.min)*sx,(bounds.maxY-bounds.min)*sy);
 c.lineWidth=1;
 for(let i=1;i<10;i++){c.fillStyle='#4e684733';c.fillRect(i*w/10,0,1,h)}
 for(let i=1;i<6;i++){c.fillStyle='#4e684733';c.fillRect(0,i*h/6,w,1)}
 c.fillStyle='#b4995b66';c.beginPath();c.ellipse(360*sx,360*sy,340*sx,340*sy,0,0,Math.PI*2);c.fill();
 if(!mini){c.fillStyle='#e7c884';c.font='13px Segoe UI';c.fillText('Saimin Yeri',360*sx+8,360*sy+15)}
 if(!mini)for(const pasture of C.pastures){
  const x=pasture.x*sx,y=pasture.y*sy;
  c.strokeStyle='#f5e6ab99';c.beginPath();c.arc(x,y,C.herdRadius*20*sx,0,Math.PI*2);c.stroke();
  c.fillStyle='#fff3c6';c.fillText(pasture.name,x-20,y+54);
 }
 for(let m of data.mobs){c.fillStyle=m.kind==='lamb'?'#fff4bc':'#d67c68';c.beginPath();c.arc(m.x*sx,m.y*sy,mini?1.5:3,0,Math.PI*2);c.fill()}
 for(let p of data.players){c.fillStyle='#81bde3';c.fillRect(p.x*sx-2,p.y*sy-2,4,4)}
 c.fillStyle='#ffe2a1';c.beginPath();c.arc(data.me.x*sx,data.me.y*sy,mini?3:5,0,Math.PI*2);c.fill();
}

let mouse=null;
function hit(skill,slot='q'){
 if(!data)return;
 if(data.me.life?.job)return action('cancelGather');
 const x=mouse?.x??canvas.width/2,y=mouse?.y??canvas.height/2;
 const mob=scene.tactical?data.mobs.find(m=>m.id===target&&m.hp>0):scene.pick(data.mobs,x,y);
 if(scene.tactical&&!mob)return toast('Sol tıkla bir hedef seç.');
 if(data.me.ranged&&!skill){
   const aimPoint=scene.tactical?{x:mob.x,y:mob.y}:scene.aim(x,y,mob);
   if(!aimPoint)return toast('Vadi içinde bir noktaya nişan al.');
   action('attack',{aimPoint});
 }else{
   if(!mob)return toast('İmleci hedefin üzerine getir.');
   action(skill?'skill':'attack',{target:mob.id,skillSlot:skill?slot:'basic'});
 }
 canvas.focus();
}

$('support').onclick=()=>action('skill',{skillSlot:'e'});
$('ultimate').onclick=()=>hit(true,'r');
$('hit').onclick=()=>hit(false);$('skill').onclick=()=>hit(true);
window.addEventListener('keydown',e=>{
 if(!active||discardDialog.open)return;
 if(!$('panels').classList.contains('hidden')&&!$('kit').classList.contains('hidden')&&e.key.toLowerCase()==='f'){
  if(!e.repeat)$('kitAction')?.click();
  e.preventDefault();return;
 }
 if(e.key==='Escape'&&data?.me.life?.job){action('cancelGather');return}
 if(e.key==='Escape'&&$('panels').classList.contains('hidden')&&$('shopWindow').classList.contains('hidden')&&$('storageWindow').classList.contains('hidden')){openPanel('options');return}
 if(e.key==='Enter'&&(e.target===document.body||e.target===canvas)&&$('panels').classList.contains('hidden')){
  e.preventDefault();$('chatInput').focus();return;
 }
 let service=!$('shopWindow').classList.contains('hidden')||!$('storageWindow').classList.contains('hidden');
 if(service){if(e.key==='Escape')closeService();return}
 if(e.key==='Escape'&&!$('panels').classList.contains('hidden')){closePanel();return}
 if(['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName)&&e.target.type!=='checkbox')return;
 if($('panels').classList.contains('hidden')){
  const life=data?.me.life;
  if(life?.job&&['Escape',' ','e','E'].includes(e.key)){e.preventDefault();if(!e.repeat)action('cancelGather');return}
  if(life?.corpse&&e.key.toLowerCase()==='e'){
   e.preventDefault();if(!e.repeat&&!life.reason){dest=null;pendingRoute=[];action('butcher',{corpse:life.corpse})}return;
  }
  if(e.key==='1'||e.key==='2'){potion(e.key==='1'?'healthPotion':'manaPotion');return}
  if(e.key.toLowerCase()==='e'&&data?.me.nearMerchant&&scene.tactical){openService('shop');return}
  if(e.key.toLowerCase()==='t'&&data?.me.nearStorage){openService('storage');return}
 }
 if(e.key.toLowerCase()==='l'&&!e.repeat&&!$('panels').classList.contains('hidden')&&!$('growth').classList.contains('hidden')){closePanel();return}
 let panelKeys={i:'kit',tab:'kit',f:'workbench',l:'growth',b:'kit',m:'atlas',k:'growth'};
 if(panelKeys[e.key.toLowerCase()]&&!e.repeat){e.preventDefault();openPanel(panelKeys[e.key.toLowerCase()]);return}
 if(!$('panels').classList.contains('hidden'))return;
 let k=e.key.toLowerCase();if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright',' '].includes(k))e.preventDefault();
 if(!e.repeat){
  if(k==='shift'||k==='control')dodge();
  if(k==='g')return interact(socket,data.me,openPanel);
  if(k==='c'){crouch=!crouch;sendMovement()}
  if(k==='x'){if(locked())release();else lock();return}
  if(k==='v'){setMode(scene.tactical?'shoulder':'iso');if(!scene.tactical)lock();return}
  if(k==='alt'&&!scene.tactical){e.preventDefault();scene.freeYaw=scene.yaw}
 }
 keys.add(k);if(!e.repeat&&movementKeys.has(k))sendMovement();
 if(k===' '&&!e.repeat){if(scene.tactical)hit(false);else{crouch=false;action('jump')}}if(k==='e'&&!e.repeat)action('skill',{skillSlot:'e'});if(k==='q'&&!e.repeat)hit(true);if(k==='r'&&!e.repeat)hit(true,'r');
});
function dodge(){
 let x=+(keys.has('d')||keys.has('arrowright'))-+(keys.has('a')||keys.has('arrowleft'));
 let y=+(keys.has('s')||keys.has('arrowdown'))-+(keys.has('w')||keys.has('arrowup'));
 if(x||y){let s=Math.sin(scene.freeYaw??scene.yaw),c=Math.cos(scene.freeYaw??scene.yaw);action('dodge',{x:c*x+s*y,y:-s*x+c*y})}else toast('Kaçınmak için bir yön seç.');
}
$('dodge').onclick=dodge;
window.addEventListener('keyup',e=>{let k=e.key.toLowerCase();keys.delete(k);if(k==='alt'&&scene?.freeYaw!=null){scene.yaw=scene.freeYaw;scene.freeYaw=null}if(movementKeys.has(k))sendMovement()});
window.addEventListener('blur',()=>{keys.clear();dest=null;pendingService=null;pendingRoute=[];sendMovement()});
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
$('chatInput').addEventListener('focus',()=>{release();keys.clear();sendMovement()});
let orbit=null,mode=null,shouldSend=movementFilter();
const cameras={};
$('autoTarget').checked=localStorage.getItem('saim-autoTarget')!=='false';
$('autoTarget').onchange=()=>{localStorage.setItem('saim-autoTarget',String($('autoTarget').checked));canvas.focus()};
function setMode(next){
 if(!scene||next===mode)return;
 if(mode)cameras[mode]={yaw:scene.freeYaw??scene.yaw,pitch:scene.pitch,distance:scene.distance};
 release();keys.clear();pendingRoute=[];dest=pendingService=target=mouse=orbit=null;
 scene.freeYaw=null;crouch=false;mode=next;
 const iso=next==='iso';
 Object.assign(scene,cameras[next]||modes[next],{tactical:iso});
 localStorage.setItem('saim-play',next);
 for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===next));
 $('modeHelp').textContent=modes[next].help;
 $('shoulderHint').classList.toggle('hidden',iso);
 $('isoHint').classList.toggle('hidden',!iso);
 $('hit').querySelector('kbd').textContent=iso?'Boşluk':'Sol tık';
 document.querySelector('.controls').textContent=iso?'Sol tık · Yürü / seç　 Sağ sürükle · Kamera　 V · Mod':'WASD hareket · X imleç · I donanım · F üretim · T depo';
 sendMovement();
}
for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>setMode(b.dataset.mode);
setMode(localStorage.getItem('saim-play')==='iso'?'iso':'shoulder');
document.addEventListener('pointerlockchange',()=>{
 $('reticle').hidden=!locked();
 if(locked())mouse={x:canvas.width/2,y:canvas.height*.48};
 else{block=false;mouse=null;keys.clear();sendMovement()}
});
document.addEventListener('mousemove',e=>{
 if(!locked())return;
 const speed=Number($('sensitivity').value)*.00065;
 scene.yaw-=e.movementX*speed;
 scene.pitch=Math.max(-1,Math.min(1.46,scene.pitch+e.movementY*speed*($('reverseY').checked?-1:1)));
 mouse={x:canvas.width/2,y:canvas.height*.48};
});

canvas.addEventListener('pointermove',e=>{
 if(!scene||locked()||scene.tactical)return;
 const r=canvas.getBoundingClientRect();
 mouse={x:(e.clientX-r.left)*canvas.width/r.width,y:(e.clientY-r.top)*canvas.height/r.height};

});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('pointerdown',e=>{if(locked()&&e.button===2){block=true;sendMovement();return}if(scene?.ready&&e.button===2){orbit={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);e.preventDefault()}});
canvas.addEventListener('pointermove',e=>{if(orbit){const speed=Number($('sensitivity').value)/4;scene.yaw-=(e.clientX-orbit.x)*.008*speed;scene.pitch=Math.max(.18,Math.min(1.12,scene.pitch+(e.clientY-orbit.y)*.005*speed*($('reverseY').checked?-1:1)));orbit.x=e.clientX;orbit.y=e.clientY}});
canvas.addEventListener('pointerup',()=>{orbit=null;block=false;sendMovement()});
canvas.addEventListener('pointercancel',()=>orbit=null);
canvas.addEventListener('wheel',e=>{if(!scene?.ready)return;e.preventDefault();scene.distance=Math.max(.6,Math.min(2.1,scene.distance+e.deltaY*.001))},{passive:false});
canvas.onclick=e=>{
 canvas.focus();if(!data||!scene.ready)return;
 const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)*canvas.width/r.width,y=(e.clientY-r.top)*canvas.height/r.height;
 if(!scene.tactical){if(!locked()&&canvas.requestPointerLock)lock();else hit(false);return}
 const npc=scene.pickService(x,y);
 if(npc){approachService(npc);return}
 pendingService=null;pendingRoute=[];
 const m=scene.pick(data.mobs,x,y);
 if(m){target=m.id;dest=null;sendMovement()}
 else{const point=scene.ground(x,y);if(point){dest=point;sendMovement()}}
};
const movementKeys=new Set(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright']);
function sendMovement(){
 if(!data)return;
 let x=+(keys.has('d')||keys.has('arrowright'))-+(keys.has('a')||keys.has('arrowleft'));
 let y=+(keys.has('s')||keys.has('arrowdown'))-+(keys.has('w')||keys.has('arrowup'));
 if(x||y){dest=null;pendingService=null;pendingRoute.length=0;let s=Math.sin(scene.freeYaw??scene.yaw),c=Math.cos(scene.freeYaw??scene.yaw),a=x;x=c*a+s*y;y=-s*a+c*y}
 else if(dest){
  let dx=dest.x-data.me.x,dy=dest.y-data.me.y,d=Math.hypot(dx,dy);
  if(d<12){dest=pendingRoute.shift()||null;if(dest){dx=dest.x-data.me.x;dy=dest.y-data.me.y;d=Math.hypot(dx,dy);x=dx/(d||1);y=dy/(d||1)}}
  else{x=dx/d;y=dy/d}
 }
 let mag=Math.hypot(x,y)||1;x/=mag;y/=mag;
 if(Math.abs(x-motion.x)>.01||Math.abs(y-motion.y)>.01)motion={x,y,since:performance.now()};
 if(shouldSend({x,y,crouch,block},performance.now()))action('input',{x,y,crouch,block,seq:++inputSequence});
}
const movementTimer=setInterval(sendMovement,75);

const predict=createMovement();
let lastDraw=0,lastRaf=0,rafAverage=16.7,slowFrames=0,fastFrames=0,quality=1,rafId;
function frame(t=0){
 if(!scene?.ready)return;
 let rafDelta=lastRaf?t-lastRaf:1000/60;lastRaf=t;
 if(data&&!document.hidden&&$('panels').classList.contains('hidden')&&rafDelta>0&&rafDelta<250){
  rafAverage=rafAverage*.95+rafDelta*.05;
  slowFrames=rafAverage>20.5?slowFrames+1:Math.max(0,slowFrames-2);fastFrames=rafAverage<17.1?fastFrames+1:0;
  if(slowFrames>=45&&quality>.7){quality=Math.max(.7,Math.round((quality-.1)*10)/10);scene.setQuality(quality);slowFrames=fastFrames=0}
  else if(fastFrames>=900&&quality<1){quality=Math.min(1,Math.round((quality+.1)*10)/10);scene.setQuality(quality);slowFrames=fastFrames=0}
 }else{slowFrames=fastFrames=0;rafAverage=16.7}
 const elapsed=t-lastDraw;
 const budget=!data?1000:!$('panels').classList.contains('hidden')?1000/24:0;
 if(!document.hidden&&(!lastDraw||elapsed>=budget-.5)){
  const ms=lastDraw?elapsed:rafDelta,delta=Math.min(ms*.001,.05);
  interfaceUI?.compass(scene.yaw);
  const predicted=data?predict(data.me,motion,snapshotAt,t,delta):null;
  scene.render(data,target,delta,ms,predicted);
  lastDraw=t;
 }
 rafId=requestAnimationFrame(frame);
}
rafId=requestAnimationFrame(frame);
function shutdown(){
 cancelAnimationFrame(rafId);
 clearInterval(movementTimer);clearTimeout(toast.t);
 socket.removeAllListeners();socket.disconnect();
 interfaceUI?.dispose();
 scene?.dispose();
}
window.addEventListener('pagehide',event=>{if(!event.persisted)shutdown()});
if(import.meta.hot)import.meta.hot.dispose(shutdown);

menu();
