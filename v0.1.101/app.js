import {config as C} from './life-config.js';
import {GameInterface} from './ui-interface.js';
const $=id=>document.getElementById(id);
let interfaceUI=null,inventoryFilter='all';
const requestedPreview=new URLSearchParams(location.search).get('preview');
const previewMode=['hud','inventory','valley'].includes(requestedPreview)?requestedPreview:null;
const descriptions={vanguard:['Muhafız','Dayanıklılık'],arcanist:['Arkanist','Yüksek yetenek gücü'],ranger:['Gezgin','Uzun menzil'],mystic:['Mistik','Dengeli güç']};
const coords={findikli:[306,24],arhavi:[321,22],hopa:[334,21],rize:[288,27],trabzon:[267,29],erzurum:[315,51],ankara:[173,55],istanbul:[70,37],izmir:[48,78],antalya:[124,104],diyarbakir:[292,83]};
function storedToken(){try{return localStorage.getItem('realmToken')}catch{return null}}
function rememberToken(value){try{if(value)localStorage.setItem('realmToken',value);else localStorage.removeItem('realmToken')}catch{}}
function savedCharacters(){try{return JSON.parse(localStorage.getItem('realmCharacters')||'[]')}catch{return []}}
function rememberCharacter(name,token,cls){
 if(!name||!token)return;
 try{
  let list=savedCharacters().filter(c=>c.token!==token);
  list.unshift({name,token,cls});localStorage.setItem('realmCharacters',JSON.stringify(list.slice(0,12)));
 }catch{}
}
function renderSavedCharacters(){
 let box=$('savedCharacters');box.replaceChildren();
 for(let c of savedCharacters()){
  if(!c?.name||!c.token)continue;
  let b=document.createElement('button');b.type='button';b.textContent=c.name+' · Devam et';
  b.onclick=()=>{if(joining)return;token=c.token;enter('',true)};box.append(b);
 }
}
let cls='vanguard',token=storedToken(),data=null,meta=null,events=null,target=null,keys=new Set(),dest=null,active=false,pendingService=null;
let joining=false,lastJoinName='',graphicsProblem='';
let snapshotAt=performance.now(),motion={x:0,y:0,since:performance.now()};
let pendingRoute=[];
const colors={vanguard:'#e7b66e',arcanist:'#ae95ff',ranger:'#66d5a6',mystic:'#74c9ef'};
for(const [k,v] of Object.entries(descriptions)){
 let b=document.createElement('button');b.type='button';b.className='choice'+(k===cls?' selected':'');b.innerHTML='<b>'+v[0]+'</b><small>'+v[1]+'</small>';
 b.onclick=()=>{cls=k;document.querySelectorAll('.choice').forEach(x=>x.classList.remove('selected'));b.classList.add('selected')};$('choices').append(b);
}
function toast(s){$('toast').textContent=s;$('toast').style.display='block';clearTimeout(toast.t);toast.t=setTimeout(()=>$('toast').style.display='none',2200)}
async function post(url,obj){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
 try{
  let r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(obj),signal:controller.signal});
  let j;try{j=await r.json()}catch{throw Error('Bu adreste oyun sunucusu yanıt vermiyor. Sunucuda gösterilen adresi kontrol et.')}
  if(!r.ok){let error=Error(j.error||'Bağlantı hatası');error.status=r.status;throw error}return j;
 }catch(e){
  if(e.name==='AbortError'||e instanceof TypeError)throw Error('Oyun sunucusuna ulaşılamadı. node server.js çalışıyor mu kontrol et.');
  throw e;
 }finally{clearTimeout(timer)}
}
function action(type,extra={}){
 if(!active)return;
 if(previewMode){previewAction(type,extra);return}
 post('/action',{token,type,...extra}).catch(e=>toast(e.message));
}
function joinStatus(message,busy=false){$('joinStatus').textContent=message;$('joinButton').disabled=busy}
async function enter(name,resume=false){
 if(graphicsProblem){joinStatus(graphicsProblem,true);return}
 if(joining)return;
 joining=true;joinStatus('Oyuna bağlanılıyor…',true);
 let streamTimer;
 try{
  const requestedName=name.trim(),previous=resume?token:(lastJoinName===requestedName?token:null);
  meta=await post('/join',{token:previous,name:requestedName,cls});
  if(!meta?.token||!meta.classes||!meta.items)throw Error('Sunucu sürümü uyumsuz. Oyunu yeniden başlat.');
  token=meta.token;lastJoinName=requestedName;rememberToken(token);
  $('itemSelect').innerHTML='';for(const [k,v] of Object.entries(meta.items)){let o=document.createElement('option');o.value=k;o.textContent=v;$('itemSelect').append(o)}
  events?.close();
  events=new EventSource('/events?token='+encodeURIComponent(token));
  streamTimer=setTimeout(()=>{
   if(!joining)return;
   events?.close();joining=false;active=false;
   joinStatus('Oyun bağlantısı kurulamadı. Sunucuyu kontrol edip tekrar dene.');
  },10000);
  const stream=events;
  events.onmessage=e=>{
   if(events!==stream)return;
   try{
    data=JSON.parse(e.data);snapshotAt=performance.now();update();
    if(joining){
     rememberCharacter(data.me.name,token,data.me.cls);
     clearTimeout(streamTimer);joining=false;active=true;
     $('overlay').classList.add('hidden');joinStatus('');$('game').focus();
    }
   }catch(error){
    console.error('Oyun verisi işlenemedi:',error);
    clearTimeout(streamTimer);events?.close();joining=false;active=false;
    $('overlay').classList.remove('hidden');joinStatus('Oyun verisi açılamadı. Sayfayı yenileyip tekrar dene.');
   }
  };
  events.onerror=()=>{$('count').textContent='Bağlantı bekleniyor'};
 }catch(e){
  clearTimeout(streamTimer);joining=false;active=false;
  if(resume&&e.status===400){
   token=null;rememberToken(null);joinStatus('Önceki oturum bulunamadı. Karakter adını girerek devam et.');
  }else joinStatus(e.message||'Oyuna girilemedi. Tekrar dene.');
 }
}
$('join').onsubmit=e=>{e.preventDefault();enter($('playerName').value)};
$('changeCharacter').onclick=()=>{
 if(previewMode){location.href='/?preview=hud';return}
 if(!active)return;
 rememberCharacter(data?.me.name,token,data?.me.cls);
 events?.close();events=null;active=false;joining=false;data=null;meta=null;target=null;dest=null;
 keys.clear();pendingRoute=[];pendingService=null;token=null;lastJoinName='';rememberToken(null);
 closePanel();closeService(false);interfaceUI?.reset();
 $('playerName').value='';$('overlay').classList.remove('hidden');joinStatus('Yeni karakter oluştur veya kayıtlı karakterini seç.');
 renderSavedCharacters();$('playerName').focus();
};
let lastBag='',lastOrders='',lastStorage='',selectedItem=null;
let lastLoot='',lastDamage='',inputSequence=Date.now()*1000;
const slotLabels={seal:'Ruh Mührü',armor:'Zırh',helmet:'Kask',boots:'Ayakkabı',necklace:'Kolye',earrings:'Küpe'};
const potionNames={healthPotion:'Can İksiri',manaPotion:'Mana İksiri'};
function icon(id){return '<svg class="itemicon" aria-hidden="true"><use href="#i-'+id+'"/></svg>'}
function itemInfo(key,p,storage=false){
 let bag=storage?p.storage?.bag:p.bag,gear=storage?p.storage?.gear:p.gear;
 if(key.startsWith('g:')){let g=gear?.find(g=>g.id===key.slice(2));if(g)return {name:g.name,icon:g.slot||'seal',gear:g,desc:'Güç +'+g.power+' · Can +'+g.vitality+' · +'+g.up}}
 let k=key.slice(2);return {name:meta?.items[k]||potionNames[k]||k,icon:k==='lambMeat'?'meat':k==='manaPotion'?'manaPotion':k.includes('Potion')?'potion':'crystal',qty:bag?.[k]||0,item:k};
}
function itemIcon(id){return '<svg class="itemicon" aria-hidden="true"><use href="#'+
 (['potion','manaPotion','crystal','seal','armor','helmet','boots','necklace','earrings'].includes(id)?'art-':'i-')+id+'"/></svg>'}
function renderGrid(el,p,storage,onSelect){
 el.replaceChildren();el.style.setProperty('--rows',storage?18:9);
 const entries=(storage?p.storageLayout:p.inventoryLayout)||[],compact=el.id==='bagGrid';
 for(const e of entries){
  let info=itemInfo(e.key,p,storage),b=document.createElement('button');b.className='griditem';
  if(!compact){b.style.gridColumn=(e.x+1)+' / span '+e.w;b.style.gridRow=(e.y+1)+' / span '+e.h}
  b.dataset.kind=info.gear?'gear':info.item?.includes('Potion')?'potion':'material';b.dataset.item=info.item||'';
  if(!storage)b.hidden=inventoryFilter!=='all'&&b.dataset.kind!==inventoryFilter;
  b.title=info.name+(info.desc?' · '+info.desc:' ×'+info.qty);b.innerHTML=itemIcon(info.icon);
  if(info.qty>1){let n=document.createElement('small');n.textContent=info.qty;b.append(n)}
  b.draggable=true;b.ondragstart=ev=>ev.dataTransfer.setData('text/plain',e.key);
  b.onclick=()=>onSelect(e.key,info);el.append(b);
 }
 if(compact)for(let i=entries.length;i<36;i++){
  let empty=document.createElement('span');empty.className='empty-cell';empty.setAttribute('aria-hidden','true');el.append(empty);
 }
}
function renderBag(p){
 $('equipmentLeft').replaceChildren();$('equipmentRight').replaceChildren();
 $('itemDetail').textContent='Bir eşya seç.';
 $('bagCapacity').textContent=p.bagUsed+' / '+p.bagCapacity;
 for(const [slot,label] of Object.entries(slotLabels)){
  let id=slot==='seal'?p.equipped:p.equipment?.[slot],g=p.gear?.find(g=>g.id===id);
  let b=document.createElement('button');b.className='equipslot slot-'+slot;b.innerHTML=itemIcon(slot)+'<small>'+label+'</small>';b.title=g?g.name:label+' boş';
  if(g)b.classList.add('filled');
  b.onclick=()=>{if(g)$('itemDetail').textContent=g.name+' · Güç +'+g.power+' · Can +'+g.vitality};
  b.ondragover=e=>e.preventDefault();b.ondrop=e=>{e.preventDefault();let k=e.dataTransfer.getData('text/plain'),info=itemInfo(k,p);if(info.gear&&(info.gear.slot||'seal')===slot)action('equip',{id:info.gear.id})};
  $(['helmet','armor','boots'].includes(slot)?'equipmentLeft':'equipmentRight').append(b);
 }
 renderGrid($('bagGrid'),p,false,(key,info)=>{
  selectedItem=key;let detail=$('itemDetail');detail.replaceChildren();
  let label=document.createElement('span');label.textContent=info.name+' · '+(info.desc||'Adet '+info.qty);detail.append(label);
  const add=(title,fn)=>{let b=document.createElement('button');b.textContent=title;b.onclick=fn;detail.append(b)};
  if(info.gear){
   add('Kuşan',()=>action('equip',{id:info.gear.id}));
   add('Satışa koy',()=>{let price=Number(prompt('Birim fiyat (altın)'));if(price>0)action('listGear',{id:info.gear.id,price})});
  }else if(potionNames[info.item])add('Kullan',()=>potion(info.item));
 });
}
document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{
 inventoryFilter=b.dataset.filter;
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
 const p=data.me;
 interfaceUI?.update(data);updateLife(p);
 if($('panels').classList.contains('character-mode'))interfaceUI?.character(p,meta);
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
 setText('zone',p.region||'Saimin Vadisi');setText('levelBadge','BÖLGE '+p.regionLevel);
 setText('count',(data.players.length+1)+' oyuncu');
 setText('name',p.name);setText('className',meta.classes[p.cls].name);
 $('safeBadge').classList.toggle('hidden',!p.safe);
 $('merchantButton').classList.toggle('hidden',!p.nearMerchant);
 $('storageButton').classList.toggle('hidden',!p.nearStorage);
 if(!p.nearMerchant&&!$('shopWindow').classList.contains('hidden'))closeService();
 if(!p.nearStorage&&!$('storageWindow').classList.contains('hidden'))closeService();
 setText('healthCount','Can ×'+(p.bag.healthPotion||0));
 setText('manaCount','Mana ×'+(p.bag.manaPotion||0));
 let current=data.mobs.find(m=>m.id===target);
 if(p.safe)target=null;
 else if(!current||current.hp<=0||Math.hypot(current.x-p.x,current.y-p.y)>320){
  target=null;
  if($('autoTarget').checked){
   let nearest=320;
   for(const m of data.mobs){if(m.kind==='lamb')continue;let d=Math.hypot(m.x-p.x,m.y-p.y);if(d<nearest){nearest=d;target=m.id}}
  }
 }
 $('avatar').style.color=colors[p.cls];setText('lvl',p.level);setText('gold',p.gold);setText('up','+'+p.up);
 const skillNames={vanguard:'Koruma',arcanist:'Alan darbesi',ranger:'Uzak darbe',mystic:'İyileşme'};
 let skillLabel=$('skill').querySelector('small');if(skillLabel.textContent!==skillNames[p.cls])skillLabel.textContent=skillNames[p.cls];
 $('skill').title=skillNames[p.cls]+' · Q · 15 mana';
 for(const [id,v,max] of [['health',p.hp,p.maxHp],['mana',p.mana,100],['stamina',p.stamina??100,100],['xp',p.xp,p.xpNext]]){
  $(id).style.width=Math.max(0,Math.min(100,v/max*100))+'%';setText(id+'Text',Math.ceil(v)+' / '+max);
 }
 let mapNow=performance.now();if(mapNow-lastMapDraw>=250){
  lastMapDraw=mapNow;interfaceUI?.drawMini(data,scene?.yaw);
  if(!$('panels').classList.contains('hidden')&&!$('atlas').classList.contains('hidden'))drawMap($('worldmap'),false);
 }
 $('skill').classList.toggle('cooldown',Date.now()<(p.skillReady||0)||p.mana<15);
 const m=data.mobs.find(m=>m.id===target);
 setText('target',m?(m.kind==='lamb'?'Kuzu · ':'Hedef · ')+Math.ceil(m.hp)+' / '+m.max:'Hedef seçilmedi');

 const bag=JSON.stringify([p.bag,p.gear,p.equipped,p.equipment,p.inventoryLayout]);
 if(bag!==lastBag){lastBag=bag;renderBag(p)}
 if(!$('storageWindow').classList.contains('hidden')){
  let sig=JSON.stringify([p.bag,p.gear,p.equipped,p.equipment,p.storage,p.storageLayout,p.inventoryLayout]);
  if(sig!==lastStorage){lastStorage=sig;renderStorage(p)}
 }
 setText('upgradeText','Geliştirme +'+p.up+' → +'+(p.up+1)+' · '+(50*(p.up+1))+' altın ve 1 Mana Parçası. Can ve yetenek gücü artar.');
 $('upgrade').disabled=p.up>=20||p.gold<50*(p.up+1)||!p.bag.shard;
 setText('talentText','Kullanılabilir puan: '+(p.level-1-p.pointsSpent)+' · Güç '+(p.power||0)+' / Can yenilenmesi '+(p.vitality||0)+' / Mana yenilenmesi '+(p.focus||0));
 document.querySelectorAll('[data-branch]').forEach(b=>b.disabled=p.level-1<=p.pointsSpent);
 const signature=JSON.stringify(data.orders);
 if(signature!==lastOrders){lastOrders=signature;let box=$('orders');box.replaceChildren();
 if(!data.orders.length){box.textContent='Henüz satış ilanı yok.';return}
 for(const o of data.orders){let row=document.createElement('div');row.className='order';let label=document.createElement('span');label.textContent=(o.gear?o.gear.name+' +'+o.gear.up+' (Güç '+o.gear.power+', Can '+o.gear.vitality+')':meta.items[o.item])+' × '+o.qty+' · '+o.price+' altın/adet · '+o.name;
 let b=document.createElement('button');b.textContent=o.seller===p.id?'İptal':'1 adet al';b.onclick=()=>action(o.seller===p.id?'cancel':'buy',{id:o.id});row.append(label,b);box.append(row)}
 }
}
$('upgrade').onclick=()=>action('upgrade');
document.querySelectorAll('[data-branch]').forEach(b=>b.onclick=()=>action('talent',{branch:b.dataset.branch}));
$('listing').onsubmit=e=>{e.preventDefault();action('list',{item:$('itemSelect').value,qty:+$('qty').value,price:+$('price').value})};
function openPanel(tab){
 closeService(false);
 pendingService=null;pendingRoute=[];
 $('panels').classList.remove('hidden');
 $('panels').classList.toggle('character-mode',tab==='bag');
 if(tab==='bag')interfaceUI?.showCharacter(scene,data?.me,meta);else interfaceUI?.closeCharacter();
 document.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('active',x.dataset.tab===tab));
 document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('hidden',x.id!==tab));
 keys.clear();dest=null;sendMovement();if(data)drawMap($('worldmap'),false);
}
function closePanel(){$('panels').classList.add('hidden');$('panels').classList.remove('character-mode');interfaceUI?.closeCharacter();canvas.focus()}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>openPanel(b.dataset.tab));
document.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>openPanel(b.dataset.open));
$('openMap').onclick=()=>openPanel('atlas');$('closePanel').onclick=closePanel;
function openService(type){
 pendingService=null;pendingRoute=[];
 $('panels').classList.add('hidden');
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
 if(item==='healthPotion'?p.hp>=p.maxHp:p.mana>=100)return toast('Bu değer zaten dolu.');
 action('usePotion',{item});
}
$('healthQuick').onclick=()=>{potion('healthPotion');canvas.focus()};
$('manaQuick').onclick=()=>{potion('manaPotion');canvas.focus()};
$('fullscreen').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen?.().catch(()=>toast('Tam ekran açılamadı.'))};
function drawMap(el,mini){
 if(!data)return;
 let c=el.getContext('2d'),w=el.width,h=el.height;
 c.fillStyle='#253e2e';c.fillRect(0,0,w,h);
 let sx=w/4800,sy=h/2880;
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
function hit(skill){if(!data)return;if(data.me.life?.job){action('cancelGather');return}if(target==null){toast('Önce bir hedef seç.');return}action(skill?'skill':'attack',{target});canvas.focus()}
$('hit').onclick=()=>hit(false);$('skill').onclick=()=>hit(true);
window.addEventListener('keydown',e=>{
 if(!active)return;
 if(e.key==='Enter'&&e.target===document.body&&$('panels').classList.contains('hidden')){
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
  if(e.key.toLowerCase()==='e'&&data?.me.nearMerchant){openService('shop');return}
  if(e.key.toLowerCase()==='t'&&data?.me.nearStorage){openService('storage');return}
 }
 if(e.key.toLowerCase()==='l'&&!e.repeat&&!$('panels').classList.contains('hidden')&&!$('life').classList.contains('hidden')){closePanel();return}
 let panelKeys={l:'life',b:'bag',m:'atlas',k:'growth',p:'market'};
 if(panelKeys[e.key.toLowerCase()]&&!e.repeat){e.preventDefault();openPanel(panelKeys[e.key.toLowerCase()]);return}
 if(!$('panels').classList.contains('hidden'))return;
 let k=e.key.toLowerCase();if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright',' '].includes(k))e.preventDefault();
 if(k==='shift'&&!e.repeat)dodge();
 keys.add(k);if(!e.repeat&&movementKeys.has(k))sendMovement();
 if(k===' '&&!e.repeat)hit(false);if(k==='q'&&!e.repeat)hit(true);
});
function dodge(){
 let x=+(keys.has('d')||keys.has('arrowright'))-+(keys.has('a')||keys.has('arrowleft'));
 let y=+(keys.has('s')||keys.has('arrowdown'))-+(keys.has('w')||keys.has('arrowup'));
 if(x||y){let s=Math.sin(scene.yaw),c=Math.cos(scene.yaw);action('dodge',{x:c*x+s*y,y:-s*x+c*y})}else toast('Kaçınmak için bir yön seç.');
}
$('dodge').onclick=dodge;
window.addEventListener('keyup',e=>{let k=e.key.toLowerCase();keys.delete(k);if(movementKeys.has(k))sendMovement()});
window.addEventListener('blur',()=>{keys.clear();dest=null;pendingService=null;pendingRoute=[];sendMovement()});
import {RealmScene,predictPosition} from './three-scene.js';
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
 if(previewMode){interfaceUI.receiveChat({id:crypto.randomUUID(),name:data.me.name,text,at:Date.now()});return}
 await post('/action',{token,type:'chat',text});
});
$('chatInput').addEventListener('focus',()=>{keys.clear();sendMovement()});
let orbit=null;
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('pointerdown',e=>{if(scene?.ready&&e.button===2){orbit={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);e.preventDefault()}});
canvas.addEventListener('pointermove',e=>{if(orbit){scene.yaw-=(e.clientX-orbit.x)*.008;scene.pitch=Math.max(.18,Math.min(1.12,scene.pitch+(e.clientY-orbit.y)*.005));orbit.x=e.clientX;orbit.y=e.clientY}});
canvas.addEventListener('pointerup',()=>orbit=null);
canvas.addEventListener('pointercancel',()=>orbit=null);
canvas.addEventListener('wheel',e=>{if(!scene?.ready)return;e.preventDefault();scene.distance=Math.max(.6,Math.min(2.1,scene.distance+e.deltaY*.001))},{passive:false});
canvas.onclick=e=>{
 canvas.focus();if(!data||!scene.ready)return;
 const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)*canvas.width/r.width,y=(e.clientY-r.top)*canvas.height/r.height;
 const npc=scene.pickService(x,y);
 if(npc){approachService(npc);return}
 pendingService=null;pendingRoute=[];
 const m=scene.pick(data.mobs,x,y);
 if(m){target=m.id;dest=null;sendMovement()}else{const p=scene.ground(x,y);if(p){dest=p;sendMovement()}}
};
const movementKeys=new Set(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright']);
function sendMovement(){
 if(!data)return;
 let x=+(keys.has('d')||keys.has('arrowright'))-+(keys.has('a')||keys.has('arrowleft'));
 let y=+(keys.has('s')||keys.has('arrowdown'))-+(keys.has('w')||keys.has('arrowup'));
 if(x||y){dest=null;pendingService=null;pendingRoute=[];let s=Math.sin(scene.yaw),c=Math.cos(scene.yaw),a=x;x=c*a+s*y;y=-s*a+c*y}
 else if(dest){
  let dx=dest.x-data.me.x,dy=dest.y-data.me.y,d=Math.hypot(dx,dy);
  if(d<12){dest=pendingRoute.shift()||null;if(dest){dx=dest.x-data.me.x;dy=dest.y-data.me.y;d=Math.hypot(dx,dy);x=dx/(d||1);y=dy/(d||1)}}
  else{x=dx/d;y=dy/d}
 }
 let mag=Math.hypot(x,y)||1;x/=mag;y/=mag;
 if(Math.abs(x-motion.x)>.01||Math.abs(y-motion.y)>.01)motion={x,y,since:performance.now()};
 action('input',{x,y,seq:++inputSequence});
}
setInterval(sendMovement,300);
setInterval(()=>{if(dest)sendMovement()},70);
let lastDraw=0,renderCost=0,frameBudget=1000/60,lastRaf=0,rafAverage=16.7,slowFrames=0,fastFrames=0,quality=1;
function frame(t=0){
 if(!scene?.ready)return;
 interfaceUI?.compass(scene.yaw);
 let rafDelta=t-lastRaf;lastRaf=t;
 if(data&&!document.hidden&&rafDelta>0&&rafDelta<100){
  rafAverage=rafAverage*.95+rafDelta*.05;
  slowFrames=rafAverage>24?slowFrames+1:0;fastFrames=rafAverage<19.5?fastFrames+1:0;
  if(slowFrames>=90&&quality>.7){quality=Math.max(.7,Math.round((quality-.1)*10)/10);scene.setQuality(quality);slowFrames=fastFrames=0}
  else if(fastFrames>=300&&quality<1){quality=Math.min(1,Math.round((quality+.1)*10)/10);scene.setQuality(quality);slowFrames=fastFrames=0}
 }else{slowFrames=fastFrames=0;rafAverage=16.7}
 let elapsed=t-lastDraw,budget=data?frameBudget:1000;
 if(!document.hidden&&(!lastDraw||elapsed>=budget-.5)){
  let began=performance.now();
  let visual=data;
  if(data&&!(data.me.effect?.kind==='dodge'&&data.me.effect.until>Date.now())){
   let dt=Math.max(0,Math.min(120,t-Math.max(snapshotAt,motion.since)))*.1;
   visual={...data,me:{...data.me,...predictPosition(data.me.x,data.me.y,motion.x*dt,motion.y*dt)}};
  }
  scene.render(visual,target,colors);
  renderCost=renderCost*.92+(performance.now()-began)*.08;
  frameBudget=renderCost>17?1000/30:renderCost>10?1000/45:1000/60;
  lastDraw=elapsed<budget?t:t-(elapsed%budget);
 }
 requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
renderSavedCharacters();
function previewLayout(p){
 const sizes={seal:[1,2],armor:[2,3],helmet:[2,2],boots:[2,2],necklace:[1,2],earrings:[1,1]};
 const worn=new Set([p.equipped,...Object.values(p.equipment)]),cells=Array(45).fill(false),entries=[];
 let objects=[...p.gear.filter(g=>!worn.has(g.id)).map(g=>({key:'g:'+g.id,size:sizes[g.slot]||[1,2]})),
  ...Object.entries(p.bag).filter(([,n])=>n>0).map(([k])=>({key:'i:'+k,size:[1,1]}))];
 objects.sort((a,b)=>b.size[1]-a.size[1]||b.size[0]-a.size[0]);
 for(let obj of objects){
  let [w,h]=obj.size,placed=false;
  for(let y=0;y<=9-h&&!placed;y++)for(let x=0;x<=5-w&&!placed;x++){
   let idx=[];for(let dy=0;dy<h;dy++)for(let dx=0;dx<w;dx++)idx.push((y+dy)*5+x+dx);
   if(idx.some(i=>cells[i]))continue;idx.forEach(i=>cells[i]=true);entries.push({key:obj.key,x,y,w,h});placed=true;
  }
 }
 p.inventoryLayout=entries;p.bagUsed=cells.filter(Boolean).length;
}
function startPreview(){
 let gear=[{id:'w0',slot:'seal',name:'Kum Mührü',power:4,vitality:3,up:2}];
 let equipment={};
 for(let [i,slot] of ['armor','helmet','boots','necklace','earrings'].entries()){
  let id='w'+(i+1);equipment[slot]=id;
  gear.push({id,slot,name:'Eskitilmiş '+slotLabels[slot],power:2,vitality:4,up:0});
 }
 for(let [i,slot] of ['armor','helmet','boots','necklace','earrings','seal','helmet'].entries())
  gear.push({id:'g'+i,slot,name:['Deri Zırh','Bronz Kask','Yolcu Çizmesi','Vadi Kolyesi','Kristal Küpe','Kadim Mühür','Muhafız Kaskı'][i],power:i+1,vitality:3,up:0});
 let p={id:'preview',name:'Kum Muhafızı',cls:'vanguard',level:24,x:360,y:360,zone:'findikli',
  region:'Saimin Yeri',regionLevel:1,safe:true,nearMerchant:false,nearStorage:true,
  hp:348,maxHp:410,mana:76,stamina:84,xp:1280,xpNext:2100,gold:1840,up:2,power:5,
  pointsSpent:8,gear,equipped:'w0',equipment,bagCapacity:45,
  bag:{healthPotion:8,manaPotion:5,shard:12,ore:7,essence:3,relic:1}};
 previewLayout(p);
 meta={classes:{vanguard:{name:'Muhafız'}},items:{shard:'Mana Parçası',ore:'Vaditaşı',essence:'Öz Kristali',relic:'Kadim Mühür'}};
 data={me:p,players:[],mobs:[],orders:[],chat:[
  {id:'c1',name:'Sistem',text:'Saimin Yeri’ne hoş geldin.',at:Date.now()-120000},
  {id:'c2',name:'Eren',text:'Vadi kapısında buluşalım.',at:Date.now()-75000},
  {id:'c3',name:'Sistem',text:'Depocu ve iksirci şehirde hizmet veriyor.',at:Date.now()-30000}
 ]};
 if(previewMode==='valley'){
  Object.assign(p,{x:930,y:612,safe:false,nearStorage:false,region:'Yeşil Vadi'});
  Object.assign(scene,{yaw:-1.96,pitch:.27,distance:.67});
  scene.headings.set('p'+p.id,{x:p.x,y:p.y,angle:scene.yaw+Math.PI});
  data.mobs=[[1030,671],[1112,694],[1148,654]].map(([x,y],i)=>({id:i+1,x,y,level:2,hp:67,max:67,aggro:p.id}));
 }
 active=true;scene?.primePreviewTerrain(p.x,p.y);$('overlay').classList.add('hidden');update();interfaceUI.drawMini(data,scene?.yaw);
 if(previewMode==='inventory')openPanel('bag');
}
function previewAction(type,extra){
 if(!data)return;
 let p=data.me;
 if(type==='equip'){
  let g=p.gear.find(g=>g.id===extra.id);if(!g)return;
  if(g.slot==='seal')p.equipped=g.id;else p.equipment[g.slot]=g.id;
  previewLayout(p);
 }else if(type==='usePotion'){
  if(!(p.bag[extra.item]>0))return;p.bag[extra.item]--;
  if(extra.item==='healthPotion')p.hp=Math.min(p.maxHp,p.hp+65);else p.mana=Math.min(100,p.mana+45);
  previewLayout(p);
 }else if(type==='talent'){p[extra.branch]=(p[extra.branch]||0)+1;p.pointsSpent++}
 else return;
 update();
}
if(previewMode&&!graphicsProblem)startPreview();
else if(token&&!graphicsProblem)enter('',true);
