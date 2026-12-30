import {Scene,PerspectiveCamera,WebGLRenderer} from 'three';
import {LootEffects} from '../src/valley/loot-effects.js';
import {lootUI} from '../src/valley/loot-ui.js';
// Run only against the isolated character created by inventory-dom.mjs.
import {io} from 'socket.io-client';
import {sortControls} from '../src/valley/item-card.js';
import {renderGrid,bindFilters,drawSales} from '../src/valley/inventory-grid.js';

const socket=io(),grid=document.getElementById('bagGrid');
let released=false;
const loot=lootUI(socket,()=>released=true,()=>released=false);
socket.on('state_snapshot',data=>loot.update(data,null,false));
let me,filter='all',last='',requests=0;
const sync=sortControls((type,payload)=>{
 requests++;
 socket.emit('valley_action',{type,...payload});
});
function draw(){
 sync(me,filter);
 renderGrid(grid,me,false,()=>{},filter);
}
bindFilters(tab=>{filter=tab;draw()});
socket.on('state_snapshot',({me:state})=>{
 me=state;
 const key=JSON.stringify([me.inventoryLayout,me.bagSort,me.bagFilters]);
 if(last!==key){last=key;draw()}
});
const check=(ok,label)=>{if(!ok)throw Error(label)};
const ids=()=>Array.from(grid.querySelectorAll('button'),b=>b.dataset.key);
async function until(test){
 for(let i=0;i<100;i++){
  if(test())return;
  await new Promise(r=>setTimeout(r,35));
 }
 throw Error('Beklenen düzen gelmedi: '+ids());
}
function renderGlows(){
 const renderer=new WebGLRenderer();
 const scene=new Scene(),camera=new PerspectiveCamera(55,1,.1,100),fx=new LootEffects(scene);
 renderer.setSize(96,96);
 let failed=false;
 renderer.debug.onShaderError=()=>failed=true;
 try{
  for(let rank=0;rank<6;rank++){
   fx.sync([{dropId:'test',rank,position:{x:490,y:385}}]);
   const at=scene.children[0].position;
   camera.position.copy(at);camera.position.y+=2;camera.position.z+=4;
   camera.lookAt(at);fx.update(1200,camera);
   renderer.render(scene,camera);
   const gl=renderer.getContext(),pixels=new Uint8Array(96*96*4);
   gl.readPixels(0,0,96,96,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
   check(!failed&&pixels.some((v,i)=>i%4!==3&&v>0),'Ganimet efekti çizilemedi '+rank);
  }
 }finally{fx.dispose();renderer.dispose()}
}
async function run(){
 renderGlows();
 const joined=await socket.timeout(4000).emitWithAck('select_class',{username:'tester',characterId:'test',password:'test123'});
 check(!joined.error,joined.error);
 await until(()=>me);
 const initial=JSON.stringify([me.bag,me.gear,me.kit,me.equipment]);
 const order=document.getElementById('bagOrder');
 const direction=document.getElementById('bagDirection');
 const select=by=>{order.value=by;order.dispatchEvent(new Event('change',{bubbles:true}))};
 const tab=t=>document.querySelector('[data-filter="'+t+'"]').click();
 const all=ids();
 const results=[];
 async function apply(fn,by,dir){
  const n=requests,prev=ids().join();
  fn();
  check(requests===n+1,'İstek sayısı');
  await until(()=>{
   const sort=filter==='all'?me.bagSort:me.bagFilters?.[filter];
   return sort?.by===by&&sort.dir===dir&&ids().join()!==prev;
  });
  check(grid.querySelectorAll('.empty-cell').length===45-ids().length,'Boş yuva sayısı');
  check(!grid.querySelector('.empty-cell ~ button'),'Boş yuva konumu');
  if(filter==='all')check(ids().join()===me.inventoryLayout.map(x=>x.key).join(),'Sunucu sırası');
  results.push([filter,by,dir,ids().slice(0,3)]);
 }
 await apply(()=>select('price'),'price','asc');
 check(ids()[0]==='i:green_wood','Birim fiyat');
 await apply(()=>direction.click(),'price','desc');
 check(ids()[0]==='i:ranger_bow','Azalan fiyat');
 await apply(()=>select('power'),'power','desc');
 check(ids()[0]==='i:ranger_bow','Azalan güç');
 await apply(()=>direction.click(),'power','asc');
 check(ids()[0]==='g:a','Artan güç');
 await apply(()=>select('type'),'type','asc');
 check(all.join()===ids().join(),'Artan tür');
 await apply(()=>direction.click(),'type','desc');
 check([...all].reverse().join()===ids().join(),'Azalan tür');
 const n=requests;
 document.getElementById('sortBag').click();
 check(requests===n+1,'Otomatik Sırala');
 tab('potion');check(ids().length===2&&ids().every(k=>k.endsWith('Potion')),'İksir');
 tab('material');check(ids().length===3,'Malzeme');
 const hidden=ids();
 tab('gear');check(ids().length===4,'Ekipman');
 await apply(()=>select('power'),'power','desc');
 grid.querySelector('[data-key="i:iron_armor"]').dispatchEvent(new Event('pointerenter'));
 check(document.querySelectorAll('#itemCards article').length===2,'Karşılaştırma');
 tab('material');check(ids().join()===hidden.join(),'Gizli sekme düzeni');
 grid.querySelector('button').dispatchEvent(new Event('pointerenter'));
 check(document.querySelectorAll('#itemCards article').length===1,'Tek kart');
 tab('all');check(ids().sort().join()===all.sort().join(),'Tüm yuvalar');
 check(initial===JSON.stringify([me.bag,me.gear,me.kit,me.equipment]),'Eşya koruması');
 const sell=(type,args)=>socket.emit('valley_action',{type,...args});
 drawSales(me,sell);
 const row=[...document.querySelectorAll('#saleList>div')].find(r=>r.textContent.includes('Yeşil Odun'));
 const allWood=row.querySelector('button:last-child'),gold=me.gold;
 allWood.click();
 const dialog=document.getElementById('saleDialog');
 check(dialog.open&&dialog.textContent.includes('720 Altın'),'Yüksek tutar onayı');
 dialog.querySelector('[value=cancel]').click();
 await until(()=>!dialog.open);
 check(me.bag.green_wood===120,'Vazgeç');
 allWood.click();
 dialog.querySelector('[value=sell]').click();
 await until(()=>me.bag.green_wood===0);
 check(me.gold===gold+720,'Yığın satışı');
 const hint=document.getElementById('lootHint'),panel=document.getElementById('lootWindow');
 check(!hint.hidden&&hint.textContent.includes('Ganimeti Aç')&&loot.interact(),'Ganimet ipucu');
 await until(()=>!panel.hidden);
 const helm=document.querySelector('#lootEntries button:nth-child(2)');
 check(released&&helm.textContent.includes('Kadim Kask +2'),'Ganimet satırı');
 helm.dispatchEvent(new Event('pointerenter'));
 check(document.querySelectorAll('#itemCards article').length===2,'Ganimet karşılaştırması');
 helm.click();
 await until(()=>me.gear.some(g=>g.id==='drop')&&!panel.textContent.includes('Kadim Kask'));
 check(!me.bag.green_wood&&me.gold===gold+720,'Seçimli alma');
 check(document.getElementById('lootAll').textContent.includes('[G]'),'G kısayolu');
 loot.takeAll();
 await until(()=>panel.hidden&&me.gold===gold+728&&!me.bag.green_wood);
 check(!released&&!loot.open,'Ganimet kapanışı');
 results.push('Ganimet seçimi ve tümünü alma');
 // Simulate a delayed snapshot while a rare drop is open.
 const fx=new LootEffects(new Scene());
 let opened;
 const ui=lootUI({on:(_,fn)=>opened=fn,emit:(_,data)=>opened(data)},()=>{},()=>{});
 const sample={me:{...me,x:750,y:500},serverNow:1000,drops:[{dropId:'limit',position:{x:750,y:500},
  rank:5,createdAt:1000,expiresAt:46000,available:true,items:[],gold:1,monsterType:'Parpali'}]};
 fx.sync(sample.drops);ui.update(sample,null,false);check(ui.interact(),'expiry open');
 ui.update(sample,null,false);ui.expire(sample,45999,fx,false);
 check(!panel.hidden&&fx.active.size===1,'early expiry');
 ui.expire(sample,46000,fx,false);
 check(panel.hidden&&hint.hidden&&!ui.open&&!fx.active.size&&!sample.drops.length,'expiry cleanup');
 fx.dispose();
 return results;
}
run().then(results=>window.outcome={results}).catch(e=>window.outcome={error:e.message}).finally(()=>socket.disconnect());
