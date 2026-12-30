import * as T from 'three';


const clamp=x=>Math.max(0,Math.min(1,x));
const byte=x=>Math.max(0,Math.min(255,x));
function fade(x){
 const t=clamp(x);
 return t*t*(3-2*t);
}

// UV is anatomical: v=0 at the head, the pronotum ends at .31 and
// the scutellum tapers from u=.24..76 to the midline at v=.76.
export function halysMaps(anisotropy=4,elite=false,size=2048){
 const pixels=size*size;
 let seed=elite?91283:4603;
 function random(){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  return seed/4294967296;
 }
 const pigment=new Uint8Array(pixels*4),normal=new Uint8Array(pixels*4);
 const arm=new Uint8Array(pixels*4),height=new Uint8ClampedArray(pixels);
 // The same noise drives shell pigment, chitin relief and wax variation.
 const grain=new Float32Array(pixels);
 for(const [step,strength] of [[256,.37],[64,.28],[16,.23],[4,.12]]){
  const count=size/step+1,grid=new Float32Array(count*count);
  for(let i=0;i<grid.length;i++)grid[i]=(random()*2-1)*strength;
  for(let y=0;y<size;y++){
   const j=Math.floor(y/step)*count,t=fade((y%step)/step);
   for(let x=0;x<size;x++){
    const k=j+Math.floor(x/step),s=fade((x%step)/step);
    const a=grid[k]+(grid[k+1]-grid[k])*s;
    const b=grid[k+count]+(grid[k+count+1]-grid[k+count])*s;
    grain[y*size+x]+=a+(b-a)*t;
   }
  }
 }
 for(let y=0;y<size;y++){
  const v=y/(size-1),front=Math.abs(v-.31),width=.26*(.76-v)/.45;
  const tail=fade((v-.73)/.12);
  for(let x=0;x<size;x++){
   const i=y*size+x,k=i*4,u=x/(size-1),d=Math.abs(u-.5);
   const n=grain[i],fine=random()-.5;
   const side=.5-d,edge=side-.077+.019*n;
   const border=1-fade(edge/.012);
   const bands=v*15.8+side*1.8+n*.23+(u>.5?.06:0);
   const pale=border*fade((Math.abs(bands-Math.round(bands))-.262)*27);
   const delta=d-width;
   const shield=fade((v-.31)/.006)*(1-fade(delta/.007));
   const joint=Math.min(front,v>=.31&&v<=.76?Math.abs(delta):v>.76?d:.5,Math.abs(edge));
   const crease=1-fade(joint/.0055),ridge=1-fade(Math.abs(joint-.008)/.006);
   const line=shield*(1-fade(d/.012));
   const markings=fade((n+fine*.1-.18)*4.2);
   const glint=clamp(.68*ridge+.45*line+markings*.65);
   const shade=(1-.46*crease)*(1-.19*tail)*(1-.15*d);
   const tone=shade*(1+n*.64+fine*.12);
   const red=elite?29+24*shield+34*markings:112+13*shield+26*markings;
   const green=elite?24-6*shield:78+10*shield+12*markings;
   const blue=elite?36-10*shield:53+7*shield;
   const body=(1-border)*tone,accent=glint*(1-border)*shade;
   const rim=border*(.86+n*.32+fine*.14);
   pigment[k]=byte(body*red+accent*(elite?163:69)+rim*24+pale*(elite?212:195));
   pigment[k+1]=byte(body*green+accent*(elite?111:46)+rim*18+pale*(elite?152:181));
   pigment[k+2]=byte(body*blue+accent*(elite?26:20)+rim*17+pale*(elite?47:144));
   pigment[k+3]=255;
   height[i]=134+13*n+fine*4-50*crease+18*ridge+9*line+6*shield;
   arm[k+1]=byte((elite?137:165)+35*n+12*fine+36*crease-42*glint-17*pale);
   arm[k+3]=255;
  }
 }
 // Recessed punctures with an asymmetric copper lip. They are laid down
 // in shell space once so all four maps follow the same individual pits.
 for(let p=0;p<35500*(size/2048)**2;p++){
  const cx=7+Math.floor(random()*(size-14)),cy=7+Math.floor(random()*(size-14));
  const local=grain[cy*size+cx];
  if(random()<.18-.42*local)continue;
  const radius=1.35+random()**2*4.9,inv=1/(radius*radius);
  const span=Math.ceil(radius),depth=.45+random()*.52;
  for(let y=-span;y<=span;y++)for(let x=-span;x<=span;x++){
   const r=(x*x+.84*y*y)*inv;
   if(r>=1)continue;
   const i=(cy+y)*size+cx+x,k=i*4;
   const pit=depth*(1-fade(r/.64)),lip=(1-fade(Math.abs(r-.66)/.34))*(.56+.36*x/radius);
   height[i]+=lip*17-pit*68;
   pigment[k]=byte(pigment[k]*(1-.79*pit)+lip*(elite?104:73));
   pigment[k+1]=byte(pigment[k+1]*(1-.82*pit)+lip*51);
   pigment[k+2]=byte(pigment[k+2]*(1-.75*pit)+lip*23);
   arm[k+1]=byte(arm[k+1]+47*pit-33*lip);
  }
 }
 for(let y=0;y<size;y++){
  const up=y?size:0,down=y<size-1?size:0;
  for(let x=0;x<size;x++){
   const i=y*size+x,k=i*4;
   const l=height[i-(x?1:0)],r=height[i+(x<size-1?1:0)],a=height[i-up],b=height[i+down];
   const dx=(l-r)*.027,dy=(a-b)*.027,scale=127/Math.sqrt(1+dx*dx+dy*dy);
   normal[k]=128+dx*scale;normal[k+1]=128+dy*scale;
   normal[k+2]=128+scale;normal[k+3]=255;
   const cavity=Math.max(0,134-height[i]),curvature=Math.max(0,l+r+a+b-4*height[i]);
   arm[k]=Math.max(54,252-1.82*cavity-1.24*curvature);
  }
 }
 function texture(data,label,srgb=false){
  const map=new T.DataTexture(data,size,size,T.RGBAFormat);
  map.name=(elite?'Halys/elite/':'Halys/normal/')+label;
  map.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;
  map.flipY=false;map.generateMipmaps=true;map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.anisotropy=Math.max(1,Math.min(8,anisotropy));map.needsUpdate=true;
  return map;
 }
 const packed=texture(arm,'occlusion-roughness');
 return {map:texture(pigment,'albedo',true),normalMap:texture(normal,'normal'),roughnessMap:packed,aoMap:packed};
}
