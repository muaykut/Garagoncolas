const groups=[
 ['Hareket',[
 ['w','İleri','w'],['s','Geri','s'],['a','Sol','a'],['d','Sağ','d'],
 ['shift','Koş (basılı tut)','shift'],['control','Kaçınma','shift'],['jump','Zıpla · Omuz',' '],['c','Çömel','c']]],
 ['Savaş',[
 ['attack','Saldır','mouse0'],['knife','Bıçak','mouse2'],
 ['q','Güçlü atış','q'],['e','Çevik Atılma','e'],['r','Hançer','r']]],
 ['Etkileşim',[
 ['g','Etkileşim / Ganimet','g'],['butcher','Kasaplık','e'],['chop','Ağaç kes / Kaz','e'],['j','Olta at / çek',' '],
 ['t','Depo','t'],['1','Can iksiri','1'],['2','Mana iksiri','2'],['3','Pirzola','3']]],
 ['Kamera ve menüler',[
 ['x','İmleç','x'],['v','Kamera modu','v'],['i','Ekipman ve envanter','i'],
 ['l','Geliştirme ve yaşam','l'],['f','Üretim / ekipman işlemi','f'],['m','Harita','m']]]
];
const rows=groups.flatMap(([,items])=>items);
export const defaults=Object.fromEntries(rows.map(([id,,key])=>[id,key]));
const labels=Object.fromEntries(rows.map(([id,label])=>[id,label]));
const storage='garagoncolas.keybinds.v3';
const names={' ':'Boşluk',control:'Ctrl',shift:'Shift',mouse0:'Sol tık',mouse2:'Sağ tık'};
const reserved=new Set(['tab','b','escape','enter','arrowup','arrowdown','arrowleft','arrowright','meta','capslock','altgraph']);
export function physical(event){
 const code=event.code||'';
 if(/^Key[A-Z]$/.test(code))return code.slice(3).toLowerCase();
 if(/^Digit[0-9]$/.test(code))return code.slice(5);
 if(code==='Space')return ' ';
 return (event.key||'').toLowerCase().replace(/[ıİ]/g,'i').replace('i̇','i');
}
export function conflict(values,id,key){
 if(key==='control')return 'Ctrl tarayıcı kısayollarıyla çakışıyor. Başka bir tuş seç.';
 if(reserved.has(key)||!(Object.hasOwn(names,key)||/^[a-z0-9çşğüö.,+\-]$/.test(key)))return 'Bu tuş ayrılmış veya desteklenmiyor.';
 if(key.startsWith('mouse')&&defaults[id]!==key)return 'Sol tık saldırı, sağ tık bıçak için ayrılmıştır.';
 for(const [other,label] of rows){
  if(other===id||values[other]!==key)continue;
  if(defaults[id]===key&&defaults[other]===key)continue;
  return 'Bu tuş “'+label+'” için kullanılıyor.';
 }
 return '';
}
export function restore(saved){
 if(!saved||typeof saved!=='object')return {...defaults};
 const result={},used=new Set();
 // Keep valid custom keys first, including swaps. M supersedes legacy map shortcuts.
 const ids=Object.keys(defaults);
 const legacy='k' in saved||'isoHit' in saved;
 for(const id of ['m',...ids.filter(id=>id!=='m').sort((a,b)=>Number(saved[a]===defaults[a])-Number(saved[b]===defaults[b]))]){
  const key=id==='m'&&legacy?'m':saved[id];
  if(typeof key!=='string'||conflict(result,id,key))continue;
  result[id]=key;used.add(key);
 }
 for(const [id,key] of Object.entries(defaults)){
  if(result[id]||conflict(result,id,key))continue;
  result[id]=key;used.add(key);
 }
 for(const id of Object.keys(defaults)){
  if(result[id])continue;
  const key=Array.from('abcdefghijklmnopqrstuvwxyz0123456789').find(k=>!used.has(k)&&!conflict({},id,k));
  result[id]=key;used.add(key);
 }
 return result;
}
export function migrateBindings(saved){
 if(saved?.control==='z' && (saved.shift??'shift')==='shift')return restore({...saved,control:'shift'});
 return restore(saved);
}
let bindings={...defaults};
if(typeof window!=='undefined'){
 try{
  const raw=localStorage.getItem(storage);
  const v2=raw?null:localStorage.getItem('garagoncolas.keybinds.v2');
  const previous=raw||v2?null:localStorage.getItem('garagoncolas.keybinds.v1');
  if(v2){
   bindings=migrateBindings(JSON.parse(v2));
   localStorage.setItem(storage,JSON.stringify(bindings));
  }
  if(previous){
   bindings=migrateBindings({...JSON.parse(previous),butcher:'e',chop:'e',j:' '});
   localStorage.setItem(storage,JSON.stringify(bindings));
  }
  if(raw){
   bindings=restore(JSON.parse(raw));
   if(JSON.stringify(bindings)!==raw)localStorage.setItem(storage,JSON.stringify(bindings));
  }
 }catch{}
}
export const keyLabel=id=>names[bindings[id]]||bindings[id]?.toUpperCase()||id;
export const bound=(id,key)=>bindings[id]===key;
export function actionFor(key,life,canFish=false){
 if(bound('chop',key)&&life?.mine)return 'mine';
 if(bound('chop',key)&&life?.tree)return 'chop';
 if(bound('butcher',key)&&life?.corpse)return 'butcher';
 if(bound('j',key)&&(life?.cast||canFish))return 'j';
 return rows.find(([id])=>bindings[id]===key)?.[0];
}
export function setupBindings(changed){
 const list=document.getElementById('bindingList'),status=document.getElementById('bindingStatus');
 const buttons=new Map();
 let pending=null;
 function refresh(){
  for(const [id,button] of buttons){
   button.textContent=pending===id?'Yeni tuşa bas...':keyLabel(id)+(id==='control'&&bindings.control===bindings.shift?' ×2':'');
   button.setAttribute('aria-pressed',String(pending===id));
  }
 }
 function cancel(){pending=null;status.textContent='';refresh()}
 function commit(values,message){
  bindings=values;cancel();
  try{localStorage.setItem(storage,JSON.stringify(values));status.textContent=message}
  catch{status.textContent='Değişiklik yalnızca bu oturumda geçerli.'}
  changed();
 }
 function assign(key){
  const error=conflict(bindings,pending,key);
  if(error){status.textContent=error;return}
  const id=pending;
  commit({...bindings,[id]:key},labels[id]+' güncellendi.');
 }
 for(const [title,items] of groups){
  const section=document.createElement('section'),h=document.createElement('h3');
  h.textContent=title;section.append(h);
  for(const [id,label] of items){
   const row=document.createElement('div'),button=document.createElement('button');
   row.className='bindRow';row.textContent=label;button.type='button';
   button.dataset.bind=id;button.setAttribute('aria-label',label+' tuşunu değiştir');
   button.onclick=()=>{
    if(pending===id){cancel();return}
    pending=id;refresh();status.textContent='Yeni tuşa bas... Esc ile iptal et.';
   };
   buttons.set(id,button);row.append(button);section.append(row);
  }
  list.append(section);
 }
 document.getElementById('resetBindings').onclick=()=>commit({...defaults},'Varsayılan tuşlar geri yüklendi.');
 window.addEventListener('keydown',event=>{
  if(!pending)return;
  event.preventDefault();event.stopImmediatePropagation();
  if(event.repeat||event.isComposing)return;
  if(event.key==='Escape')cancel();else assign(physical(event));
 },true);
 window.addEventListener('pointerdown',event=>{
  if(!pending||![0,2].includes(event.button))return;
  if(event.target.closest('button,input,select')&&event.target!==buttons.get(pending))return;
  event.preventDefault();event.stopImmediatePropagation();
  const button=buttons.get(pending);
  if(event.button===0&&event.target===button){
   button.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation()},{once:true,capture:true});
  }
  assign('mouse'+event.button);
 },true);
 document.getElementById('options').oncontextmenu=e=>e.preventDefault();
 window.addEventListener('blur',cancel);
 refresh();
 return {cancel,get waiting(){return !!pending}};
}