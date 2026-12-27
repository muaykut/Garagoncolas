import * as T from 'three';
import {config} from './life-config.js';
import {terrainHeight,noise2,trailZ} from './world-geometry.js';

const centers=config.pastures.map(p=>new T.Vector2(p.x/20-30,p.y/20-18));
const span=32,N=1024;
function random(seed){
 return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
}

// Green holds moisture, red the split hoof depressions. Keep the field
// continuous across terrain tile boundaries. The outer two metres are clear.
export function pastureMask(){
 const data=new Uint8Array(N*N*4),rand=random(917);
 function oval(x,z,a,b,angle,channel,strength){
  const s=Math.sin(angle),c=Math.cos(angle),r=Math.ceil(Math.max(a,b)*N/span);
  const X=Math.round((x/span+.5)*N),Y=Math.round((z/span+.5)*N);
  for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
   if(X+i<0||X+i>=N||Y+j<0||Y+j>=N)continue;
   const d=((i*c-j*s)*span/N/a)**2+((j*c+i*s)*span/N/b)**2;
   if(d>=1)continue;
   const k=4*((Y+j)*N+X+i)+channel;
   data[k]=Math.max(data[k],Math.round(255*strength*Math.min(1,(1-d)*(channel===0?2.6:1.14))));
  }
 }
 for(let track=0;track<7;track++){
  const angle=track*2.4,s=Math.sin(angle),c=Math.cos(angle),offset=rand()*13-6.5;
  for(let j=-21;j<=21;j++){
   const t=j*.57,side=offset+Math.sin(t*.48+track)*.6+(j%2===0?.115:-.115);
   const x=t*s+side*c,z=t*c-side*s;
   if(Math.hypot(x,z)>13.4)continue;
   if(rand()<.12){
    for(let m=0;m<6;m++)oval(x+rand()*.65-.32,z+rand()*.61-.3,.28+rand()*.39,.31+rand()*.49,angle,1,.62+rand()*.38);
   }
   if(rand()<.12)continue;
   oval(x,z,.25,.33,angle,1,.68);
   for(const sign of [-1,1])oval(x+sign*.054*c,z-sign*.054*s,.047,.124,angle+sign*.13,0,.94);
  }
 }
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  const i=4*(y*N+x);
  data[i+2]=Math.round(128+((data[i-4]||0)-(data[i+4]||0))*.38);
  data[i+3]=Math.round(128+((data[i-4*N]||0)-(data[i+4*N]||0))*.38);
 }
 const map=new T.DataTexture(data,N,N);
 map.generateMipmaps=true;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.needsUpdate=true;
 function wear(x,z){
  for(const p of centers){
   const a=x-p.x,b=z-p.y;
   if(a*a+b*b>=225)continue;
   const i=4*(Math.floor((a/span+.5)*N)+N*Math.floor((b/span+.5)*N));
   return Math.min(1,(data[i]+.86*data[i+1])/255);
  }
  return 0;
 }
 return {map,wear,centers};
}

function bladeMaps(anisotropy){
 const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=512;
 const ctx=canvas.getContext('2d',{willReadFrequently:true}),rand=random(343);
 for(let tile=0;tile<4;tile++){
  ctx.save();ctx.translate(tile*256,0);ctx.beginPath();ctx.rect(4,2,248,510);ctx.clip();
  for(let i=0;i<(tile===2?24:69);i++){
   const x=44+rand()*167,h=(.22+rand()*.74)*(tile===2?245:495);
   const lean=(x-128)*.43+rand()*106-53,w=1.5+rand()*4;
   const tip=x+lean,top=512-h,bend=rand()*61-30;
   const tone=rand()*28;
   const fill=ctx.createLinearGradient(x,512,tip,top);
   fill.addColorStop(0,'#202819');fill.addColorStop(.55,'rgb('+(62+tone)+','+(83+tone)+','+(43+tone*.7)+')');
   fill.addColorStop(1,tile===3&&i%3===0?'#b5a76d':'#99a66c');
   ctx.fillStyle=fill;
   ctx.beginPath();ctx.moveTo(x-w,512);ctx.quadraticCurveTo(x+bend,512-h*.77,tip,top);
   ctx.quadraticCurveTo(x+bend+w,512-h*.72,x+w,512);ctx.fill();
   ctx.strokeStyle='#dee3a448';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(x,512);
   ctx.quadraticCurveTo(x+bend+w*.5,512-h*.75,tip,top);ctx.stroke();
   if(tile===2&&i%2===0){
    ctx.save();ctx.translate(tip,top);ctx.rotate(i);
    for(let k=0;k<3;k++){
     ctx.rotate(2*Math.PI/3);ctx.fillStyle=['#526d3e','#788c4f','#657f48'][k];
     ctx.beginPath();ctx.moveTo(0,0);ctx.bezierCurveTo(-32,-22,-13,-48,0,-34);
     ctx.bezierCurveTo(14,-48,32,-22,0,0);ctx.fill();
     ctx.strokeStyle='#b4c481';ctx.beginPath();ctx.moveTo(-11,-24);ctx.lineTo(0,-15);ctx.lineTo(11,-24);ctx.stroke();
    }
    ctx.restore();
   }
   if(tile===3&&i%9===0){
    ctx.fillStyle=i%2?'#dfd6af':'#cba35c';
    for(let j=0;j<6;j++){ctx.beginPath();ctx.ellipse(tip+(j%2?4:-4),top+j*6,3,6,j%2?.6:-.6,0,Math.PI*2);ctx.fill()}
   }
  }
  ctx.restore();
 }
 const pixels=ctx.getImageData(0,0,1024,512),image=pixels.data,normal=new Uint8Array(image.length),arm=new Uint8Array(image.length);
 for(let i=0;i<image.length;i+=4){
  const y=Math.floor(i/4096)/512;
  if(y>.81)image[i+3]*=Math.max(0,1-(y-.81)*4.5);
  normal[i]=128+Math.max(-70,Math.min(70,((image[i-3]||0)-(image[i+5]||0))*.55));
  normal[i+1]=128;normal[i+2]=248;normal[i+3]=255;
  arm[i]=251-128*y**3;arm[i+1]=229+rand()*19;arm[i+3]=255;
 }
 function linear(bytes){
  const t=new T.DataTexture(bytes,1024,512);t.flipY=true;t.generateMipmaps=true;
  t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.anisotropy=anisotropy;t.needsUpdate=true;return t;
 }
 ctx.putImageData(pixels,0,0);
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=anisotropy;
 return {map,normal:linear(normal),arm:linear(arm)};
}

export function grassMaterial(time,anisotropy){
 const {map,normal,arm}=bladeMaps(Math.min(8,anisotropy));
 const mat=new T.MeshStandardMaterial({map,normalMap:normal,normalScale:new T.Vector2(.44,.33),
  roughnessMap:arm,aoMap:arm,aoMapIntensity:1,roughness:1,metalness:0,side:T.DoubleSide,
  alphaTest:.36,transparent:false,envMapIntensity:.61});
 mat.onBeforeCompile=s=>{
  s.uniforms.meadowTime=time;
  s.vertexShader='uniform float meadowTime;\n'+s.vertexShader.replace('#include <uv_vertex>',`
   #include <uv_vertex>
   vec2 site=instanceMatrix[3].xz;
   float variety=fract(sin(dot(site,vec2(19.23,57.17)))*1843.56);
   float tile=variety<.39?0.:(variety<.8?1.:(variety<.91?2.:3.));
   vMapUv.x=(tile+uv.x)*.25;
   vNormalMapUv=vMapUv;vRoughnessMapUv=vMapUv;vAoMapUv=vMapUv;
  `).replace('#include <begin_vertex>',`
   #include <begin_vertex>
   float gust=sin(meadowTime*1.57+site.x*.87+site.y*.54)+.39*sin(meadowTime*2.37+site.y*2.4);
   transformed.x+=uv.y*uv.y*.18*gust;
  `);
 };
 return mat;
}

export function grassPlacement(field,x,z,size){
 const h=terrainHeight(x,z);
 if((x>0&&Math.abs(z-trailZ(x))<1.3)||h<-.45||Math.hypot(x+12,z)<15)return null;
 const wear=field.wear(x,z),patch=noise2(x*.76,z*.76);
 const random=noise2(x*19,z*19);
 if(random<wear*.88||patch<.18&&random<.55)return null;
 const height=size*(.66+.84*patch)*(1-.87*wear);
 return {h,height,lean:.09+wear*.67,width:size*(.55+.24*patch)};
}
