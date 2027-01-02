import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Scene,PerspectiveCamera} from 'three';
import {miningConfig as M,ores,quotas} from '../shared/miningConfig.js';
import {mineSites,validSite,generateMineSites} from '../shared/mine-sites.js';
import {LifeSkillSystem,initLife} from '../server/modules/life-system.js';
import {compareStats,describe,bagLayout} from '../shared/inventory.js';
import {calculateSellPrice} from '../shared/prices.js';
import {rollMonsterRarity} from '../shared/loot.js';
import {forestSites,terrainHeight,trailZ,townCollision} from '../src/valley/world-geometry.js';
import {Mines} from '../src/valley/mines.js';
import {cardHTML} from '../src/valley/item-card.js';
import {actionFor} from '../src/valley/keybinds.js';

const now=100000;
function setup(){
 const saved={},life=new LifeSkillSystem(()=>0,()=>{},saved);
 const m=life.mines.find(t=>t.vein.level===1);
 const p={id:'a',zone:'findikli',x:m.x,y:m.y,hp:100,gear:[],bag:{}};
 initLife(p);
 return {life,m,p,saved};
}
test('Fındıklı yerleşimi ve altı damar tanımı',()=>{
 assert.equal(mineSites.length,9);
 assert.deepEqual(M.veins.map(v=>v.spawnWeight),[45,33,11,11,0,0]);
 assert.deepEqual(M.veins.map(v=>mineSites.filter(m=>m.vein===v).length),[4,3,1,1,0,0]);
 assert.ok(M.veins.slice(-2).every(v=>!v.enabled));
 assert.throws(()=>quotas({...M,veins:M.veins.slice(1)}));
 assert.deepEqual(generateMineSites(),mineSites);
 const rocks=[];
 for(let i=0;i<6;i++)for(let j=0;j<4;j++)for(const t of forestSites(i,j))if(t.kind<.18)rocks.push(t);
 for(const m of mineSites){
  assert.ok(rocks.some(r=>Math.hypot(r.x-m.a,r.z-m.b)<=4));
  assert.ok([0,Math.PI/2,Math.PI,Math.PI*1.5].some(angle=>{
   const x=m.a+2*Math.cos(angle),z=m.b+2*Math.sin(angle);
   return !townCollision.hit((x+30)*20,(z+18)*20,0,0)&&terrainHeight(x,z)>-.42&&Math.abs(terrainHeight(x,z)-terrainHeight(m.a,m.b))<1;
  }));
  assert.ok(validSite(m.a,m.b)&&!townCollision.hit(m.x,m.y,0,0));
  assert.ok(Math.hypot(m.a+12,m.b)>=30&&Math.abs(m.b-trailZ(m.a))>=4);
  assert.ok(terrainHeight(m.a,m.b)>-.58);
  for(const t of mineSites)if(m!==t)assert.ok(Math.hypot(m.a-t.a,m.b-t.b)>=24);
 }
});
test('Canavar tablosu %25 ve dört aktif seviye',()=>{
 const result={};
 for(let i=0;i<100;i++)for(let j=0;j<100;j++){
  const draws=[i/100,j/100],key=rollMonsterRarity(()=>draws.shift())||'altın';
  result[key]=(result[key]||0)+1;
 }
 assert.deepEqual(result,{altın:7500,Sıradan:1375,Seçkin:750,Nadir:325,Kadim:50});
});
test('Kazım kilidi, iptal, ödül, eski kayıt ve yeniden doğuş',()=>{
 const {life,m,p,saved}=setup();
 assert.equal(actionFor('e',life.view(p,now)),'mine');
 const start=()=>life.startMine(p,m.id,now);
 start();assert.equal(m.nodeState,'Mining');assert.ok(m.miningSessionId);assert.ok(start().error);assert.ok(life.startMine({...p,id:'b'},m.id,now).error);
 p.x++;life.step([p],now+2400,0);
 assert.equal(p.currentEnergy,30);assert.equal(p.pickaxeDurability,100);assert.equal(m.until,0);assert.deepEqual(p.bag,{});
 start();life.step([p],now+2399,0);assert.deepEqual(p.bag,{});
 life.step([p],now+2400,0);
 assert.ok(p.bag.copper_ore>=2&&p.bag.copper_ore<=4&&p.bag.rough_stone>=1);
 assert.equal(p.miningXP,15);assert.equal(p.currentEnergy,29);assert.equal(p.pickaxeDurability,99);
 assert.equal(m.nodeState,'Depleted');assert.equal(m.until,now+92400);assert.ok(start().error);
 const copy=JSON.parse(JSON.stringify(p));initLife(copy);assert.deepEqual(copy,p);
 const fresh=new LifeSkillSystem(()=>0,()=>{},JSON.parse(JSON.stringify(saved)));
 assert.ok(fresh.startMine(copy,m.id,now+5000).error);
 fresh.step([copy],m.until,0);assert.equal(fresh.startMine(copy,m.id,m.until),undefined);
});
test('Kazma, seviye, enerji, mesafe, çanta ve sahte istek',()=>{
 const {life,m,p}=setup();
 const start=()=>life.startMine(p,m.id,now);
 const iron=life.mines.find(t=>t.vein.level===3);
 assert.match(life.startMine({...p,x:iron.x,y:iron.y},iron.id,now).error,/Acemi 3/);
 p.pickaxeDurability=0;assert.equal(start().error,'Kazma gerekli');p.pickaxeDurability=100;
 p.currentEnergy=0;assert.equal(start().error,'Yetersiz enerji');p.currentEnergy=30;
 p.x+=100;assert.ok(start().error);p.x=m.x;
 const handlers={},errors=[];
 life.bindMines({on:(k,f)=>handlers[k]=f,emit:(_,msg)=>errors.push(msg)},p);
 handlers.mine_start({nodeId:m.id,quantity:50});assert.equal(errors.length,1);
 handlers.mine_start({nodeId:m.id});handlers.mine_cancel({nodeId:m.id});assert.equal(m.owner,null);
 start();p.gear=Array.from({length:180},(_,i)=>({id:'g'+i,slot:'armor'}));
 life.step([p],now+2500,0);
 assert.equal(start().error,'Envanterde yer yok');assert.equal(p.miningXP,0);assert.equal(m.until,0);
});
test('Malzeme fiyatları, sıralama, açıklamalar ve yalnızca yay parçaları',()=>{
 const bag={};
 for(const o of ores){
  bag[o.id]=4;const item=describe(o.id);
  assert.equal(calculateSellPrice(item),o.sellPrice);
  const html=cardHTML(item,4,'',compareStats(item));
  assert.ok(html.includes(o.name)&&html.includes(o.description)&&html.includes('Birim Fiyat')&&html.includes('Toplam'));
  assert.ok(item.description&&item.group===6);
  assert.doesNotMatch(JSON.stringify(o),/\bok\b|sadak|arrow|quiver/i);
  if(o.category==='ore')assert.ok(o.craftTags.includes('bow_material')&&o.refinedItemId.endsWith('_ingot'));
 }
 const sorted=by=>bagLayout({bag,gear:[],bagSort:{by,dir:'asc'}},()=>false).map(e=>describe(e.key.slice(2)).price);
 assert.deepEqual(sorted('price'),[2,4,8,18,60]);
 assert.deepEqual(sorted('type'),[60,18,8,4,2]);
});
test('Üç boyutlu damarlar ve tükenme',()=>{
 const scene=new Scene(),fx=new Mines(scene),id=mineSites[0].id;
 fx.sync({me:{life:{depleted:[id]}}});fx.update(500,new PerspectiveCamera());
 assert.equal(scene.children.length,9);assert.equal(scene.children[0].children[1].visible,false);
 fx.sync(null);assert.ok(scene.children[0].children[1].visible);const camera=new PerspectiveCamera(),root=scene.children[0];
 camera.position.copy(root.position);camera.position.z+=25;fx.update(1200,camera);
 assert.ok(root.visible&&!root.children[2].visible&&!root.children[3].visible);
 fx.sync({me:{life:{depleted:[]}}});fx.update(1250,camera);
 assert.ok(!root.children[2].visible&&!root.children[3].visible);
 camera.position.copy(root.position);fx.update(1500,camera);
 assert.ok(root.children[2].visible&&root.children[3].visible);
 fx.dispose();assert.equal(scene.children.length,0);
});

test('Damarın cevheri ve ham taşa bağımsız Mana Parçası eklenebilir',t=>{
 const {life,p}=setup();
 p.miningRank='Guru';p.miningLevel=50;
 t.mock.method(Math,'random',()=>0);
 for(const vein of M.veins.filter(v=>v.enabled)){
  const m=life.mines.find(n=>n.vein===vein);
  Object.assign(p,{x:m.x,y:m.y,bag:{}});
  assert.equal(life.startMine(p,m.id,now),undefined);
  life.step([p],now+vein.seconds*1000,0);
  assert.deepEqual(Object.keys(p.bag).sort(),[vein.id,'rough_stone','shard'].sort());
  assert.ok(p.bag[vein.id]>0&&p.bag.rough_stone>0);
  assert.equal(p.bag.shard,1);
 }
});
