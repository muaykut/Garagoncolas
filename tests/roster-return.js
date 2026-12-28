// Run separately with node tests/roster-return.js (Playwright + Chrome).
// PLAYWRIGHT_MODULE may point to an external playwright-core installation.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {once} from 'node:events';
import {cpSync,mkdtempSync,rmSync} from 'node:fs';
import {createRequire} from 'node:module';
import {dirname,resolve} from 'node:path';
import {setTimeout as wait} from 'node:timers/promises';
import {createServer,loadConfigFromFile} from 'vite';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const tests=import.meta.dirname,root=dirname(tests);
const tmp=mkdtempSync(resolve(tests,'roster-test-'));
let proc,vite,browser;
try{
 // Copy only runtime inputs. Never open the project save or .env.
 for(const name of ['server','shared','src','public','index.html','vite.config.ts','package.json']){
  cpSync(resolve(root,name),resolve(tmp,name),{recursive:true});
 }
 const env={...process.env,MONGODB_URI:'',HOST:'127.0.0.1',PORT:'0',GUEST_HOST:''};
 proc=spawn(process.execPath,['server/server.mjs'],{cwd:tmp,env,windowsHide:true});
 const [line]=await once(proc.stdout,'data',{signal:AbortSignal.timeout(10000)});
 const api=String(line).match(/http:\/\/127\.0\.0\.1:\d+/)[0];

 process.env.PORT=new URL(api).port;
 const {config}=await loadConfigFromFile({command:'serve',mode:'development'},resolve(tmp,'vite.config.ts'),tmp);
 for(const rule of Object.values(config.server.proxy)){
  assert.equal(rule.target,api,'All proxies must use the temporary world');
 }
 vite=await createServer({...config,configFile:false,root:tmp,envFile:false,logLevel:'error',
  server:{...config.server,host:'127.0.0.1',port:0}});
 await vite.listen();
 const url='http://127.0.0.1:'+vite.httpServer.address().port;
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:960,height:720}});
 page.setDefaultTimeout(20000);
 let me;
 page.on('websocket',ws=>ws.on('framereceived',({payload})=>{
  if(typeof payload==='string'&&payload.startsWith('42["state_snapshot",')){
   me=JSON.parse(payload.slice(2))[1].me;
  }
 }));
 await page.goto(url);
 const ready=()=>page.locator('#overlay:not(.hidden) #roster:not([aria-busy])').waitFor();
 await ready();
 assert.equal(await page.locator('#loginName option').textContent(),'Henüz kayıtlı karakter yok');
 const password=randomBytes(16).toString('hex');
 async function create(){
  await page.click('#tabCreate');
  await page.fill('#roster #heroName','TestHero');
  await page.fill('#roster #heroPass',password);
  await page.click('#roster #newHero button');
 }
 await create();
 await page.waitForSelector('#overlay.hidden',{state:'attached'});

 assert.equal(await page.locator('[data-mode=shoulder]').getAttribute('aria-pressed'),'true');
 // The game's pointerlockchange handler clears held movement keys on release.
 await page.evaluate(()=>{
  if(document.pointerLockElement){
   window.cameraReleased=new Promise(resolve=>{
    document.addEventListener('pointerlockchange',()=>resolve(),{once:true});
   });
  }
 });
 await page.keyboard.press('v');
 await page.waitForFunction(()=>!document.pointerLockElement);
 await page.evaluate(()=>window.cameraReleased);
 assert.equal(await page.locator('[data-mode=iso]').getAttribute('aria-pressed'),'true');

 // In isometric mode D+S points through the gate. Start both on the same frame.
 await page.keyboard.down('Shift');
 await page.evaluate(()=>{
  for(const key of ['d','s']){
   document.getElementById('game').dispatchEvent(new KeyboardEvent('keydown',{key,code:'Key'+key.toUpperCase(),bubbles:true}));
  }
 });
 for(let i=0;i<150&&me?.safe!==false;i++)await wait(100);
 for(const key of ['s','d','Shift'])await page.keyboard.up(key);
 assert.equal(me?.safe,false,'Player must leave the safe zone');
 for(let i=0;i<6&&!me.lastArrow?.amount;i++){
  await page.keyboard.press('Space');
  await wait(1200);
 }
 assert.ok(me.lastArrow?.amount>0,'Server must confirm damage before returning');
 console.log('Damage confirmed:',me.lastArrow.amount);

 await page.keyboard.press('Escape');
 const response=page.waitForResponse(url+'/api/characters');
 await page.click('#returnMenu');
 const roster=await response;
 await ready();
 const names=await page.locator('#loginName option:enabled').evaluateAll(opts=>opts.map(o=>o.value));
 const direct=await (await fetch(api+'/api/characters')).json();
 assert.deepEqual(direct.characters.map(c=>c.name),['TestHero']);
 console.log('Roster:',roster.status(),roster.headers()['content-type']);
 await create();
 await page.waitForFunction(()=>document.querySelector('#roster #joinStatus').textContent.includes('zaten var'));
 assert.deepEqual(names,['TestHero'],'The existing character must be selectable after Esc');
 assert.equal(roster.status(),200);
 assert.match(roster.headers()['content-type'],/^application\/json\b/);
 assert.deepEqual((await roster.json()).characters.map(c=>c.name),['TestHero']);
 await page.click('#tabLogin');
 await page.selectOption('#loginName','TestHero');
 await page.fill('#loginPass',password);
 await page.click('#loginHero button');
 await page.waitForSelector('#overlay.hidden',{state:'attached'});
 console.log('Roster and login OK');
 for(const [status,contentType,body] of [
  [503,'application/json','{"characters":[]}'],
  [200,'text/html','<html></html>'],
  [200,'application/json','{"characters":[null]}']
 ]){
  await page.route('**/api/characters',route=>route.fulfill({status,contentType,body}),{times:1});
  await page.reload();
  await ready();
  assert.equal(await page.locator('#roster #joinStatus').textContent(),'Karakter listesi alınamadı.');
  assert.equal(await page.locator('#loginView').isVisible(),true);
  assert.notEqual(await page.locator('#loginName option').textContent(),'Henüz kayıtlı karakter yok');
 }
 console.log('Roster errors OK');
}finally{
 await browser?.close();
 await vite?.close();
 if(proc?.exitCode===null){const closed=once(proc,'close');proc.kill();await closed}
 if(dirname(tmp)===tests)rmSync(tmp,{recursive:true,force:true});
}
