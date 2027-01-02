import test from 'node:test';
import assert from 'node:assert/strict';
import {dockSpawn,landings,landingSize,path,constrain,elevation,predictPosition} from '../src/valley/path.js';
import {nearestIsoEnemy} from '../src/valley/controls.js';
import {lootConfig} from '../shared/loot.js';
import {playDrop} from '../src/valley/loot-effects.js';
import {clickRoute} from '../src/valley/click-route.js';
test('İskele, çıkış, kapı, arena ve ters yönde istemci/sunucu uyumu',()=>{
 let p={...dockSpawn};
 const last={...p},pred={};
 for(const [x,z,h] of path)assert.equal(elevation(x,z),h);
 for(const end of [{x:600,y:360},{...dockSpawn}]){
  for(const next of clickRoute(p,end)){
   let n=0;
   while(Math.hypot(next.x-p.x,next.y-p.y)>.01){
    assert.ok(++n<500);
    const d=Math.max(1,Math.hypot(next.x-p.x,next.y-p.y)/5);
    const dx=(next.x-p.x)/d,dy=(next.y-p.y)/d;
    predictPosition(p.x,p.y,dx,dy,pred);
    const h=elevation(p.x/20-30,p.y/20-18);
    p=constrain(p.x,p.y,p.x+dx,p.y+dy);
    assert.deepEqual(pred,p);
    const y=elevation(p.x/20-30,p.y/20-18);
    assert.ok(y>=1.5&&y<=35&&Math.abs(h-y)<.2);
    Object.assign(last,p);
   }
  }
  assert.ok(Math.hypot(last.x-end.x,last.y-end.y)<.01);
 }
});
test('Uzun hareket, kenardan kayma ve bariyer',()=>{
 const pierEnd=(path[0][1]-.5+18)*20;
 const pier=constrain(dockSpawn.x,dockSpawn.y,5000,6000);
 assert.ok(Math.abs(pier.x-dockSpawn.x)<=49&&pier.y<=pierEnd);
 for(let i=0;i<90;i++){
  const p=constrain(600,360,600+5000*Math.cos(i),360-5000*Math.sin(i));
  assert.ok(Math.hypot(p.x-600,p.y-360)<=1154||(p.y===pierEnd&&Math.abs(p.x-dockSpawn.x)<=49));
 }
 let p={...dockSpawn};
 assert.deepEqual(dockSpawn,{x:600,y:2340});
 for(const [x] of path)assert.equal(x,0);
 for(let i=0;i<(dockSpawn.y-360)/5;i++){
  const before=p.y;
  p=constrain(p.x,p.y,p.x,p.y-5);
  assert.equal(p.x,600);assert.ok(p.y<before);
 }
 assert.ok(Math.hypot(p.x-600,p.y-360)<.001);
 for(let z=55;z<=dockSpawn.y/20-18;z+=.25){
  const a=constrain(600,(z+18)*20,700,(z+18)*20);
  const b=constrain(600,(z+18)*20,500,(z+18)*20);
  assert.ok(Math.abs(a.x+b.x-1200)<.001);
  assert.equal(elevation(-1.6,z),elevation(1.6,z));
 }
});
test('Eski 35 m halkası açık, sınır galeri taşlarının iç yüzü',()=>{
 for(let i=1;i<48;i++){
  if(i>=22&&i<=26)continue; // north dais and throne
  const angle=i*Math.PI/24;
  const walk=r=>constrain(600,360,600+20*r*Math.sin(angle),360+20*r*Math.cos(angle));
  const radius=p=>Math.hypot(p.x-600,p.y-360)/20;
  assert.ok(Math.abs(radius(walk(51))-51)<.001);
  assert.ok(Math.abs(radius(walk(80))-(59-2.32/2-.32))<.001);
 }
 assert.equal(clickRoute({x:600,y:360},{x:800,y:1360}).length,1);
 const north=constrain(600,360,600,-1500);
 assert.ok(Math.abs(north.y/20-18+45.55)<.001);
 assert.ok(elevation(0,-45)===37);
 for(let i=0;i<8;i++){
  const r=10.35-.74*(i+.5);
  for(const a of [-1.1,0,1.1])assert.ok(Math.abs(elevation(Math.sin(a)*r,-49+Math.cos(a)*r)-(35+.25*(i+1)))<.001);
 }
 assert.equal(elevation(7,-50),35);
 assert.equal(elevation(10,56),35);
 assert.equal(elevation(0,56),34);
});
test('Space, 34 m sınırı, ölü hedef ve sessiz ganimet',()=>{
 const me={x:600,y:360,hp:100},mobs=[{id:1,hp:0,x:601,y:360},{id:2,hp:10,x:600,y:-320}];
 assert.equal(nearestIsoEnemy({me,mobs}),2);
 mobs[1].y--;assert.equal(nearestIsoEnemy({me,mobs}),null);
 assert.equal(lootConfig.lootLifetimeSec,45);
 playDrop({state:'running',createOscillator(){assert.fail()}},5);
});

test('Tahtın arkasındaki yapı iki yönden de galeriye kadar kapalı',()=>{
 for(const side of [-1,1])for(const z of [-53.5,-55,-56.8,-57.2]){
  const y=(z+18)*20;
  const p=constrain(600+side*120,y,600-side*120,y);
  assert.ok(Math.abs((p.x/20-30)*side-4.72)<1e-5);
  assert.ok(Math.abs(p.y-y)<1e-5);
 }
});

test('İki dönüşte kare ve düz sahanlık, kenarlarda kesintisiz kot',()=>{
 assert.equal(landings.length,2);
 for(const [cx,cz,h] of landings){
  for(let x=-2;x<=2;x+=.5)for(let z=-landingSize/2;z<=landingSize/2;z+=.25)
   assert.equal(elevation(cx+x,cz+z),h);
  for(const s of [-1,1]){
   const edge=cz+s*landingSize/2;
   assert.ok(Math.abs(elevation(cx,edge+s*.01)-h)<.011);
  }
 }
});
