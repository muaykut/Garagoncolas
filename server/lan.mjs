import {networkInterfaces} from 'node:os';
import {BlockList,isIPv4} from 'node:net';
import {createHash} from 'node:crypto';
import {io} from 'socket.io-client';

export function lanInterface(requested,interfaces=networkInterfaces()){
 const options=[];
 for(const [name,entries] of Object.entries(interfaces)){
  if(/hamachi|virtual|vmware|vEthernet|vpn|tailscale|zerotier|loopback|bluetooth|wireguard/i.test(name))continue;
  for(const ip of entries){
   if(ip.internal||!isIPv4(ip.address)||!ip.cidr||! /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip.address))continue;
   if(requested&&ip.address!==requested)continue;
   const prefix=Number(ip.cidr.split('/')[1]);
   if(!Number.isInteger(prefix)||prefix<1||prefix>32)continue;
   const subnet=new BlockList();
   subnet.addSubnet(ip.address,prefix);
   options.push({address:ip.address,subnet});
  }
 }
 if(!options.length)throw Error('Yerel IPv4 bulunamadi. Wi-Fi veya Ethernet baglantisini kontrol et.');
 if(options.length>1)throw Error('Bir adres sec: lan-ac.cmd --ip='+options.map(o=>o.address).join(' veya --ip='));
 return options[0];
}

export async function relayRoster(api){
 const response=await fetch(api+'/api/characters',{signal:AbortSignal.timeout(4000),redirect:'error'});
 if(!response.ok)throw Error('Karakter listesi alınamadı.');
 return response.json();
}

// Running worlds keep ownership of their save file and the simulation.
export function relayGuest(peer,api){
 const upstream=io(api,{transports:['websocket'],reconnection:false,forceNew:true,timeout:5000});
 peer.once('disconnect',()=>upstream.disconnect());
 upstream.on('connect_error',()=>peer.conn.close());
 upstream.on('disconnect',()=>{if(peer.connected)peer.conn.close()});
 upstream.onAny((event,...args)=>peer.emit(event,...args));
 peer.on('select_class',(choice,reply)=>{
  if(typeof reply!=='function')return;
  const id=choice?.characterId;
  if(!choice||typeof choice!=='object'||(id!==undefined&&(typeof id!=='string'||!id||id.length>80)))return reply({error:'Karakter geçersiz.'});
  const {name,classId,mode,password}=choice;
  const request={name,classId,mode,password};
  if(id!==undefined)request.characterId='guest-'+createHash('sha256').update(id).digest('hex');
  upstream.emit('select_class',request,reply);
 });
 for(const event of ['move','attack_enemy','valley_action','craft:make','equip_item','interact_npc']){
  peer.on(event,payload=>{if(upstream.connected)upstream.emit(event,payload)});
 }
}
