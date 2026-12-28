import {createValley} from './modules/valley.mjs';
import {serveGuests} from './hamachi.mjs';
import {createHash} from 'node:crypto';
import express from 'express';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCharacter, calculateStats } from './modules/equipment.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const readJson=async file=>JSON.parse(await readFile(path.join(root,file),'utf8'));
const recipes=await readJson('shared/recipes.json');
const items=await readJson('shared/items.json');
const classes=await readJson('shared/classes.json');
const equipment=await readJson('shared/equipment.json');
const enemyDefs=await readJson('shared/enemies.json');
const equipmentItems=equipment.items;
const app=express();app.use(express.json());const http=createServer(app);const io=new Server(http,{cors:{origin:'*'}});
const dataDir=path.join(root,'data');await mkdir(dataDir,{recursive:true});const savePath=path.join(dataDir,'world-save.json');
let state={players:{},characters:{},resources:{},chat:[]};
const record=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
try{
 const loaded=JSON.parse(await readFile(savePath,'utf8'));
 if(!record(loaded)||!record(loaded.characters)||!Object.values(loaded.characters).every(record)||
    (loaded.orders!==undefined&&!Array.isArray(loaded.orders))){
  throw new Error('Geçersiz dünya kaydı');
 }
 // Retire listings from older saves without losing the seller's items.
 for(const order of loaded.orders||[]){
  const seller=loaded.characters[order.seller];
  if(!seller?.valley||!seller.inventory)continue;
  if(order.gear){
   const gear=seller.valley.gear??=[];
   if(!gear.some(g=>g.id===order.gear.id))gear.push(order.gear);
  }else if(order.item&&Number.isSafeInteger(order.qty)&&order.qty>0){
   seller.inventory[order.item]=(seller.inventory[order.item]||0)+order.qty;
  }
 }
 delete loaded.orders;
 state={...state,...loaded,players:{},resources:loaded.resources||{},chat:loaded.chat||[]};
}catch(error){
 if(error.code!=='ENOENT')throw new Error('world-save.json okunamadı. Kayıt korunuyor.',{cause:error});
}

let persistTimer=null,writes=Promise.resolve();
const tempPath=savePath+'.'+process.pid+'.tmp';
async function writeWorld(){
 await writeFile(tempPath,JSON.stringify(state,null,2),{flush:true});
 await rename(tempPath,savePath);
}
function persist(){
 if(persistTimer)return;
 persistTimer=setTimeout(()=>{
  persistTimer=null;
  writes=writes.then(writeWorld).catch(error=>console.error('Save failed:',error));
 },700);
}
const statsFor=p=>calculateStats(p,classes,equipmentItems);
const settlementMap=await readJson('shared/settlement.json');
const sessions=new Map();
app.get('/api/health',(_,res)=>res.json({ok:true,players:sessions.size,characters:Object.keys(state.characters).length,resources:settlementMap.nodes.length}));
app.get('/api/world',(_,res)=>res.json({items,recipes,classes,equipment,enemies:enemyDefs,resources:settlementMap.nodes,npcs:settlementMap.npcs}));

const distDir = path.join(root, 'dist');
if (existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) return;
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

const joinValley=createValley(state,persist,classes,statsFor,Object.fromEntries(items.map(i=>[i.id,i.label])),recipes,equipmentItems,settlementMap,enemyDefs);
function onConnection(socket,guest=false){
 socket.on('select_class',(choice,reply)=>{
  let {characterId:id,classId,name}=choice||{};
  const error=message=>typeof reply==='function'?reply({error:message}):socket.emit('game:error',message);
  if(typeof id!=='string'||!id||id.length>80||typeof name!=='string'||!name.trim()||!Object.hasOwn(classes,classId)||Object.hasOwn(Object.prototype,id))return error('Karakter geçersiz.');
  if(guest)id='guest-'+createHash('sha256').update(id).digest('hex');
  if(socket.data.joined||sessions.has(id))return error('Karakter zaten oyunda.');
  const p=state.characters[id]??=createCharacter({id,name:name.trim().slice(0,18),classId},classes,equipmentItems);
  if(p.classId!==classId)return error('Karakter sınıfı eşleşmiyor.');
  sessions.set(id,socket.id);socket.data.joined=true;
  socket.on('disconnect',()=>sessions.delete(id));
  const meta=joinValley(socket,p);
  if(typeof reply==='function')reply(meta);
 });
}
io.on('connection',socket=>onConnection(socket));
const {GUEST_HOST,GUEST_PORT,GUEST_INVITE}=process.env;
if(GUEST_HOST)await serveGuests(root,GUEST_HOST,Number(GUEST_PORT),GUEST_INVITE,socket=>onConnection(socket,true),process.env.GUEST_MODE);
const port=Number(process.env.PORT||43228);
const listenHost=process.env.HOST||'0.0.0.0';
http.listen(port,listenHost,()=>console.log(`Game server http://${listenHost}:${http.address().port}`));