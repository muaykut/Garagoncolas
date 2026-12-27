import {keyLabel} from './keybinds.js';
import './abilities.css';
const slots=[['skill','Q',15,4],['support','E',10,5],['ultimate','R',15,4]];
let shown='';
export function updateAbilities(player,names,now){
 const cast=player.lastCast,ranger=player.cls==='ranger';
 const tips={Q:'Yay ile güçlü atış',E:'Hareket yönünde 6 m atıl · Tuş yoksa ileri',R:'Yan el bıçağıyla 3 m içinde ağır darbe'};
 slots.forEach(([id,key,cost,total],i)=>{
  const binding=keyLabel(key.toLowerCase()),el=document.getElementById(id),name=names[i],label=el.querySelector('small');
  let status=el.querySelector('.recast');
  if(!status){
   el.classList.add('spell');
   status=document.createElement('span');status.className='recast';el.append(status);
  }
  const left=Math.max(0,((key==='E'?player.supportReady:ranger&&key==='R'?player.bladeReady:player.skillReady)||0)-now);
  const message=left?(Math.ceil(left/100)/10).toFixed(1).replace('.',',')+' sn':player.mana<cost?'Mana yok':'Hazır';
  if(label.textContent!==name)label.textContent=name;
  if(status.textContent!==message)status.textContent=message;
  const title=(ranger?tips[key]+' · ':'')+binding+' · '+name+' · '+cost+' mana · '+total+' sn'+(ranger||key==='E'?'':' · '+keyLabel('q')+' ve '+keyLabel('r')+' ortak');
  if(el.title!==title)el.title=title;
  el.classList.toggle('waiting',left>0);
  el.classList.toggle('low',!left&&player.mana<cost);
  const fill=100-Math.min(100,left/(total*10))+'%';
  if(el.style.getPropertyValue('--fill')!==fill)el.style.setProperty('--fill',fill);
  if(cast?.key===key&&now-cast.at<1800&&shown!==player.id+':'+cast.at){
   shown=player.id+':'+cast.at;
   const note=document.getElementById('castFeedback');
   note.textContent=binding+'   ·   '+name+'   —   '+(ranger||key==='E'?binding:keyLabel('q')+' + '+keyLabel('r'))+'  '+total+' sn';
   note.getAnimations().forEach(a=>a.cancel());
   note.animate([{opacity:1},{opacity:1,offset:.79},{opacity:0}],{duration:2000});
   el.animate([{boxShadow:'0 0 18px #ffd175, inset 0 0 22px #e7b158'},{boxShadow:'none'}],750);
  }
 });
}
