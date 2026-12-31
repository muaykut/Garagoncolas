import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createValley} from '../server/modules/valley.mjs';
import {createCharacter,calculateStats} from '../server/modules/equipment.mjs';
import {bounds} from '../src/valley/life-config.js';
import {createCollision} from '../shared/collision.js';

const json=name=>JSON.parse(readFileSync(new URL('../shared/'+name+'.json',import.meta.url)));
const classes=json('classes'),gear=json('equipment').items,map=json('settlement');
const collision=createCollision(map.obstacles,bounds);
test('Gezinti zamanları, hızları ve yönleri bağımsız, devriye alanı sınırlı',t=>{
 let now=1000000,seed=113,step,snapshot;
 t.mock.method(Date,'now',()=>now);
 t.mock.method(Math,'random',()=>((seed=seed*16807%2147483647)/2147483647));
 t.mock.method(globalThis,'setInterval',(fn,ms)=>{assert.equal(ms,50);step=fn});
 const join=createValley({},()=>{},classes,p=>calculateStats(p,classes,gear),{},json('recipes'),gear,map,json('enemies'));
 const profile=createCharacter({id:'observer',name:'Gözlemci',classId:'ranger'},classes,gear);
 const emit=(k,v)=>{if(k==='state_snapshot')snapshot=v};
 join({on(){},emit,volatile:{emit}},profile);
 Object.assign(profile.valley,{x:605,y:410}); // All eight scouts in snapshot range, inside the village.
 step();
 const actors=snapshot.mobs.filter(m=>m.id.startsWith('parpali_scout_'));
 assert.equal(actors.length,8);
 const plans=actors.map(m=>({m,x:m.x,y:m.y,last:-100,starts:[],speeds:new Set(),angles:new Set()}));
 const phases=new Set();
 for(let i=1;i<=1200;i++){
  now+=50;step();
  for(const plan of plans){
   const {m,x,y}=plan,d=Math.hypot(m.x-x,m.y-y);
   assert.equal(m.aggro,null);
   if(!d)continue;
   assert.ok(d<=4.001&&d>=2.399);
   assert.ok(Math.hypot(m.x-m.home.x,m.y-m.home.y)<=80);
   assert.ok(Math.hypot(m.x-360,m.y-360)>355);
   assert.ok(m.x>=bounds.min&&m.y>=bounds.min&&m.x<=bounds.maxX&&m.y<=bounds.maxY);
   assert.ok(!collision.hit(x,y,m.x-x,m.y-y));
   phases.add(i%4);
   if(i-plan.last>4)plan.starts.push(i);
   else assert.equal(i-plan.last,4);
   plan.last=i;plan.x=m.x;plan.y=m.y;
   plan.speeds.add(d.toFixed(2));plan.angles.add(m.angle.toFixed(2));
  }
 }
 assert.ok(phases.size>=3);
 assert.ok(new Set(plans.map(p=>p.starts[0])).size>=5);
 for(const p of plans){
  assert.ok(p.starts.length>=4);
  assert.ok(p.speeds.size>1&&p.angles.size>1);
 }
 t.diagnostic('İlk adımlar (ms): '+plans.map(p=>p.starts[0]*50).join(', '));
});
