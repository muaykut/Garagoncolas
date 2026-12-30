import {scryptSync} from 'node:crypto';
import {createLoot} from '../server/modules/loot.mjs';
import {buildSync} from 'esbuild';
import {readFileSync,writeFileSync,existsSync,mkdtempSync,mkdirSync,cpSync,rmSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {setTimeout as wait} from 'node:timers/promises';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCharacter} from '../server/modules/equipment.mjs';

const edge=process.env.TEST_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const tests=dirname(fileURLToPath(import.meta.url)),root=dirname(tests);
test('Envanter: gerçek tarayıcı, Socket.IO, sıralama, kartlar, ganimet ve WebGL',{skip:!existsSync(edge)},async()=>{
 const dir=mkdtempSync(join(tests,'inventory-test-'));
 let server,browser,ws;
 const read=f=>readFileSync(join(root,f),'utf8');
 try{
  for(const f of ['server','shared','src/valley/world-geometry.js','src/valley/life-config.js','src/valley/ballistics.js'])
   cpSync(join(root,f),join(dir,f),{recursive:true});
  mkdirSync(join(dir,'data'));mkdirSync(join(dir,'dist'));
  const p=createCharacter({id:'test',name:'Deneme',classId:'ranger'},JSON.parse(read('shared/classes.json')),JSON.parse(read('shared/equipment.json')).items);
  p.inventory={healthPotion:2,manaPotion:5,green_wood:120,clam:1,lambMeat:3,iron_armor:1,ranger_bow:1};
  p.valley={x:490,y:385,zone:'findikli',up:0,talents:0,pointsSpent:0,equipment:{},storage:{gear:[],bag:{}},
   gear:['a','b'].map((id,i)=>({id,slot:'helmet',name:'Nadir Kask',power:i+1,vitality:5,up:0}))};
  const world={characters:{test:p}};
  const gear={id:'drop',slot:'helmet',name:'Kadim Kask',power:5,up:2,vitality:15};
  world.accounts={tester:{username:'tester',characterIds:['test'],passwordHash:'fixture:'+scryptSync('test123','fixture',64).toString('hex')}};
 createLoot(world).spawn({x:490,y:385,z:'findikli',name:'Parpali'},p,[{itemId:gear.id,gear,quantity:1}],8,Date.now());
  writeFileSync(join(dir,'data/world-save.json'),JSON.stringify(world));
  const loot=read('index.html').match(/<div id="lootHint"[\s\S]*?<\/aside>/)[0];
  const pane=read('index.html').match(/<aside class="inventory-pane">[\s\S]*?<\/aside>/)[0];
  const dialog=read('index.html').match(/<dialog id="saleDialog"[\s\S]*?<\/dialog>/)[0];
  writeFileSync(join(dir,'dist/index.html'),'<!doctype html><meta charset="utf-8"><div id="pack">'+pane+'</div><div id="saleList"></div>'+dialog+loot+'<script src="/test.js"></script>');
  buildSync({entryPoints:[join(tests,'inventory-browser.js')],bundle:true,outfile:join(dir,'dist/test.js')});
  server=spawn(process.execPath,['server/server.mjs'],{cwd:dir,windowsHide:true,env:{...process.env,MONGODB_URI:'',HOST:'127.0.0.1',PORT:'0',GUEST_HOST:''}});
  const [line]=await once(server.stdout,'data',{signal:AbortSignal.timeout(8000)});
  const url=String(line).match(/http:\/\/127\.0\.0\.1:\d+/)[0];
  const profile=join(dir,'browser');
  browser=spawn(edge,['--headless=new','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking','--no-first-run','--remote-debugging-port=0','--user-data-dir='+profile,url],{windowsHide:true,stdio:'ignore'});
  let page;
  for(let i=0;i<70&&!page;i++){
   await wait(150);
   try{
    const port=parseInt(readFileSync(join(profile,'DevToolsActivePort'),'utf8'));
    page=(await (await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(t=>t.type==='page'&&t.url.startsWith(url));
   }catch{}
  }
  assert.ok(page,'Test sayfası açılamadı');
  ws=new WebSocket(page.webSocketDebuggerUrl);
  await once(ws,'open',{signal:AbortSignal.timeout(5000)});
  let outcome;
  for(let id=1;id<=100&&!outcome;id++){
   const reply=once(ws,'message',{signal:AbortSignal.timeout(3000)});
   ws.send(JSON.stringify({id,method:'Runtime.evaluate',params:{expression:'window.outcome',returnByValue:true}}));
   outcome=JSON.parse((await reply)[0].data).result?.result?.value;
   await wait(100);
  }
  assert.ok(outcome,'Sonuç yok');
  assert.ifError(outcome.error);
  console.log(outcome.results);
  assert.equal(outcome.results.length,8);
 }finally{
  if(ws?.readyState===1){ws.send(JSON.stringify({id:200,method:'Browser.close'}));await wait(650);ws.close()}
  if(browser?.exitCode===null)browser.kill();
  if(server?.exitCode===null){server.kill();await once(server,'close')}
  if(dirname(dir)===tests&&dir.startsWith(join(tests,'inventory-test-')))rmSync(dir,{recursive:true,force:true,maxRetries:5});
 }
});
