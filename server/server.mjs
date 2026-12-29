import {createValley} from './modules/valley.mjs';
import {defaultGamePort} from './game-proxy.mjs';
import {serveGuests} from './hamachi.mjs';
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import express from 'express';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoClient } from 'mongodb';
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

// MongoDB bağlantısı (MONGODB_URI tanımlıysa aktif olur)
const mongoUri = process.env.MONGODB_URI;
let mongoCol = null;
if (mongoUri) {
  const mongoClient = new MongoClient(mongoUri);
  await mongoClient.connect();
  mongoCol = mongoClient.db('garagoncolas').collection('world_state');
  console.log('MongoDB baglantisi kuruldu.');
}

let state = { players: {}, characters: {}, accounts: {}, resources: {}, chat: [] };
const record=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  if (typeof stored !== 'string' || !stored.includes(':')) return false;
  const [salt, key] = stored.split(':');
  const hashBuffer = scryptSync(password, salt, 64);
  const keyBuffer = Buffer.from(key, 'hex');
  return keyBuffer.length === hashBuffer.length && timingSafeEqual(keyBuffer, hashBuffer);
}

const normalizeName = name => String(name || '').trim().toLowerCase().slice(0, 18);
function applyLoadedState(loaded) {
  if(!record(loaded)||!record(loaded.characters)||!Object.values(loaded.characters).every(record)||
     (loaded.orders!==undefined&&!Array.isArray(loaded.orders))){
    throw new Error('Geçersiz dünya kaydı');
  }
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
  state={...state,...loaded,players:{},resources:loaded.resources||{},chat:loaded.chat||[],accounts:loaded.accounts||{}};
}

try {
  if (mongoCol) {
    const doc = await mongoCol.findOne({ _id: 'main' });
    if (doc && doc.state) {
      applyLoadedState(doc.state);
      console.log(`MongoDB kaydi yuklendi. Karakter sayisi: ${Object.keys(state.characters).length}`);
    } else {
      console.log('MongoDB icinde henuz kayit yok, yeni dunya olusturuluyor.');
    }
  } else {
    const loaded = JSON.parse(await readFile(savePath, 'utf8'));
    applyLoadedState(loaded);
  }
} catch (error) {
  if (error.code !== 'ENOENT') throw new Error(`${mongoCol ? "MongoDB" : path.basename(savePath)} okunamadı. Kayıt korunuyor.`, { cause: error });
}

let persistTimer=null,writes=Promise.resolve();
const tempPath=savePath+'.'+process.pid+'.tmp';
async function writeWorld(){
  if (mongoCol) {
    await mongoCol.updateOne(
      { _id: 'main' },
      { $set: { state, updatedAt: new Date() } },
      { upsert: true }
    );
  } else {
    await writeFile(tempPath,JSON.stringify(state,null,2),{flush:true});
    await rename(tempPath,savePath);
  }
}
function persist(options){
  if(options?.immediate){
    clearTimeout(persistTimer);persistTimer=null;
    const pending=writes.then(writeWorld);
    writes=pending.catch(error=>{console.error('Satış kaydı başarısız:',error);persist()});
    return pending;
  }
  if(persistTimer)return;
  persistTimer=setTimeout(()=>{
    persistTimer=null;
    writes=writes.then(writeWorld).catch(error=>console.error('Save failed:',error));
  },700);
}

const statsFor=p=>calculateStats(p,classes,equipmentItems);
const settlementMap=await readJson('shared/settlement.json');
const sessions=new Map();
app.get('/api/health',(_,res)=>res.json({ok:true,storage:mongoCol?'mongodb':'local',players:sessions.size,characters:Object.keys(state.characters).length,resources:settlementMap.nodes.length}));
app.get('/api/world',(_,res)=>res.json({items,recipes,classes,equipment,enemies:enemyDefs,resources:settlementMap.nodes,npcs:settlementMap.npcs}));
function characterList() {
  const list = Object.values(state.characters).map(c => ({
    name: c.name,
    classId: c.classId,
    level: c.level || c.valley?.level || 1,
    hasPassword: Boolean(c.passwordHash),
  }));
  return { characters: list };
}
// Hesap doğrulama yardımcısı
function verifyAccount(username, password) {
  const key = normalizeName(username);
  const acc = state.accounts?.[key];
  if (!acc || !verifyPassword(password, acc.passwordHash)) return null;
  return acc;
}

function getAccountCharacters(acc) {
  return (acc.characterIds || [])
    .map(id => state.characters[id])
    .filter(Boolean)
    .map(c => ({
      id: c.id,
      name: c.name,
      classId: c.classId,
      level: c.level || c.valley?.level || 1
    }));
}

// 1. Hesap Oluştur
app.post('/api/auth/register', (req, res) => {
  const { username, password } = req.body || {};
  const cleanUser = String(username || '').trim().slice(0, 18);
  const key = normalizeName(cleanUser);
  if (key.length < 2) return res.status(400).json({ error: 'Kullanıcı adı en az 2 karakter olmalı.' });
  if (typeof password !== 'string' || password.length < 4) return res.status(400).json({ error: 'Şifre en az 4 karakter olmalı.' });
  state.accounts ??= {};
  if (state.accounts[key]) return res.status(409).json({ error: 'Bu kullanıcı adı zaten alınmış.' });

  state.accounts[key] = {
    username: cleanUser,
    passwordHash: hashPassword(password),
    characterIds: [],
    createdAt: Date.now()
  };
  persist();
  res.json({ ok: true, username: cleanUser, characters: [] });
});

// 2. Hesaba Giriş Yap ve Karakterleri Getir
app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body || {};
  const acc = verifyAccount(username, password);
  if (!acc) return res.status(401).json({ error: 'Kullanıcı adı veya şifre hatalı.' });
  res.json({ ok: true, username: acc.username, characters: getAccountCharacters(acc) });
});

// 3. Hesaba Yeni Karakter Oluştur
app.post('/api/auth/characters/create', (req, res) => {
  const { username, password, name, classId = 'ranger' } = req.body || {};
  const acc = verifyAccount(username, password);
  if (!acc) return res.status(401).json({ error: 'Oturum doğrulanamadı.' });

  const cleanName = String(name || '').trim().slice(0, 18);
  const nameKey = normalizeName(cleanName);
  if (nameKey.length < 2) return res.status(400).json({ error: 'Karakter adı en az 2 karakter olmalı.' });
  if (!Object.hasOwn(classes, classId)) return res.status(400).json({ error: 'Geçersiz sınıf.' });

  const nameExists = Object.values(state.characters).some(c => normalizeName(c.name) === nameKey);
  if (nameExists) return res.status(409).json({ error: 'Bu isimde bir karakter zaten var.' });

  const id = 'char-' + nameKey;
  const p = createCharacter({ id, name: cleanName, classId }, classes, equipmentItems);
  state.characters[id] = p;
  acc.characterIds ??= [];
  acc.characterIds.push(id);
  persist();

  res.json({ ok: true, characters: getAccountCharacters(acc), createdId: id });
});

// 4. Hesaptan Karakter Sil
app.post('/api/auth/characters/delete', (req, res) => {
  const { username, password, characterId } = req.body || {};
  const acc = verifyAccount(username, password);
  if (!acc) return res.status(401).json({ error: 'Oturum doğrulanamadı.' });
  if (!acc.characterIds?.includes(characterId)) return res.status(404).json({ error: 'Karakter bu hesaba ait değil.' });
  if (sessions.has(characterId)) return res.status(409).json({ error: 'Oyunda aktif olan karakter silinemez.' });

  acc.characterIds = acc.characterIds.filter(id => id !== characterId);
  delete state.characters[characterId];
  persist();

  res.json({ ok: true, characters: getAccountCharacters(acc) });
});
const distDir = path.join(root, 'dist');
if (existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) return;
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

const joinValley=createValley(state,persist,classes,statsFor,Object.fromEntries(items.map(i=>[i.id,i.label])),recipes,equipmentItems,settlementMap,enemyDefs);
function onConnection(socket) {
  socket.on('select_class', (choice, reply) => {
    const error = message => typeof reply === 'function' ? reply({ error: message }) : socket.emit('game:error', message);
    const { username, password, characterId } = choice || {};

    const acc = verifyAccount(username, password);
    if (!acc) return error('Kullanıcı adı veya şifre hatalı.');
    if (!acc.characterIds?.includes(characterId)) return error('Bu karakter hesabına ait değil.');

    const p = state.characters[characterId];
    if (!p) return error('Karakter bulunamadı.');
    if (socket.data.joined || sessions.has(characterId)) return error('Bu karakter zaten oyunda.');

    sessions.set(characterId, socket.id);
    socket.data.joined = true;
    socket.on('disconnect', () => sessions.delete(characterId));
    const meta = joinValley(socket, p);
    if (typeof reply === 'function') reply(meta);
  });
}
io.on('connection',socket=>onConnection(socket));
const {GUEST_HOST,GUEST_PORT,GUEST_INVITE}=process.env;
if(GUEST_HOST)await serveGuests(root,GUEST_HOST,Number(GUEST_PORT),GUEST_INVITE,socket=>onConnection(socket,true),process.env.GUEST_MODE,characterList);
const port=Number(process.env.PORT||defaultGamePort);
const listenHost=process.env.HOST||'0.0.0.0';
http.listen(port,listenHost,()=>console.log(`Game server http://${listenHost}:${http.address().port}`));