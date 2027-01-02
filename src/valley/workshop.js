import {formulas,capacity,duration,quote,weaponLevel,forgeNames} from '../../shared/kadim-forge.js';
import original from '../../shared/recipes.json';
const recipes=[...formulas,...original];
const $=id=>document.getElementById(id);
const stations={smelter:'Dökümhane',woodshop:'Marangoz',tannery:'Tabakhane',loom:'Dokuma tezgâhı',stonecutting:'Taş kesimi',forge:'Demirhane',outfitting:'Zırh ustası',workshop:'Atölye',arcana:'Simya',kitchen:'Mutfak',camp:'Kampçılık'};
const art={
 lambMeat:['#d8907b','M31 18 46 7Q48 1 53 5L55 9Q64 11 59 17L43 27Q49 47 25 56Q8 61 5 43Q3 24 31 18Z M19 32Q33 23 35 36T19 44Z'],
 meat:['#ab4c41','M6 36Q-1 22 20 15L42 9Q61 10 58 29L48 47Q39 58 22 51Z M6 32Q20 48 36 41T58 22 M25 23Q32 13 40 23T25 30Z'],
 flint:['#718598','M7 48 17 27 45 6 55 17 46 41 31 56Z M7 48 32 36 45 6 M32 36 46 41'],
 shard:['#70bdea','M9 45 11 21 24 36 35 5 49 18 38 44 57 31 47 54 21 59Z M35 5 30 42 49 18 M30 42 21 59'],
 relic:['#bf924c','M32 4 56 18 56 46 32 60 8 46 8 18Z M32 11 49 22 49 42 32 53 15 42 15 22Z M32 20 40 32 32 44 24 32Z'],
 essence:['#b48ada','M32 5Q24 22 13 35A20 20 0 1 0 51 35Q41 22 32 5Z M32 23 40 39 32 50 24 39Z'],
 ore:['#74a88d','M6 44 18 19 29 22 43 7 54 26 60 45 35 56Z M18 19 24 44 6 44 M29 22 35 56 54 26 43 7'],

 sudak_fish:['#84acab','M4 31Q23 7 47 27L59 17V46L47 36Q23 57 4 31Z M19 23Q24 31 19 40 M13 29H15'],
 clam:['#d7a6a4','M21 52Q-9 21 13 17Q30 0 49 16Q73 22 42 52Z M32 50V12 M26 50L12 19 M39 50L51 19'],
 seaweed:['#6fbd74','M30 58Q7 49 10 20Q26 28 30 58 M33 58Q24 24 38 5Q49 18 33 58 M37 55Q43 25 57 23Q55 49 37 55'],
 grilledChop:['#c57238','M37 15 50 5Q62 2 56 12L43 25Q52 48 27 55Q5 58 5 37Q6 14 37 15Z M14 30 27 46 M21 23 36 42 M31 21 40 33'],
 iron_ingot:['#92a6b6','M4 28 14 15 44 7 57 14 60 31 21 46 3 38Z M4 28 21 35 57 14 M21 35V46 M14 15 26 22 44 7'],
 timber:['#b77b46','M5 34 41 10 58 17 57 27 22 54 5 46Z M5 34 22 41 58 17 M22 41V54 M14 37 50 14 M33 39 47 29'],
 coarse_leather:['#975435','M8 14 18 5Q32 20 46 5L57 15Q41 33 56 49L44 59Q32 43 17 58L6 48Q21 32 8 14Z M21 20Q27 33 18 43'],
 linen:['#ddc396','M6 39 15 15 56 11 50 40 55 47 12 55 5 49Z M6 39 50 33 M6 45 50 40 M24 15 17 38 M31 14 24 37'],
 stone_block:['#847e74','M6 21 35 8 58 17 57 44 27 56 6 47Z M6 21 27 31 58 17 M27 31V56 M17 27 14 36 19 41'],
 iron_pickaxe:['#96a5b3','M8 53 36 21 42 26 14 59Z M14 6Q52 5 59 47L43 29 34 22Z'],
 travel_ration:['#cd8942','M5 39Q8 10 43 14Q58 14 59 36Q43 58 5 46Z M5 39Q32 48 59 32 M19 20 26 31 M30 16 37 27 M42 15 48 24'],
 camp:['#ac6944','M4 49 25 10 48 15 61 48 38 54Z M25 10 38 54 M13 49 24 29 30 52Z'],
 herb:['#729d60','M10 56 39 21 M25 38Q8 36 9 12Q31 19 25 38 M31 30Q28 5 56 6Q52 29 31 30 M20 46Q42 26 56 38Q44 55 20 46'],
 iron_ore:['#9b8774','M5 39 10 23 29 9 50 16 60 38 44 54 19 52Z M10 23 27 30 50 16 M27 30 19 52 M27 30 44 54 47 34 60 38']
};
const aliases={cleanIron:'iron_ingot',charcoal:'timber',upgradeStone:'relic',silver_ingot:'iron_ingot',green_wood:'timber',rawhide:'coarse_leather',hemp_fiber:'linen',stone:'stone_block',silver_ore:'iron_ore'};
const symbols={iron_sword:'sword',iron_armor:'armor',cut_gem:'crystal',raw_gem:'crystal',health_potion:'potion'};
export function craftIcon(id){
 const symbol=symbols[id];
 if(symbol)return '<svg class="itemicon"><use href="#art-'+symbol+'"/></svg>';
 const drawing=art[aliases[id]||id];
 if(!drawing)return '';
 const fill=id.startsWith('silver')?'#dce6ef':drawing[0];
 return '<svg class="itemicon" viewBox="0 0 64 64"><path d="'+drawing[1]+'" fill="'+fill+'" stroke="#eddaac" stroke-width="1.6" stroke-linejoin="round"/></svg>';
}
let current=original[0],signature='';
export function drawWorkshop(p,meta,socket,now=Date.now()){
 const busy=p.forge,batch=formulas.includes(current),input=$('forgeQty'),select=$('forgeBonus');
 const refresh=()=>{signature='';drawWorkshop(p,meta,socket,now)};
 $('forgeBusy').hidden=!busy;
 if(busy){
  $('forgeProgress').max=busy.ms;
  $('forgeProgress').value=busy.ms-Math.max(0,busy.end-now);
  $('forgeStatus').textContent=forgeNames[busy.id]+' × '+busy.count+' · '+Math.max(0,(busy.end-now)/1000).toFixed(1)+' sn';
 }
 const key=JSON.stringify([current.id,p.safe,p.bag,p.gold,p.weapon,p.tempering,p.luck,busy,p.smithXP,p.smithLevel,p.miningRank,p.miningXP,p.loggingXP,p.loggingLevel,p.miningLevel]);
 if(key===signature)return;
 $('forgeCancel').onclick=()=>socket.emit('kadim:cancel');
 $('forgeSkills').textContent='Madencilik '+p.miningRank+' '+p.miningLevel+' · '+p.miningXP+' XP / Odunculuk '+p.loggingLevel+' · '+p.loggingXP+'/300 XP / Demircilik '+p.smithLevel+' · '+p.smithXP+'/300 XP';
 const prev=Number(select.value)||0,level=weaponLevel(p);
 select.replaceChildren(new Option('Yok','0'));
 if(level>=5&&level<8)for(const n of [5,10,15]){
  if(p.luck?.[n])select.add(new Option('+'+n+' puan × '+p.luck[n],String(n),false,n===prev));
 }
 select.onchange=refresh;
 const bonus=Number(select.value),cost=quote(p,bonus);
 $('forgeWeapon').textContent=p.weapon?(meta.items[p.weapon]||p.weapon)+' +'+level+(cost?' → +'+(level+1):' · Maksimum'):'Silah kuşan';
 $('forgeCost').textContent=cost?(meta.items[cost.input]||forgeNames[cost.input]||cost.input)+' '+(p.bag[cost.input]||0)+' / '+cost.count+' · Altın '+p.gold+' / '+cost.gold:'';
 $('forgeOdds').textContent=cost?'Başarı %'+cost.chance+' · Kondisyon '+cost.condition+'/100 · Başarısızlıkta −5, seviye korunur.':'';
 const repair=cost?.condition===0;
 $('forgeUpgrade').textContent=repair?'Tamir et':'Geliştir';
 $('forgeUpgrade').disabled=!!busy||!p.safe||(!repair&&!cost?.ready);
 $('forgeUpgrade').onclick=()=>socket.emit('kadim:upgrade',{weapon:p.weapon,level,condition:cost.condition,bonus,repair});
 $('forgeBatch').hidden=!batch;
 input.max=capacity(p,current);
 input.oninput=refresh;
 $('forgeAll').onclick=()=>{input.value=Math.max(1,capacity(p,current));refresh()};
 const quantity=batch?Number(input.value):1;
 signature=key;
 const plans=$('plans');
 if(!plans.children.length)for(const recipe of recipes){
  const b=document.createElement('button');
  b.innerHTML=craftIcon(recipe.id)+'<span></span>';
  b.lastElementChild.textContent=recipe.label;
  plans.append(b);
 }
 for(let i=0;i<recipes.length;i++){
  const recipe=recipes[i],b=plans.children[i];
  b.onclick=()=>{current=recipe;input.value=1;drawWorkshop(p,meta,socket,now)};
  b.classList.toggle('ready',Object.entries(recipe.inputs).every(([k,n])=>p.bag[k]>=n));
  b.setAttribute('aria-pressed',String(current===recipe));
 }
 $('station').textContent=stations[current.station].toLocaleUpperCase('tr');
 $('productName').textContent=current.label;
 $('productArt').innerHTML=craftIcon(current.id);
 $('productCount').textContent='Üretim × '+current.output[current.id]*quantity+'   ·   Çantada '+(p.bag[current.id]||0);
 const ingredients=$('ingredients');ingredients.replaceChildren();
 let missing=0;
 for(const [id,each] of Object.entries(current.inputs)){
  const need=each*quantity;
  const have=p.bag[id]||0,row=document.createElement('div');
  if(have<need)missing++;
  row.className=have>=need?'enough':'short';
  row.innerHTML=craftIcon(id)+'<span></span><b></b><progress></progress>';
  row.querySelector('span').textContent=meta.items[id]||id;
  row.querySelector('b').textContent=have+' / '+need;
  row.lastChild.max=need;row.lastChild.value=Math.min(have,need);
  ingredients.append(row);
 }
 $('recipeStatus').textContent=missing?'Eksik malzeme türü · '+missing:'✓ Malzemeler hazır';
 $('supply').textContent=p.safe?(current.id==='grilledChop'?'3 ile ye · 10 dakika +%15 hasar':'Fındıklı Kalesi'):'Üretim için kaleye dön.';
 $('make').textContent=batch?'Üret · '+(duration(p,current)/1000).toFixed(1)+' sn':'Üret';
 $('make').disabled=!!busy||!p.safe||!!missing||!Number.isSafeInteger(quantity)||quantity<1;
 $('make').onclick=()=>batch?socket.emit('kadim:start',{id:current.id,count:quantity}):socket.emit('craft:make',current.id);
}
