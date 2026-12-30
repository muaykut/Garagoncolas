import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {bagKind,emptySlots,bagLayout,stacks,describe,equippedFor,calculateItemPower,compareStats,validSort,compareItems} from '../shared/inventory.js';
import {cardHTML} from '../src/valley/item-card.js';
import {restore,defaults,actionFor,conflict} from '../src/valley/keybinds.js';
const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const controls=['src/valley/app.js','src/valley/actors.js','src/valley/keybinds.js','index.html'].map(read).join('');
assert.doesNotMatch(controls,/freeYaw|freeLook|serbestBakis|serbest bakış|['"]alt['"]/i);
assert.deepEqual(restore({...defaults,alt:'p',freeLook:true,serbestBakis:1,w:'alt'}),defaults);
assert.equal(actionFor('alt'),undefined);
assert.ok(conflict(defaults,'w','alt'));
const gear=[
 {id:'wear',slot:'helmet',power:4,vitality:10,name:'Kadim Kask'},
 {id:'a',slot:'helmet',power:2,vitality:5,name:'Nadir Kask'},
 {id:'b',slot:'helmet',power:9,vitality:10,name:'Kadim Kask'}
];
const bag={clam:1,green_wood:800,lambMeat:3,healthPotion:9,ranger_bow:1,flint:0};
const p={gear,bag,equipment:{helmet:'wear'},kit:{weapon:'ranger_bow'}};
const before=JSON.stringify(p);
const worn=(p,g)=>p.equipment[g.slot]===g.id;
const expected=['g:a','g:b','i:clam','i:green_wood','i:lambMeat','i:healthPotion','i:ranger_bow'].sort();
for(const by of ['type','price','power'])for(const dir of ['asc','desc']){
 const sort={by,dir},model={...p,bagSort:sort};
 assert.ok(validSort(sort));
 const entries=bagLayout(model,worn);
 assert.deepEqual(entries,bagLayout({...model,gear:[...gear].reverse()},worn));
 const cells=[...entries,...Array(emptySlots(entries.length)).fill(null)];
 assert.equal(cells.length,45);
 assert.ok(cells.slice(0,expected.length).every(Boolean)&&cells.slice(expected.length).every(e=>e===null));
 assert.deepEqual(entries.map(e=>e.key).sort(),expected);
 entries.forEach((e,i)=>{assert.equal(e.x+5*e.y,i);if(e.qty)assert.equal(e.qty,bag[e.key.slice(2)])});
 const keys=entries.map(e=>e.key),asc=dir==='asc';
 if(by==='price')assert.deepEqual(keys.slice(0,3),asc?['i:green_wood','i:clam','i:lambMeat']:['g:b','i:ranger_bow','g:a']);
 if(by==='type')assert.equal(keys[0],asc?'i:ranger_bow':'i:green_wood');
 if(by==='power'){
  assert.deepEqual(keys.slice(0,3),asc?['g:a','g:b','i:ranger_bow']:['i:ranger_bow','g:b','g:a']);
  assert.deepEqual(keys.slice(3),['i:healthPotion','i:lambMeat','i:clam','i:green_wood']);
 }
}
assert.equal(JSON.stringify(p),before);
assert.equal(emptySlots(46),8);
const real=describe('iron_armor'),current=equippedFor({kit:{chest:'coastal_chest'}},real,false);
const realHtml=cardHTML(real,1,'',compareStats(real,current),current);
assert.ok(realHtml.includes('(+9)')&&realHtml.includes('Can 12'));
assert.deepEqual(stacks({wood:6+8,empty:0},new Map([['wood',{maxStack:5}]])).map(e=>e.qty),[5,5,4]);
assert.equal(validSort({by:'price',dir:'invalid'}),false);
assert.equal(validSort(null),false);
assert.equal(calculateItemPower({slot:'seal',up:2,power:1,vitality:5}),17);
assert.equal(calculateItemPower({itemPower:67}),67);
assert.equal(calculateItemPower({}),null);
const helm=describe('a',gear[1]);
assert.equal(equippedFor(p,helm,true).id,'wear');
assert.equal(equippedFor(p,describe('iron_armor'),false),undefined);
assert.equal(equippedFor(p,describe('clam'),false),undefined);
const old={...helm,stats:{attack:2,armor:10,crit:1,maxHp:4,maxMana:5}};
const next={...helm,stats:{attack:3,armor:8,crit:6.5,maxHp:4}};
const diff=compareStats(next,old);
assert.deepEqual(diff.rows.map(r=>r.change),['gain','loss','','loss','gain']);
assert.deepEqual(diff.lost.map(r=>r.key),['maxMana']);
const right=cardHTML(next,1,'',diff,old),left=cardHTML(old,1,'',diff,null,true);
for(const text of ['Eşya Gücü:','(+%5,5)','(+1)','(-2)','Kuşanıldığında Kaybedilecek Özellikler:','Açıklama:','Birim Fiyat: 28 Altın','Miğfer'])assert.ok(right.includes(text),text);
assert.ok(left.includes('Takılı Eşya'));
assert.ok(!left.includes('Kaybedilecek'));
const food=cardHTML(describe('clam'),8,'',compareStats(describe('clam')));
assert.ok(food.includes('Birim Fiyat: 10 Altın')&&food.includes('Toplam: 80 Altın'));
assert.doesNotMatch(food,/Takılı Eşya|Eşya Gücü/);
assert.doesNotMatch(left+right+food+read('index.html'),/Item Power|Sell Value|Damage Per Second|Durability|Requires Level|Properties lost when equipped|\bRare\b|Auto Sort/i);
assert.ok(compareItems({...helm,name:'Çelik'}, {...helm,name:'Demir'}, {by:'type',dir:'asc'})<0);
console.log('Envanter, yönler, koruma, eski tuşlar, eşya gücü ve Türkçe kartlar doğrulandı.');


const jewels=['earrings','necklace','earrings','necklace'].map((slot,i)=>({
 id:String(i),slot,name:(i>1?'Kadim ':'Nadir ')+slot,power:i,vitality:5
}));
const mixed={gear:jewels,bag:{...bag,meat:17,shard:9,ore:10,essence:11,relic:6,flint:1,iron_ore:9}};
const keysFor=model=>bagLayout(model,()=>false).map(r=>r.key);
const ascKeys=keysFor(mixed);
assert.deepEqual(ascKeys.filter(k=>k.startsWith('g:')),['g:3','g:1','g:2','g:0']);
assert.deepEqual(keysFor({...mixed,bagSort:{by:'type',dir:'desc'}}),[...ascKeys].reverse());
const onlyGear=keysFor({...mixed,bagFilters:{gear:{by:'power',dir:'desc'}}});
for(const [i,k] of ascKeys.entries())if(bagKind(k)!=='gear')assert.equal(onlyGear[i],k);
assert.deepEqual(onlyGear.filter(k=>k.startsWith('g:')),['g:3','g:2','g:1','g:0']);
const quantities=Object.fromEntries(bagLayout(mixed,()=>false).filter(e=>e.qty).map(e=>[e.key.slice(2),e.qty]));
assert.deepEqual(quantities,mixed.bag);
for(const dir of ['asc','desc']){
 const priced=keysFor({...mixed,bagSort:{by:'price',dir}});
 assert.deepEqual(priced.slice(0,3),dir==='asc'?['i:green_wood','i:iron_ore','i:clam']:['g:3','g:2','i:ranger_bow']);
 const values=priced.map(k=>describe(k.slice(2),mixed.gear.find(g=>'g:'+g.id===k)).price);
 const sellable=values.filter(v=>v!==null);
 assert.deepEqual(values,[...sellable.sort((a,b)=>dir==='asc'?a-b:b-a),...Array(values.length-sellable.length).fill(null)]);
}
