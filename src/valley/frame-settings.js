import {performanceConfig} from './frame-budget.js';

const storageKey='saim-frame-settings-v1';
export function fpsLimit(raw,previous=0){
 if(raw==null||String(raw).trim()==='')return 0;
 const value=Number(raw);
 if(!Number.isFinite(value))return previous;
 if(value===0)return 0;
 return Math.max(15,Math.min(1000,Math.round(value)));
}
export function readFrames(){
 try{
  const saved=JSON.parse(localStorage.getItem(storageKey));
  if(typeof saved?.vsync==='boolean'&&Number.isFinite(saved.fps)){
   return {vsync:saved.vsync,fps:fpsLimit(saved.fps)};
  }
 }catch{}
 return {vsync:performanceConfig.vsync,fps:performanceConfig.fps};
}
export function setupFrames(editor,changed){
 const settings=readFrames();
 const panel=document.getElementById('frameSettings');
 const toggle=document.getElementById('vsync');
 const input=document.getElementById('fpsLimit');
 const presets=panel.querySelectorAll('[data-fps]');
 const status=document.getElementById('frameStatus');
 function display(){
  toggle.setAttribute('aria-checked',String(settings.vsync));
  toggle.textContent=settings.vsync?'Açık':'Kapalı';
  input.value=String(settings.fps);
  for(const button of presets)button.setAttribute('aria-pressed',String(+button.dataset.fps===settings.fps));
  status.textContent=settings.fps?settings.fps+' kare/sn':'Sınırsız';
 }
 function commit(vsync,fps,force=false){
  const modified=vsync!==settings.vsync||fps!==settings.fps;
  settings.vsync=vsync;settings.fps=fps;
  display();
  if(!modified&&!force)return;
  try{localStorage.setItem(storageKey,JSON.stringify(settings))}
  catch{status.textContent+=' · Yalnız bu oturumda'}
  changed();
 }
 function apply(){
  commit(settings.vsync,input.validity.badInput?settings.fps:fpsLimit(input.value,settings.fps));
 }
 panel.addEventListener('focusin',()=>{if(editor.waiting)editor.cancel()});
 input.addEventListener('change',apply);
 input.addEventListener('blur',apply);
 input.addEventListener('keydown',e=>{
  if(e.isComposing)return;
  if(e.key==='Enter'||e.key==='Escape'){
   e.preventDefault();e.stopPropagation();
   if(e.key==='Escape')input.value=String(settings.fps);
   input.blur();
  }
 });
 toggle.onclick=()=>commit(!settings.vsync,settings.fps);
 for(const button of presets)button.onclick=()=>commit(settings.vsync,+button.dataset.fps);
 document.getElementById('resetBindings').addEventListener('click',()=>{
  commit(performanceConfig.vsync,performanceConfig.fps,true);
 });
 display();
 return settings;
}