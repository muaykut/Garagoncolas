import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {aggressionConfig as config,resolveMonsterAggression as resolve,rankLabels} from '../shared/aggressionConfig.js';
import {createValley,rollParpali} from '../server/modules/valley.mjs';
import {createCharacter,calculateStats} from '../server/modules/equipment.mjs';
import {LifeSkillSystem} from '../server/modules/life-system.js';
import {lootConfig} from '../shared/loot.js';

const json=name=>JSON.parse(readFileSync(new URL('../shared/'+name+'.json',import.meta.url)));
const classes=json('classes'),gear=json('equipment').items;

test('Seviye eşiği, geçersiz seviyeler ve tek doğuş kararı',()=>{
 for(const level of [1,2,3,4,0,null,undefined,NaN,Infinity]){
  const m=resolve({level});
  assert.equal(m.isAggressive,false);
  assert.equal(m.canRetaliate,true);
 }
 for(const level of [5,6,60])assert.ok(resolve({level}).isAggressive);
 assert.ok(resolve({level:4},{...config,aggressiveMinLevel:4}).isAggressive);
 const cfg={...config,speciesOverrides:{parpali:{aggressionRate:.5}}};
 let calls=0;
 const m=resolve({kind:'parpali',level:5},cfg,()=>{calls++;return .49});
 assert.ok(m.isAggressive);
 assert.equal(calls,1);
 assert.equal(resolve({kind:'parpali',level:5},cfg,()=>.5).isAggressive,false);
 assert.equal(resolve({level:1,aggroOverride:'always_aggressive'}).aggroReason,'override');
 assert.equal(resolve({level:1,isElite:true},{...config,rankOverrides:{elite:{aggroOverride:'always_passive'}}}).canRetaliate,false);
});

test('Özel sınıflar, Türkçe adlar, bayraklar ve hayvan önceliği',()=>{
 for(const rank of ['ŞAMPİYON','Dev','ELİT','önder','LİDER','ALFA','alpha','mini_boss','Mini-Boss','PATRON','eşsiz','benzersiz',...Object.keys(rankLabels)]){
  for(const level of [1,2,3,4]){
   const m=resolve({tier:rank,level});
   assert.equal(m.aggroReason,'special_rank',rank);
   assert.ok(m.isAggressive&&m.aggroRadius>130);
  }
 }
 for(const key of ['elite','isElite','isBoss','isChampion','isGiant','isUnique','isLeader','isMiniBoss']){
  assert.ok(resolve({level:1,[key]:true}).isAggressive);
 }
 for(const kind of ['lamb','kuzu']){
  const m=resolve({kind,level:50,isBoss:true,aggroOverride:'always_aggressive'});
  assert.equal(m.canRetaliate,false);assert.equal(m.isAggressive,false);
 }
 const life=new LifeSkillSystem(()=>0,()=>{},{});
 const lamb=life.lambs.find(m=>m.hp>0);
 life.strike(lamb,lamb,1,1234);
 assert.equal(lamb.state,'Flee');
 assert.equal(lootConfig.equipmentChance,.25);
 assert.deepEqual(Object.values(lootConfig.tiers).map(t=>t.weight),[55,30,13,2]);
});

function arena(t,def={}){
 let now=1000000,step,snapshot,seed=42;
 t.mock.method(Math,'random',()=>((seed=seed*16807%2147483647)/2147483647));
 t.mock.method(Date,'now',()=>now);
 t.mock.method(globalThis,'setInterval',fn=>{step=fn});
 const join=createValley({},()=>{},classes,p=>calculateStats(p,classes,gear),{},json('recipes'),gear,json('settlement'),
  [{...json('enemies')[0],id:'arena',...def}]);
 function player(id){
  const profile=createCharacter({id,name:id,classId:'ranger'},classes,gear),handlers={};
  const emit=(k,v)=>{if(k==='game:error')assert.fail(v);if(k==='state_snapshot')snapshot=v};
  join({on:(k,f)=>handlers[k]=f,emit,volatile:{emit}},profile);
  return {p:profile.valley,handlers};
 }
 const a=player('A'),b=player('B');
 Object.assign(a.p,{x:1030,y:700});Object.assign(b.p,{x:1010,y:700});
 const advance=(n=1)=>{for(let i=0;i<n*4;i++){now+=50;step()}};
 advance();
 const group=snapshot.mobs.filter(m=>m.kind==='parpali');
 const m=group.find(m=>m.id==='arena'),other=group.find(q=>q!==m);
 for(const q of group)Object.assign(q,{x:1500,y:1100,aggro:null,strikeAt:0,returnUntil:0});
 for(const q of [m,other]){
  Object.assign(q,{home:{x:1000,y:700},x:1000,y:700,level:3});
  rollParpali(q,.9);
 }
 return {a,b,m,other,advance};
}

test('Pasifler yalnız gerçek saldırgana karşılık verir, takip bitince evine döner',t=>{
 const {a,b,m,other,advance}=arena(t);
 for(const level of [1,2,3,4]){
  m.level=level;rollParpali(m,.9);advance(3);
  assert.equal(m.aggro,null);assert.equal(m.strikeAt,0);
 }
 Object.assign(m,{x:1000,y:700});
 const hp=b.p.hp;
 a.handlers.attack_enemy({skillSlot:'knife',target:m.id});
 assert.ok(m.hp<m.max);
 assert.equal(m.aggro,a.p.id);
 a.p.x=1150;advance(5);
 assert.ok(m.x>1000);assert.equal(m.aggro,a.p.id);
 assert.equal(other.aggro,null);assert.equal(b.p.hp,hp);
 a.p.x=1490;advance();
 assert.equal(m.aggro,null);assert.equal(m.strikeAt,0);
 advance(5);assert.equal(m.x,1000);assert.equal(m.y,700);
 assert.equal(m.isAggressive,false);assert.equal(m.aggro,null);
});

test('5. seviye yakın hedefi seçer, köye girince hazırlanmış vuruş iptal olur',t=>{
 const {a,b,m,advance}=arena(t);
 m.level=5;rollParpali(m,.9);advance();
 assert.equal(m.aggro,b.p.id);assert.ok(m.strikeAt);
 const hp=b.p.hp;
 Object.assign(b.p,{x:605,y:410});advance(2);
 assert.equal(m.aggro,null);assert.equal(m.strikeAt,0);assert.equal(b.p.hp,hp);
 advance();assert.equal(m.aggro,a.p.id);
 a.p.hp=0;advance();assert.equal(m.aggro,null);
});

test('Özel sınıflar düşük seviyede görüşte takip eder',t=>{
 const {m,advance,a,b}=arena(t);
 a.p.x=1140;b.p.x=1200;
 for(const rank of Object.keys(rankLabels))for(const level of [1,2,3,4]){
  Object.assign(m,{x:1000,y:700,aggro:null,level},resolve({rank,level}));
  advance();assert.equal(m.aggro,a.p.id,rank);assert.ok(m.x>1000);
 }
});

test('Yarı olasılıklı doğuş kararı tikler arasında değişmez',t=>{
 const {m,advance}=arena(t,{aggressionRate:.5});
 const resolved=m.isAggressive;
 for(let i=0;i<30;i++){advance();assert.equal(m.isAggressive,resolved)}
});

test('Eşik değişikliği görüşte gerçek saldırı başlatır ve güvenli bölgeyi korur',t=>{
 const {a,b,m,advance}=arena(t);
 Object.assign(m,{level:4},resolve({level:4},{...config,aggressiveMinLevel:4}));
 const hp=b.p.hp;
 advance(3);
 assert.ok(b.p.hp<hp);
 Object.assign(m,{x:710,y:360,home:{x:710,y:360},aggro:null,attack:0});
 Object.assign(a.p,{x:695,y:360});Object.assign(b.p,{x:690,y:360});
 advance(5);
 assert.equal(m.aggro,null);assert.equal(m.strikeAt,0);
 assert.ok(Math.hypot(m.x-360,m.y-360)>340);
});

test('Saldırgan olmayan hayvan ve pasif tür istisnası özel sınıfı da bastırır',()=>{
 const cfg={...config,speciesOverrides:{halys:{aggroOverride:'always_passive'}}};
 for(const def of [{kind:'halys',rank:'boss'},{kind:'animal',species:'KUZU',isGiant:true}]){
  const m=resolve({...def,level:5},cfg);
  assert.equal(m.isAggressive,false);assert.equal(m.canRetaliate,false);
 }
});
