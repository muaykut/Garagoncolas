import assert from 'node:assert/strict';
import {forgeSystem} from '../server/modules/kadim-forge.mjs';
import {initLife} from '../server/modules/life-system.js';
import {quote} from '../shared/kadim-forge.js';
const p={safe:true,bag:{iron_ore:83,green_wood:20,shard:20},gear:[],weapon:'ranger_bow',hp:100,gold:500000};
const events={},forge=forgeSystem(p=>p.safe,()=>{},()=>false);
initLife(p);
forge.bind({on:(k,fn)=>events[k]=fn,emit(){}},p);
const start=(id,count)=>events['kadim:start']({id,count});
start('cleanIron',-2);assert.equal(forge.view(p),undefined);
start('cleanIron',40);
assert.equal(forge.view(p).ms,5000);
events['kadim:cancel']();forge.tick(p,Infinity);
assert.equal(p.bag.iron_ore,83);
start('cleanIron',40);p.safe=false;forge.tick(p,Infinity);
assert.equal(p.bag.iron_ore,83);p.safe=true;
for(const [key,n] of [['cleanIron',40],['charcoal',20],['upgradeStone',20]]){
 start(key,n);forge.tick(p,Infinity);assert.equal(p.bag[key],n);
}
assert.equal(p.smithLevel,3);assert.equal(p.loggingLevel,2);assert.ok(p.miningLevel>1);
const old=Math.random;
try{
 function press(bonus=0){
  const {level,condition}=quote(p,bonus),a={weapon:p.weapon,level,condition,bonus};
  events['kadim:upgrade'](a);events['kadim:upgrade'](a);
 }
 Math.random=()=>0;
 for(let i=0;i<5;i++)press();
 assert.equal(p.bag.iron_ore,12);assert.equal(quote(p).chance,70);
 Math.random=()=>.99;press(15);assert.equal(p.luck[15],0);
 assert.equal(quote(p).condition,95);assert.equal(quote(p).level,5);
 initLife(p);assert.equal(p.luck[15],0);
 p.bag.iron_ore+=12;Math.random=()=>0;press();press();press();
 assert.equal(p.bag.upgradeStone,2);assert.equal(quote(p),null);
 assert.equal(p.gold,125000);
}finally{Math.random=old}
