import {createInterface} from 'node:readline/promises';
import {resolve} from 'node:path';
import {gameProxy} from './server/game-proxy.mjs';
import {lanInterface,relayGuest,relayRoster} from './server/lan.mjs';
import {hamachiAddress,serveGuests} from './server/hamachi.mjs';
import {build,createServer} from 'vite';
import {createServer as probe} from 'node:net';
import {execFile, fork} from 'node:child_process';
import {setTimeout as wait} from 'node:timers/promises';
import {randomBytes,createHash} from 'node:crypto';
if (Number(process.versions.node.split('.')[0]) < 22) {
  console.error('Node.js 22 veya daha yeni bir LTS surumu gerekli: https://nodejs.org/en/download/');
  process.exit(1);
}
const host='127.0.0.1';
const worldMarker=dir=>'/__saim_'+createHash('sha256').update(dir.toLowerCase()).digest('hex').slice(0,20);
const marker=worldMarker(process.cwd());
async function showInvite(guest,port,invite){
 const link='http://'+guest+':'+port+'/';
 if(!(await check(link)).includes('id="game"'))throw Error('Oyun sayfasi acilamadi.');
 console.log('Arkadaslarina bu baglantiyi gonder: '+link+'#davet='+invite);
}
async function available(port,address=host){
 return new Promise((resolve,reject)=>{
  const s=probe();
  s.once('error',e=>['EADDRINUSE','EACCES'].includes(e.code)?resolve(false):reject(e));
  s.listen(port,address,()=>s.close(()=>resolve(true)));
 });
}
async function check(url){
 try{return await (await fetch(url,{signal:AbortSignal.timeout(900),redirect:'error'})).text()}catch{return ''}
}
function openGame(url) {
  console.log('Oyunu ac: ' + url);
  if (process.argv.includes('--no-browser')) return;

  const [cmd, args] =
    process.platform === 'win32'
      ? ['rundll32.exe', ['url.dll,FileProtocolHandler', url]]
      : process.platform === 'darwin'
        ? ['open', [url]]
        : ['xdg-open', [url]];

  execFile(cmd, args, err => {
    if (err) console.log('Tarayicida acin: ' + url);
  });
}
async function main(){
 const lan=process.argv.includes('--lan');
 const hamachi=process.argv.includes('--hamachi');
 if(lan&&hamachi)throw Error('Tek baslatici sec.');
 const guest=lan?lanInterface(process.argv.find(a=>a.startsWith('--ip='))?.slice(5)).address:hamachi?hamachiAddress():'';
 let selected=process.argv.find(a=>a.startsWith('--world='))?.slice(8);
 const previous=worldMarker(resolve('..','v0.1.102'));
 const active=[];
 let port=0;
 for(let p=43227;p<43327;p+=2){
  if(process.argv.includes("--port=43229")&&p!==43229)continue;
  if(!await available(p)){
   const base='http://'+host+':'+p;
   if(await check(base+marker)==='saim-ready'||(lan&&await check(base+previous)==='saim-ready'))active.push(p);
  }else if(!port&&await available(p+1)&&(!guest||await available(p,guest)))port=p;
 }
 if(lan&&active.length>1&&!selected&&process.stdin.isTTY){
  const prompt=createInterface({input:process.stdin,output:process.stdout});
  try{selected=(await prompt.question('Paylasmak istedigin oyun adresinin portunu yaz ('+active.join(' / ')+'): ')).trim()}
  finally{prompt.close()}
 }
 if(selected&&!active.includes(Number(selected)))throw Error('Secilen dunya acik degil.');
 if(active.length){
  if(lan&&active.length>1&&!selected)throw Error('Birden fazla oyun acik. Dunyani sec: npm run start:lan -- --world='+active.join(' veya --world='));  const current=selected?Number(selected):active[0];
  const base='http://'+host+':'+current+'/';
  if(hamachi)throw Error('Once acik oyunu Ctrl+C ile kapatin.');
  if(lan){
   const api='http://'+host+':'+(current+1);
   if(!(await check(api+'/api/health')).includes('"ok":true'))throw Error('Oyun sunucusu yanit vermiyor.');
   if(!await available(current,guest))throw Error('LAN portu kullanimda. Acik LAN penceresindeki daveti kullan.');
   const invite=randomBytes(20).toString('hex');
   await build({logLevel:'error'});
   await serveGuests(process.cwd(),guest,current,invite,socket=>relayGuest(socket,api),'lan',()=>relayRoster(api));
   await showInvite(guest,current,invite);
   console.log('LAN paylasimini kapatmak icin Ctrl+C.');
  }
  return openGame(base);
 }
 if(!port)throw Error('Bos baglanti noktasi bulunamadi.');
 const url='http://'+host+':'+port;
 const api='http://'+host+':'+(port+1);
 const invite=guest?randomBytes(20).toString('hex'):'';
 if(guest)await build({logLevel:'error'});
 const server=fork('./server/server.mjs',[],{env:{...process.env,HOST:host,GUEST_MODE:lan?'lan':'',GUEST_HOST:guest,GUEST_PORT:String(port),GUEST_INVITE:invite,PORT:String(port+1)}});
 process.on('exit',()=>server.kill());
 server.once('exit',()=>{console.error('Oyun sunucusu kapandi.');process.exit(1)});
 for(let i=0;i<100;i++){
  if((await check(api+'/api/health')).includes('"ok":true'))break;
  if(i===99)throw Error('Sunucu zamaninda acilmadi.');
  await wait(200);
 }
 const vite=await createServer({server:{host,port,strictPort:true,proxy:gameProxy(api)},
  plugins:[{name:'local-launch',configureServer(v){v.middlewares.use(marker,(_,res)=>res.end('saim-ready'))}}]});
 await vite.listen();
 if(guest)await showInvite(guest,port,invite);
 if(!(await check(url+'/')).includes('id="game"'))throw Error('Oyun sayfasi acilamadi.');
 if(process.argv.includes('--test')){
  const handshake=await check(url+'/socket.io/?EIO=4&transport=polling');
  if(!handshake.startsWith('0{"sid"'))throw Error('Socket.io baglantisi kurulamadi.');
  console.log('OK: page, API, Socket.io',url);
  await vite.transformRequest('/src/main.ts');
  await vite.transformRequest('/src/valley/app.js');
  await vite.waitForRequestsIdle();
  await wait(1400);
  await vite.close();
  process.exit(0);
 }
 console.log('Oyunu kapatmak icin Ctrl+C.');
 openGame(url+'/');
}
main().catch(e=>{console.error(e.message);process.exit(1)});

