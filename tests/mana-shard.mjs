import test from 'node:test';
import assert from 'node:assert/strict';
import {rollManaShard} from '../shared/loot.js';
import {LifeSkillSystem,initLife,registry} from '../server/modules/life-system.js';

test('Yüzde iki sınırı ve başarılı meslek işlemleri',t=>{
 let hits=0;
 for(let i=0;i<10000;i++)if(rollManaShard(()=>i/10000))hits++;
 assert.equal(hits,200);
 const life=new LifeSkillSystem(()=>0,()=>{});
 const p={id:'a',x:1300,y:75,zone:'findikli',bag:{},gear:[],hp:100};
 initLife(p);
 const stats=life.stats(p);
 const rng=t.mock.method(Math,'random',()=>0);
 for(const gather of [registry.Gathering.Butchering,registry.Gathering.Lumbering]){
  assert.equal(gather(p,stats).drops.shard,1);
 }
 assert.equal(p.bag.shard,2);
 life.cast(p,Math.PI,1000);
 const cast=life.fishing.get(p.id);
 const now=cast.reel+(cast.perfectStart+.02)/cast.barSpeed;
 life.pull(p,cast.id,now);life.pull(p,cast.id,now);
 assert.equal(cast.result.shard,1);assert.equal(p.bag.shard,3);
 life.cancel(p);life.cast(p,Math.PI,now+5000);
 const early=life.fishing.get(p.id);
 life.pull(p,early.id,early.castTime);
 assert.equal(p.bag.shard,3);
 rng.mock.mockImplementation(()=>.02);
 assert.equal(registry.Gathering.Lumbering(p,stats).drops.shard,undefined);
 assert.equal(p.bag.shard,3);
});
