import http from 'node:http';
import {spawn,execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {once} from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url)),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'warden-test-'));
const port=32000+process.pid%15000,proxyPort=port+15000;
const game=spawn(process.execPath,[path.join(root,'server.js')],{env:{...process.env,PORT:String(port),WORLD_FILE:path.join(tmp,'world.json')}});
const html=`<!doctype html><script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script>
<canvas id="game" style="width:900px;height:600px"></canvas><pre id="result">WAIT</pre>
<script type="module">
import {RealmScene} from '/three-scene.js';
import {hero} from '/world-geometry.js';
try{
 let scene=new RealmScene(document.querySelector('canvas'));
 if(!scene.ready)throw Error('Three.js açılamadı');
 if(!await scene.environment.loaded)throw Error('Yüzey dokuları yüklenmedi');
 let shaderErrors=[];
 scene.renderer.debug.onShaderError=(gl,program,vs,fs)=>shaderErrors.push(gl.getProgramInfoLog(program)+gl.getShaderInfoLog(vs)+gl.getShaderInfoLog(fs));
 for(let i=0;i<150&&!scene.models.get('hero:local');i++)await new Promise(r=>setTimeout(r,100));
 let model=scene.models.get('hero:local'),bone=scene.bones.get('L_UpperArm');
 if(!model||!bone)throw Error('İskelet yüklenmedi');
 let data={me:{id:'me',name:'Test',cls:'vanguard',x:360,y:360,hp:100,maxHp:100,zone:'findikli'},players:[],mobs:[]};
 scene.render(data,null,{vanguard:'#e7b66e'});
 for(let i=0;i<100&&!scene.chunks.size;i++)await new Promise(r=>setTimeout(r,100));
 if(!scene.chunks.size)throw Error('Arazi yüklenmedi');
 let chunk=scene.chunks.values().next().value.obj;
 if(!chunk.castShadow||!chunk.geometry.getAttribute('surfaceUV'))throw Error('Arazi ayrıntıları eksik');
 if(!scene.terrainWorker)throw Error('Arazi arka planda hazırlanamadı');
 let pose={key:'walk0',walk:true,phase:0,next:{key:'walk1',walk:true,phase:Math.PI/4},blend:.5};
 let build=(m,p)=>hero(m,{x:600,y:360},'#e7b66e',p,true);
 let geo=scene.actorGeometry('test:',pose,build);
 if(!geo.morphAttributes.position?.length)throw Error('Yürüme geometrisi oluşmadı');
 scene.drawActor('test-walk',{x:370,y:370},0,'test:',pose,build);
 scene.setQuality(.8);scene.resize();scene.renderer.render(scene.scene,scene.view);
 if(scene.quality!==.8||scene.resolution> .81)throw Error('Görüntü ölçeği değişmedi');
 scene.setQuality(1);scene.resize();
 if(!model.obj.visible||!scene.renderer.info.render.calls)throw Error('Karakter çizilmedi');
 let gl=scene.gl,error=gl.getError();if(error)throw Error('WebGL '+error);
 if(shaderErrors.length)throw Error(shaderErrors.join(' '));
 scene.animateHero({walk:true,phase:Math.PI/2});if(Math.abs(bone.rotation.x)<.1)throw Error('Yürüme değişmedi');
 scene.animateHero({attack:.5});if(Math.abs(bone.rotation.x)<.5)throw Error('Saldırı değişmedi');
 scene.animateHero({dodge:1});
 data.mobs=[{id:'lamb0',kind:'lamb',x:402,y:338,hp:8,max:8,angle:1,state:'Graze'}];
 for(const state of ['Graze','Idle','Wander','Flee','Dead']){
  data.mobs[0].state=state;
  if(state==='Dead'){data.mobs[0].hp=0;data.me.life={job:{x:402,y:338}}}
  scene.render(data,null,{vanguard:'#e7b66e'});
  const animal=scene.actors.get('mlamb0');
  if(!animal||!Number.isFinite(animal.position.y)||scene.gl.getError())throw Error('Kuzu: '+state);
 }
 if(Math.abs(scene.bones.get('Chest').rotation.x)<.5)throw Error('Kasaplık pozu');
 data.mobs=[];delete data.me.life;
 let point=scene.project([-12,0,0]),ground=point&&scene.ground(point[0],point[1]);
 if(!ground||Math.abs(ground.x-360)>2||Math.abs(ground.y-360)>2)throw Error('Zemin seçimi hatalı');
 scene.render(data,null,{vanguard:'#e7b66e'});
 if(location.search.includes('capture'))await fetch('/capture',{method:'POST',body:scene.canvas.toDataURL('image/png')});
 scene.terrainWorker.terminate();scene.renderer.dispose();
 let frame=document.createElement('iframe');frame.style.display='none';frame.src='/';
 let loaded=new Promise(r=>frame.onload=r);document.body.append(frame);await loaded;
 let ui=frame.contentDocument;
 if(ui.querySelector('#joinButton').disabled)throw Error('Oyun giriş ekranı hazır değil');
 ui.querySelector('#playerName').value='Arayüz Test';ui.querySelector('#join').requestSubmit();
 for(let i=0;i<100&&!ui.querySelector('#overlay').classList.contains('hidden');i++)await new Promise(r=>setTimeout(r,100));
 if(!ui.querySelector('#overlay').classList.contains('hidden'))throw Error('Oyun giriş ekranı: '+ui.querySelector('#joinStatus').textContent);
 if(!ui.querySelector('#lifeHud').textContent.includes('100/100'))throw Error('Bıçak göstergesi');
 ui.querySelector('[data-tab="life"]').click();
 if(ui.querySelector('#rankName').textContent!=='Acemi 1'||ui.querySelector('#life').classList.contains('hidden'))throw Error('Toplama paneli');
 frame.remove();
 document.querySelector('#result').textContent='PASS: model, GPU, yürüyüş ve saldırı';
}catch(e){document.querySelector('#result').textContent='FAIL: '+e.message}
await fetch('/result',{method:'POST',body:document.querySelector('#result').textContent});
</script>`;
let finish;
const report=new Promise(resolve=>{finish=resolve});
const proxy=http.createServer((req,res)=>{
 if(req.url==='/result'){let text='';req.on('data',c=>text+=c);req.on('end',()=>{finish(text);res.end('ok')});return}
 // The browser test only needs the first game update. Closing this stream lets
 // headless Edge finish its virtual-time run.
 if(req.url.startsWith('/events?')){
  let upstream=http.request({hostname:'127.0.0.1',port,path:req.url},r=>{
   let buffer='';r.on('data',chunk=>{
    buffer+=chunk;let start=buffer.indexOf('data: '),end=buffer.indexOf('\n\n',Math.max(0,start));
    if(start>=0&&end>=0){res.writeHead(200,{'Content-Type':'text/event-stream'});res.end(buffer.slice(start,end+2));r.destroy()}
   });
   r.on('end',()=>{if(!res.writableEnded)res.end()});
  });
  upstream.on('error',()=>{if(!res.writableEnded)res.end()});upstream.end();return;
 }
 if(req.url==='/capture'&&req.method==='POST'&&process.env.WARDEN_PREVIEW){
  let data='';req.on('data',s=>data+=s);req.on('end',()=>{
   fs.writeFileSync(path.join(root,'integration-preview.png'),Buffer.from(data.split(',')[1],'base64'));res.end('ok')});return
 }
 if(req.url.startsWith('/integration-test')){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(html);return}
 let upstream=http.request({hostname:'127.0.0.1',port,path:req.url,method:req.method},r=>{res.writeHead(r.statusCode,r.headers);r.pipe(res)});
 upstream.on('error',()=>{res.writeHead(502);res.end()});req.pipe(upstream);
});
try{
 await Promise.race([once(game.stdout,'data'),new Promise((_,rej)=>setTimeout(()=>rej(Error('Sunucu açılmadı')),6000).unref())]);
 const joined=await fetch('http://127.0.0.1:'+port+'/join',{method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({name:'Three Test',cls:'vanguard'})});
 if(!joined.ok)throw Error('Karakter girişi başarısız');
 const session=await joined.json();if(!session.token)throw Error('Oturum oluşmadı');
 const abort=new AbortController();
 const stream=await fetch('http://127.0.0.1:'+port+'/events?token='+encodeURIComponent(session.token),{signal:abort.signal});
 const first=await stream.body.getReader().read();abort.abort();
 if(!first.value?.length)throw Error('Oyun akışı açılmadı');
 await new Promise(r=>proxy.listen(proxyPort,'127.0.0.1',r));
 const edge=process.env.BROWSER_PATH||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
 await promisify(execFile)(edge,['--headless','--disable-background-networking','--no-first-run',
  '--enable-unsafe-swiftshader','--user-data-dir='+path.join(tmp,'profile'),'--virtual-time-budget=18000',
  '--dump-dom','http://127.0.0.1:'+proxyPort+'/integration-test'+(process.env.WARDEN_PREVIEW?'?capture':'')],{windowsHide:true,timeout:45000,maxBuffer:4e6});
 const result=await Promise.race([report,new Promise(resolve=>setTimeout(()=>resolve('Tarayıcı zaman aşımı'),25000).unref())]);
 if(!result.startsWith('PASS:'))throw Error(result);
 console.log('Entegrasyon testi başarılı.');
}finally{
 proxy.close();game.kill();
 if(path.dirname(tmp)===os.tmpdir()&&path.basename(tmp).startsWith('warden-test-'))
  fs.rmSync(tmp,{recursive:true,force:true,maxRetries:10,retryDelay:300});
}
