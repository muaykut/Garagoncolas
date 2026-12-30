import * as T from 'three';
import {mount} from './grip.js';

let prototype;
function surface(wood){
 const size=512,N=size*size;
 let seed=wood?781:897;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const pixels=()=>new Uint8Array(N*4);
 const color=pixels(),relief=pixels(),rough=pixels();
 const grid=Float32Array.from({length:65536},rand);
 const sample=(x,y)=>grid[(x&255)+((y&255)<<8)];
 function noise(x,y){
  const a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b;
  return (sample(a,b)*(1-u)+sample(a+1,b)*u)*(1-v)+(sample(a,b+1)*(1-u)+sample(a+1,b+1)*u)*v;
 }
 function write(array,i,v,g=v,b=v){
  array[i]=v;array[i+1]=g;array[i+2]=b;array[i+3]=255;
 }
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=4*(x+y*size),grain=rand()-.5;
  if(wood){
   const u=x+8*Math.sin(y*.016+x*.031)+11*noise(x/48,y/99);
   const fiber=noise(u*.85,y/37),ring=Math.pow(.5+.5*Math.cos(u*.39+noise(u/19,y/130)*4),5);
   const v=71+fiber*39-24*ring+grain*11+12*noise(u/30,y/88);
   write(color,i,v,v*.635,v*.36);
   write(relief,i,110+49*fiber-31*ring+grain*15);
   write(rough,i,220+fiber*24);
  }else{
   const scale=.52*noise(x/38,y/38)+.31*noise(x/11,y/11)+.17*noise(x/4,y/4);
   const pit=Math.max(0,.37-scale)*155;
   const v=70+scale*104+grain*21-pit;
   write(color,i,v,v+4,v+7);
   write(relief,i,87+scale*73+grain*18-pit);
   write(rough,i,187-scale*80+pit+grain*22);
  }
 }
 for(let n=0;n<(wood?480:230);n++){
  const x=rand()*size,y=rand()*size,len=3+rand()*(wood?110:42);
  const angle=wood?1.57+(rand()-.5)*.16:rand()*3.14;
  for(let t=0;t<len;t++){
   const i=4*((Math.floor(x+t*Math.cos(angle))&511)+512*(Math.floor(y+t*Math.sin(angle))&511));
   const v=(wood?52:n%3?79:171)+rand()*23;
   write(color,i,v,wood?v*.62:v,wood?v*.36:v);
   write(relief,i,75);write(rough,i,wood?235:113);
  }
 }
 function texture(data,srgb=false){
  const map=new T.DataTexture(data,size,size);
  map.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;
  map.magFilter=T.LinearFilter;map.anisotropy=4;map.needsUpdate=true;
  return map;
 }
 return new T.MeshStandardMaterial({map:texture(color,true),roughnessMap:texture(rough),
  bumpMap:texture(relief),bumpScale:wood?.0012:.0018,metalness:wood?0:.76,
  roughness:1,envMapIntensity:wood?.46:.88});
}

// Ring profiles share the same local frame as the grip solver and chip emitter.
function build(){
 const group=new T.Group(),wood=surface(true),steel=surface(false);
 const edge=steel.clone();edge.color.setScalar(1.78);edge.roughness=.61;edge.bumpScale=.00038;
 const iron=steel.clone();iron.color.setScalar(.48);iron.roughness=1.13;
 function mesh(name,geo,material){
  const part=new T.Mesh(geo,material);part.name=name;
  part.castShadow=part.receiveShadow=true;group.add(part);return part;
 }
 function handle(name,rows,material){
  const verts=[],uv=[],indices=[],steps=24;
  rows.forEach(([y,rx,rz,z],r)=>{
   for(let j=0;j<=steps;j++){
    const u=j/steps,a=u*2*Math.PI,k=verts.length/3;
    verts.push(rx*Math.sin(a),y,z+rz*Math.cos(a));uv.push(u,(y+.31)*1.05);
    if(r&&j)indices.push(k-steps-2,k-steps-1,k,k-steps-2,k,k-1);
   }
  });
  mesh(name,geometry(verts,uv,indices),material);
 }
 function geometry(v,uv,index){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(v,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(index);g.computeVertexNormals();return g;
 }
 handle('Ash haft',[
  [-.305,0,0,-.012],[-.304,.023,.034,-.012],[-.294,.029,.041,-.011],
  [-.275,.028,.039,-.008],[-.24,.022,.029,-.002],[-.206,.021,.028,0],
  [-.12,.022,.027,0],[0,.023,.029,0],[.09,.022,.028,.002],
  [.24,.022,.029,.012],[.36,.024,.031,.01],[.47,.025,.033,0],
  [.63,.026,.033,0],[.639,.024,.032,0],[.64,0,0,0]],wood);
 handle('Forged ferrule',[[.44,.024,.032,.003],[.445,.029,.037,.003],
  [.453,.03,.038,.003],[.459,.029,.037,.002],[.496,.032,.04,0],[.51,.034,.042,0]],iron);
 const wedge=mesh('Steel wedge',new T.BoxGeometry(.009,.008,.053),edge);
 wedge.position.set(0,.64,0);
 // z, half thickness, heel, toe, curvature across the cutting edge
 const rings=[
  [-.087,.033,-.043,.045,0],[-.081,.04,-.049,.051,0],[-.044,.041,-.052,.052,0],
  [0,.044,-.06,.057,0],[.046,.041,-.058,.057,0],[.083,.029,-.044,.055,0],
  [.119,.023,-.049,.057,.002],[.157,.017,-.071,.062,.005],
  [.194,.012,-.104,.072,.009],[.218,.007,-.117,.079,.014],
  [.235,.002,-.122,.084,.018],[.24,.00045,-.123,.085,.019]
 ];
 const vertices=[],uv=[],index=[],steps=20;
 let bevel=0;
 rings.forEach(([z,width,low,high,bow],r)=>{
  if(r===10)bevel=index.length;
  for(let j=0;j<steps;j++){
   const side=j<10?1:-1,t=(side===1?j:19-j)/9;
   const y=t<=5/9?low*(1-t*9/5):high*(t*9-5)/4,depth=z-bow*(y/(y<0?-low:high))**2;
   vertices.push(side*width*((t===0||t===1) ? .82 : 1),.57+y,depth);
   uv.push((depth+.09)*3,(y+.13)*4.5);
   if(r){
    const a=r*steps+j,b=r*steps+(j+1)%steps;
    index.push(a-steps,b-steps,b,a-steps,b,a);
   }
  }
 });
 const end=(rings.length-1)*steps;
 for(let j=1;j<steps-1;j++)index.push(end,end+j,end+j+1);
 const poll=index.length;
 for(let j=1;j<steps-1;j++)index.push(0,j+1,j);
 const blade=geometry(vertices,uv,index);
 blade.addGroup(0,bevel,0);blade.addGroup(bevel,poll-bevel,1);blade.addGroup(poll,index.length-poll,0);
 mesh('Forged head',blade,[steel,edge]);
 return group;
}
export function prepareAxe(){prototype??=build()}
export function axe(hand){
 if(!hand)return;
 prepareAxe();
 const tool=prototype.clone();mount(tool,'R');hand.add(tool);return tool;
}
let pickHead;
const picks=new WeakMap();
export function miningHead(tool,on){
 if(!tool||tool.userData.mining===on)return;
 tool.userData.mining=on;
 const blade=tool.getObjectByName('Forged head');
 if(blade)blade.visible=!on;
 if(!picks.has(tool)){
  pickHead??=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([
   new T.Vector3(0,.44,-.29),new T.Vector3(0,.55,-.14),new T.Vector3(0,.57,0),
   new T.Vector3(0,.55,.14),new T.Vector3(0,.42,.34)
  ]),16,.042,6,false),new T.MeshStandardMaterial({color:0x9ba5aa,metalness:.65,roughness:.36}));
  const head=pickHead.clone();picks.set(tool,head);tool.add(head);
 }
 picks.get(tool).visible=on;
}
