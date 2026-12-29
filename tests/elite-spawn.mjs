import test from 'node:test';
import assert from 'node:assert/strict';
import {rollParpali} from '../server/modules/valley.mjs';
import {parpaliAim,parpaliScale,volumes,trace} from '../src/valley/ballistics.js';

test('Elite rolls only below 10% and resets to base stats on every respawn',()=>{
 for(const stats of [{max:63,level:1},{max:115,level:4,power:9}]){
  const m={...stats,kind:'parpali',id:'fixed',armor:2,respawnMs:18000};
  for(const roll of [.10,.099999,0,.10,.99,.01]){
   m.hp=0;
   rollParpali(m,roll);
   const elite=roll<.1,factor=elite?1.5:1;
   assert.equal(m.elite,elite);
   assert.equal(m.name,elite?'Elite Parpali':'Parpali');
   assert.equal(m.hp,stats.max*factor);
   assert.equal(m.max,m.hp);
   assert.equal(m.power,(stats.power??7+stats.level)*factor);
   assert.deepEqual([m.id,m.kind,m.armor,m.respawnMs],['fixed','parpali',2,18000]);
  }
 }
});

test('Elite hit regions and aim scale about the feet, while normal Parpali stay unchanged',()=>{
 const m={x:360,y:360,kind:'parpali',elite:false};
 const normal=volumes(m),aim=parpaliAim(m);
 assert.equal(parpaliScale(m),.25);
 m.elite=true;
 assert.equal(parpaliScale(m),.45);
 assert.ok(Math.abs(parpaliAim(m)-aim*1.8)<1e-9);
 const elite=volumes(m);
 for(let i=0;i<elite.length;i++)for(let j=1;j<=6;j++){
  const origin=j===1?-12:0;
  assert.ok(Math.abs(elite[i][j]-origin-1.8*(normal[i][j]-origin))<1e-9);
 }
 const a={x:-12,y:.88,z:-1},b={...a,z:1};
 assert.equal(trace(a,b,m)?.zone,'head');
 m.elite=false;
 assert.equal(trace(a,b,m),null);
});
