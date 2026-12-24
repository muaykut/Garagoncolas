import {networkInterfaces} from 'node:os';
import express from 'express';
import {createServer} from 'node:http';
import {Server} from 'socket.io';
import {once} from 'node:events';
import path from 'node:path';

export function hamachiAddress(interfaces=networkInterfaces()){
 for(const [name,addresses] of Object.entries(interfaces)){
  if(!/hamachi/i.test(name))continue;
  const ip=addresses?.find(a=>a.family==='IPv4'&&!a.internal&&!a.address.startsWith('169.254.'));
  if(ip)return ip.address;
 }
 throw Error('Hamachi IPv4 bulunamadi. Hamachi uygulamasini acip aginiza baglanin.');
}

export async function serveGuests(root,host,port,invite,join){
 if(host!=='127.0.0.1'&&host!==hamachiAddress())throw Error('Hamachi adresi degisti.');
 if(!invite)throw Error('Davet kodu eksik.');
 const app=express();
 app.use(express.static(path.join(root,'dist'),{dotfiles:'deny'}));
 const http=createServer(app);
 const guests=new Server(http,{allowRequest(req,done){
  const origin=req.headers.origin;
  done(null,!origin||origin==='http://'+host+':'+http.address().port);
 }});
 guests.use((socket,next)=>next(socket.handshake.auth?.invite===invite?undefined:new Error('Davet gecersiz.')));
 guests.on('connection',join);
 http.listen(port,host);
 await once(http,'listening');
 console.log('Guest server http://'+host+':'+http.address().port);
}
