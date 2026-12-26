import {trees,trader} from './life-config.js';
import * as THREE from 'three';
import {bounds} from './life-config.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {Mesh,hero} from './world-geometry.js';
import {meshArrays} from '../realm/mesh-arrays.js';

const $=id=>document.getElementById(id);
const directions=['K','KD','D','GD','G','GB','B','KB'];

class CharacterView {
 constructor(canvas){
  this.canvas=canvas;this.angle=0;this.opened=false;
  canvas.addEventListener('pointerdown',e=>{this.drag=e.clientX;canvas.setPointerCapture(e.pointerId)});
  canvas.addEventListener('pointermove',e=>{
   if(this.drag==null)return;
   this.angle+=(e.clientX-this.drag)*.012;this.drag=e.clientX;this.draw();
  });
  for(let name of ['pointerup','pointercancel','lostpointercapture'])
   canvas.addEventListener(name,()=>this.drag=null);
  if(typeof ResizeObserver!=='undefined'){
   this.observer=new ResizeObserver(()=>{if(this.opened)this.draw()});this.observer.observe(canvas);
  }
 }
 init(){
  if(this.renderer)return true;
  try{
   this.renderer=new THREE.WebGLRenderer({canvas:this.canvas,alpha:true,antialias:true,powerPreference:'low-power'});
   this.renderer.outputColorSpace=THREE.SRGBColorSpace;
   this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.1;
   this.scene=new THREE.Scene();this.camera=new THREE.PerspectiveCamera(30,1,.1,40);
   this.camera.position.set(0,1.35,5.8);this.camera.lookAt(0,1.15,0);
   this.scene.add(new THREE.HemisphereLight(0xc9dcfb,0x917258,1.37));
   for(let [color,intensity,x,y,z] of [[0xffdfae,3,3,5,4],[0xb4d5e0,2,-3,3,-3]]){
    let l=new THREE.DirectionalLight(color,intensity);l.position.set(x,y,z);this.scene.add(l);
   }
   let base=new THREE.Mesh(new THREE.CylinderGeometry(.76,.83,.13,16),
    new THREE.MeshStandardMaterial({color:0x655843,roughness:.93}));
   base.position.y=.035;this.scene.add(base);
   let rim=new THREE.Mesh(new THREE.TorusGeometry(.76,.018,5,48),
    new THREE.MeshStandardMaterial({color:0x9c8051,roughness:.65,metalness:.3}));
   rim.rotation.x=Math.PI/2;rim.position.y=.103;this.scene.add(rim);
   this.turntable=new THREE.Group();this.scene.add(this.turntable);return true;
  }catch(error){console.warn('Karakter önizlemesi açılamadı',error);return false}
 }
 show(gameScene,p){
  this.opened=true;
  if(!this.init())return;
  clearTimeout(this.wait);this.setModel(gameScene,p,0);
 }
 setModel(gameScene,p,attempt){
  if(!this.opened)return;
  let source=gameScene?.models.get('hero:local')?.obj;
  if(!source&&attempt<20){
   this.wait=setTimeout(()=>this.setModel(gameScene,p,attempt+1),150);return;
  }
  this.releaseFigure();
  this.fallback=!source;
  let figure;
  if(source){
   figure=clone(source);figure.visible=true;figure.position.set(0,0,0);figure.rotation.set(0,0,0);figure.scale.setScalar(1);
  }else{
   let m=new Mesh();hero(m,{x:600,y:360},'#b18a59',{},true);
   let g=new THREE.BufferGeometry();
   for(let [name,array] of Object.entries(meshArrays(m)))g.setAttribute(name,new THREE.BufferAttribute(array,3));
   figure=new THREE.Mesh(g,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));
  }
  figure.updateMatrixWorld(true);
  let box=new THREE.Box3().setFromObject(figure),center=box.getCenter(new THREE.Vector3());
  let scale=2.22/Math.max(.01,box.max.y-box.min.y);
  figure.scale.setScalar(scale);figure.position.set(-center.x*scale,.11-box.min.y*scale,-center.z*scale);
  this.figure=figure;this.turntable.add(figure);this.draw();
 }
 draw(){
  if(!this.opened||!this.renderer)return;
  let w=this.canvas.clientWidth,h=this.canvas.clientHeight;if(!w||!h)return;
  let ratio=Math.min(devicePixelRatio||1,1.5);
  if(w!==this.w||h!==this.h){
   this.w=w;this.h=h;this.renderer.setPixelRatio(ratio);this.renderer.setSize(w,h,false);
   this.camera.aspect=w/h;this.camera.updateProjectionMatrix();
  }
  this.turntable.rotation.y=this.angle;this.renderer.render(this.scene,this.camera);
 }
 releaseFigure(){
  if(!this.figure)return;
  this.turntable.remove(this.figure);
  if(this.fallback){
   this.figure.geometry.dispose();this.figure.material.dispose();
  }else{
   // SkeletonUtils clones skeletons but shares geometry and materials with the world.
   this.figure.traverse(node=>node.skeleton?.dispose());
  }
  this.figure=null;
 }
 close(){this.opened=false;this.drag=null;clearTimeout(this.wait)}
 dispose(){
  this.close();this.observer?.disconnect();this.releaseFigure();
  this.scene?.traverse(node=>{
   if(node.isMesh){node.geometry.dispose();node.material.dispose()}
  });
  this.renderer?.dispose();
 }
}

export class GameInterface {
 constructor(sendChat){
  this.sendChat=sendChat;this.view=new CharacterView($('characterPreview'));
  this.channel='general';this.logs={general:[],combat:[],system:[]};this.seenChat=new Set();
  this.ticks=[];
  for(let i=0;i<15;i++){let s=document.createElement('span');$('compassTape').append(s);this.ticks.push(s)}
  document.querySelectorAll('[data-chat]').forEach(b=>b.onclick=()=>{
   this.channel=b.dataset.chat;
   document.querySelectorAll('[data-chat]').forEach(x=>{
    x.classList.toggle('active',x===b);x.setAttribute('aria-selected',String(x===b));
   });
   $('chatInput').placeholder=this.channel==='general'?'Mesaj yaz…':'Bu kayıt salt okunur';
   $('chatInput').disabled=this.channel!=='general';$('chatForm').querySelector('button').disabled=this.channel!=='general';
   this.renderChat();
  });
  $('chatForm').onsubmit=async e=>{
   e.preventDefault();let input=$('chatInput'),text=input.value.trim();
   if(!text||this.channel!=='general')return;
   try{await this.sendChat(text);input.value=''}
   catch(error){this.add('system','Sistem',error.message)}
  };
  $('chatInput').addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();e.target.blur()}});
  this.reset();
 }
 reset(){
  this.id=null;this.lastCombat='';this.lastLoot='';
  this.seenChat.clear();this.logs={general:[],combat:[],system:[]};
  this.add('general','Sistem','Genel sohbete bağlandın.');
  this.add('system','Sistem','Maceran hazır.');
  this.view.close();
 }
 add(channel,name,text,at=Date.now()){
  let list=this.logs[channel];list.push({name,text,at});if(list.length>60)list.shift();
  if(channel===this.channel)this.renderChat();
 }
 renderChat(){
  let log=$('chatLog');log.replaceChildren();
  for(let entry of this.logs[this.channel]){
   let line=document.createElement('div'),time=document.createElement('time'),name=document.createElement('b');
   line.className='chat-line';time.textContent=new Date(entry.at).toLocaleTimeString('tr-TR',{hour:'2-digit',minute:'2-digit'});
   name.textContent=entry.name+' · ';line.append(time,name,document.createTextNode(entry.text));log.append(line);
  }
  log.scrollTop=log.scrollHeight;
 }
 receiveChat(message){
  if(this.seenChat.has(message.id))return;
  this.seenChat.add(message.id);if(this.seenChat.size>150)this.seenChat.delete(this.seenChat.values().next().value);
  this.add('general',message.name,message.text,message.at);
 }
 compass(yaw){
  let heading=((-(yaw||0)*180/Math.PI)%360+360)%360;
  if(Math.floor(heading)===this.lastHeading)return;
  this.lastHeading=Math.floor(heading);
  let base=Math.floor(heading/15)*15,remainder=heading-base;
  for(let i=0;i<this.ticks.length;i++){
   const el=this.ticks[i];
   let step=i-7,degree=(base+step*15+720)%360,major=degree%45===0;
   el.textContent=major?directions[degree/45]:String(degree);
   el.className=major?'major':'';el.style.left=(50+(step*15-remainder)/180*100)+'%';
  }
 }
 update(data){
  let p=data.me;if(!p)return;
  if(this.id!==p.id){this.reset();this.id=p.id;this.lastLoot=p.lootNotice?.id||''}
  if(p.lootNotice&&p.lootNotice.id!==this.lastLoot){
   this.lastLoot=p.lootNotice.id;
   this.add('combat','Savaş','Ork yenildi. +'+p.lootNotice.gold+' altın.');
  }
  if(p.damageEvent&&p.damageEvent.start!==this.lastCombat){
   this.lastCombat=p.damageEvent.start;this.add('combat','Savaş',p.damageEvent.amount+' hasar aldın.');
  }
  for(let msg of data.chat||[])this.receiveChat(msg);
 }
 showCharacter(scene,p){this.view.show(scene,p)}
 closeCharacter(){this.view.close()}
 dispose(){this.view.dispose()}
 miniBase(){
  if(this.mapBase)return this.mapBase;
  let c=document.createElement('canvas');c.width=bounds.width/10;c.height=bounds.height/10;
  let ctx=c.getContext('2d'),im=ctx.createImageData(c.width,c.height);
  for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){
   let i=(y*c.width+x)*4,n=Math.sin(x*.12+Math.cos(y*.09)*3)*.42+
    Math.cos(y*.19+x*.05)*.29+Math.sin(x*.43-y*.31)*.15;
   let grain=((x*71+y*131+x*y*3)%17-8)*.42,water=y<13+Math.sin(x*.13)*2;
   let color=water?[61,91,93]:[75+n*19,91+n*20,62+n*15];
   for(let k=0;k<3;k++)im.data[i+k]=color[k]+grain;im.data[i+3]=255;
  }
  ctx.putImageData(im,0,0);ctx.save();ctx.scale(.1,.1);
  ctx.strokeStyle='#a8a17b60';ctx.lineWidth=2;
  for(let j=0;j<32;j++){
   ctx.beginPath();for(let x=0;x<=bounds.width;x+=55){
    let y=j*92+Math.sin(x*.008+j*.7)*32+Math.cos(x*.003+j)*44;
    if(x===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
   }ctx.stroke();
  }
  ctx.strokeStyle='#a1946b';ctx.lineWidth=23;ctx.lineCap='round';ctx.beginPath();
  ctx.moveTo(360,360);ctx.bezierCurveTo(640,340,900,520,1400,570);ctx.stroke();
  ctx.fillStyle='#8b8061';ctx.strokeStyle='#c3ad7b';ctx.lineWidth=12;ctx.beginPath();
  for(let i=0;i<8;i++){let a=i*Math.PI/4,x=360+310*Math.cos(a),y=360+310*Math.sin(a);if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y)}
  ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();ctx.strokeStyle='#edce84';ctx.lineWidth=1;
  ctx.strokeRect(2,2,c.width-4,c.height-4);return this.mapBase=c;
 }
 drawMini(data,yaw){
  if(!data?.me)return;
  let c=$('minimap'),ctx=c.getContext('2d'),size=c.width,p=data.me,range=1050,base=this.miniBase();
  ctx.clearRect(0,0,size,size);ctx.fillStyle='#45563f';ctx.fillRect(0,0,size,size);
  let sx=base.width/bounds.width,sy=base.height/bounds.height;
  ctx.drawImage(base,(p.x-range/2)*sx,(p.y-range/2)*sy,range*sx,range*sy,0,0,size,size);
  let at=(x,y)=>[size/2+(x-p.x)/range*size,size/2+(y-p.y)/range*size];
  ctx.fillStyle='#4ffff0';
  for(const t of trees)if(!p.life?.cut?.includes(t.id)){
   const [x,y]=at(t.x,t.y);ctx.beginPath();ctx.moveTo(x,y-4);ctx.lineTo(x-3,y+2);ctx.lineTo(x+3,y+2);ctx.fill();
  }
  for(let m of data.mobs||[]){
   let [x,y]=at(m.x,m.y);if(x<0||y<0||x>size||y>size)continue;
   ctx.fillStyle=m.kind==='lamb'?'#fff4bc':'#d27d60';ctx.beginPath();ctx.arc(x,y,3,0,Math.PI*2);ctx.fill();
  }
  for(let [x,y] of [[390,330],[325,430],[trader.x,trader.y]]){
   let [a,b]=at(x,y);ctx.save();ctx.translate(a,b);ctx.rotate(Math.PI/4);ctx.fillStyle='#e5c587';ctx.fillRect(-3,-3,6,6);ctx.restore();
  }
  ctx.save();ctx.translate(size/2,size/2);ctx.rotate(-(yaw||0));ctx.fillStyle='#91bfd0';ctx.strokeStyle='#e5e2c8';ctx.lineWidth=2;
  ctx.beginPath();ctx.moveTo(0,-12);ctx.lineTo(8,8);ctx.lineTo(0,4);ctx.lineTo(-8,8);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
 }
}
