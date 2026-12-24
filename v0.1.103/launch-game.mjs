import {hamachiAddress} from './server/hamachi.mjs';
import {build,createServer} from 'vite';
import {createServer as probe} from 'node:net';
import {execFile, fork} from 'node:child_process';
import {setTimeout as wait} from 'node:timers/promises';
import {randomBytes,createHash} from 'node:crypto';

const host='127.0.0.1';
const marker='/__saim_'+createHash('sha256').update(process.cwd().toLowerCase()).digest('hex').slice(0,20);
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
function openGame(url){
 console.log('Oyunu ac: '+url);
 if(!process.argv.includes('--no-browser')&&process.platform==='win32')
  execFile('rundll32.exe',['url.dll,FileProtocolHandler',url],err=>{if(err)console.log('Tarayicida acin: '+url)});
}
async function main(){
 const guest=process.argv.includes('--hamachi')?hamachiAddress():'';
 let port=43227;
 for(;port<43327;port+=2){
  if(!await available(port)){
   if(await check('http://'+host+':'+port+marker)==='saim-ready'){
    if(guest)throw Error('Once acik oyunu Ctrl+C ile kapatin.');
    return openGame('http://'+host+':'+port+'/');
   }
  }else if(await available(port+1)&&(!guest||await available(port,guest)))break;
 }
 if(port>=43327)throw Error('Bos baglanti noktasi bulunamadi.');
 const url='http://'+host+':'+port;
 const api='http://'+host+':'+(port+1);
 const invite=guest?randomBytes(20).toString('hex'):'';
 if(guest)await build({logLevel:'error'});
 const server=fork('./server/server.mjs',[],{env:{...process.env,GUEST_HOST:guest,GUEST_PORT:String(port),GUEST_INVITE:invite,PORT:String(port+1)}});
 process.on('exit',()=>server.kill());
 server.once('exit',()=>{console.error('Oyun sunucusu kapandi.');process.exit(1)});
 for(let i=0;i<100;i++){
  if((await check(api+'/api/health')).includes('"ok":true'))break;
  if(i===99)throw Error('Sunucu zamaninda acilmadi.');
  await wait(200);
 }
 const vite=await createServer({server:{host,port,strictPort:true,proxy:{'/socket.io':{target:api,ws:true}}},
  plugins:[{name:'local-launch',configureServer(v){v.middlewares.use(marker,(_,res)=>res.end('saim-ready'))}}]});
 await vite.listen();
 if(guest){
  const link='http://'+guest+':'+port+'/';
  if(!(await check(link)).includes('id="game"'))throw Error('Hamachi sayfasi acilamadi.');
  console.log('Arkadaslarina bu baglantiyi gonder: '+link+'#davet='+invite);
 }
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
