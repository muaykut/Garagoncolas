import {createServer} from 'node:http';
import {build} from 'vite';
import express from 'express';
import {existsSync,readdirSync,statSync} from 'node:fs';
import {attach} from './server/demo.mjs';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const stamp=existsSync('dist/index.html')?statSync('dist/index.html').mtimeMs:0;
function newer(file){
 const stat=statSync(file);
 return stat.mtimeMs>stamp||stat.isDirectory()&&readdirSync(file).some(name=>newer(file+'/'+name));
}
if(!stamp||['src','shared','public','index.html','package-lock.json'].some(newer))await build({logLevel:'error'});
const web=express();
web.use(express.static('dist',{index:'index.html',maxAge:0}));
export const server=createServer(web);
export const io=attach(server);
let port=Number(process.env.DEMO_PORT||5179);
server.on('error',err=>{
 if(err.code==='EADDRINUSE'&&port<5199)server.listen(++port,'127.0.0.1');
 else throw err;
});
server.once('listening',()=>{
 const url='http://127.0.0.1:'+server.address().port+'/';
 console.log('Garagoncolas | Boss Island   '+url+'   Ctrl+C ile kapat');
 if(!process.argv.includes('--no-open'))spawn(process.platform==='win32'?'explorer.exe':process.platform==='darwin'?'open':'xdg-open',[url],{stdio:'ignore',windowsHide:true}).on('error',()=>console.log(url)).unref();
});
server.listen(port,'127.0.0.1');
