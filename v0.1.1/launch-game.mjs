import {execFile} from 'node:child_process';

// Run this on the user's PC so the browser and game share localhost.
const {listening}=await import('./server.js');
let port;
try{port=await listening}catch{process.exit(1)}
const url='http://127.0.0.1:'+port;
console.log('Oyunu ac: '+url+'  |  Kapatmak icin Ctrl+C');
if(!process.argv.includes('--no-browser')&&process.platform==='win32'){
 execFile('rundll32.exe',['url.dll,FileProtocolHandler',url],e=>{
  if(e)console.log('Adresi tarayicida acin: '+url);
 });
}
