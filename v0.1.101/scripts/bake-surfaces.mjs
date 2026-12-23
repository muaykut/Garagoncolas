// Reproducible seamless texture array. R = albedo modulation, GB = slope,
// A = weathering mask (coverage for botanical cutouts). No runtime baking.
import {writeFileSync} from 'node:fs';
const N=256, layers=15, pixels=N*N, out=Buffer.alloc(pixels*layers*4);
let seed=737;
const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const frac=x=>x-Math.floor(x), sat=x=>Math.max(0,Math.min(1,x));
const smooth=x=>(x=sat(x),x*x*(3-2*x)), mix=(a,b,t)=>a+(b-a)*t;
const lut=Float32Array.from({length:pixels},()=>rnd());
function noise(u,v,n,m=n){
 let x=frac(u)*n,y=frac(v)*m,i=Math.floor(x),j=Math.floor(y);
 let a=smooth(x-i),b=smooth(y-j),k=i+1===n?0:i+1,l=j+1===m?0:j+1;
 return mix(mix(lut[j*N+i],lut[j*N+k],a),mix(lut[l*N+i],lut[l*N+k],a),b);
}
function fb(u,v){
 return .39*noise(u,v,4)+.24*noise(u,v,8)+.16*noise(u,v,16)+.11*noise(u,v,32)+.065*noise(u,v,64)+.035*noise(u,v,128);
}
function tile(layer,fn,strength){
 let height=new Float32Array(pixels);
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  let u=x/N,v=y/N,i=x+y*N,p=(layer*pixels+i)*4;
  let cloud=fb(u,v),grain=noise(u,v,83)*.5+rnd()*.5-.5;
  let [tone,h,mask=0]=fn(u,v,cloud,grain);
  out[p]=Math.round(sat(tone*.5)*255);height[i]=h;out[p+3]=Math.round(sat(mask)*255);
 }
 const at=(x,y)=>height[(x&255)+(y&255)*N];
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  let p=(layer*pixels+x+y*N)*4;
  out[p+1]=Math.round(255*sat(.5+strength*(at(x-1,y)-at(x+1,y))));
  out[p+2]=Math.round(255*sat(.5+strength*(at(x,y-1)-at(x,y+1))));
 }
}
function masonry(id,cols,rows){
 tile(id,(u,v,f,g)=>{
  let Y=(v+.023*(fb(u+.5,v)-.5)+.002*g)*rows;
  let j=(Math.floor(Y)+rows)%rows,X=(u+.032*(f-.5)+.002*g)*cols+j*.5;
  let i=(Math.floor(X)+cols)%cols,stone=lut[j*N+i];
  let a=Math.abs(frac(X)-.5)*2,b=Math.abs(frac(Y)-.5)*2;
  let bevel=smooth((1-Math.pow(a**7+b**7,1/7)-.028)/.158);
  let stain=noise(u+.3,v,7),moss=sat((stain+.75*(1-bevel)+.28*g-.67)*1.5);
  let tone=.41+bevel*(.24+.6*stone)+.65*(f-.5)+g*.46;
  return [tone,bevel*.37+f*.56+g*.135+stone*.12,id===8?moss:moss*.45];
 },.73);
}
tile(0,(u,v,f,g)=>[.45+f+g*.25,f+g*.1,f],.35);
tile(1,(u,v,f,g)=>[.36+1.15*f+g*.68,f+g*.24,noise(u,v,6)],.38);
masonry(2,5,9);
tile(3,(u,v,f,g)=>{
 let w=u+.05*noise(u,v,6,3)+.009*noise(u,v,21,6);
 let fibre=noise(w,v,94,4),board=frac(u*9),edge=smooth(Math.min(board,1-board)*19);
 let a=f*.4+fibre*.38+noise(w,v,39,5)*.55+g*.21;
 return [(.26+a)*(.58+.42*edge),a*.42+edge*.18,f];
},.58);
tile(4,(u,v,f,g)=>{
 let row=Math.floor(v*10),t=frac(v*10),s=frac(u*9+.5*row);
 let roll=.5-.5*Math.cos(s*6.28318),lip=smooth(t*15),vignette=.65+.5*lut[row*N+Math.floor(s+u*9)];
 return [(.55+.52*roll+.38*t+g*.24)*vignette*(.51+.49*lip),roll*.38+t*.22+lip*.24+f*.18+g*.035,f];
},.88);
tile(5,(u,v,f,g)=>[.22+1.28*f+g*.7,f+g*.17,noise(u,v,18)],.5);
tile(6,(u,v,f,g)=>[.68+.57*f+.24*g,f*.29+.05*g,f],.4);
tile(7,(u,v,f,g)=>[.84+.34*f,f*.1,0],.1);
masonry(8,7,10);
tile(9,(u,v,f,g)=>[.55+f*.86+g*.33,f*.8+g*.18,f],.48);
// Rasterise overlapping twigs and individual leaves into three cutout sheets.
function stroke(id,x,y,X,Y,r,s,value){
 let dx=X-x,dy=Y-y,d=dx*dx+dy*dy||1,R=Math.max(r,s)+1;
 for(let j=Math.max(0,Math.floor(Math.min(y,Y)-R));j<=Math.min(255,Math.max(y,Y)+R);j++)
 for(let i=Math.max(0,Math.floor(Math.min(x,X)-R));i<=Math.min(255,Math.max(x,X)+R);i++){
  let t=sat(((i-x)*dx+(j-y)*dy)/d),a=sat(mix(r,s,t)+.5-Math.hypot(i-x-t*dx,j-y-t*dy));
  if(!a)continue;
  let p=(id*pixels+j*N+i)*4;
  out[p]=Math.min(255,value*(.88+.24*t));out[p+1]=out[p+2]=128;out[p+3]=Math.max(out[p+3],a*255);
 }
}
for(let n=0;n<210;n++){
 let x=rnd()*236+10,y=rnd()*236+10;
 if(Math.hypot(x-128,y-128)>116)continue;
 let a=rnd()*6.28,dx=Math.cos(a),dy=Math.sin(a);
 stroke(10,x,y,x+dx*29,y+dy*29,2,1,72);
 for(let j=0;j<10;j++){
  let t=rnd()*27,b=a+(j%2?1:-1)*(.4+rnd()),X=x+t*dx,Y=y+t*dy;
  stroke(10,X,Y,X+Math.cos(b)*15,Y+Math.sin(b)*15,4+rnd()*2,.4,75+rnd()*93+y*.12);
 }
}
stroke(11,128,0,128,250,5,.6,88);
for(let n=0;n<52;n++){
 let y=5+n*4.4,side=n%2?1:-1,dx=side*(.54+rnd()*.46)*(112-y*.41),dy=18+rnd()*35;
 stroke(11,128,y,128+dx,y+dy,2,.3,98);
 for(let j=0;j<48;j++){
  let t=rnd(),x=128+dx*t,Y=y+dy*t;
  stroke(11,x,Y,x+side*(5+rnd()*15),Y-10+rnd()*29,1.8,.25,65+rnd()*87+y*.11);
 }
}
for(let j=0;j<100;j++){
 let x=40+rnd()*176,h=35+rnd()*195,dx=(rnd()-.5)*74,shade=72+rnd()*82;
 stroke(12,x,0,x+dx*.3,h*.63,3,1.8,shade*.7);
 stroke(12,x+dx*.3,h*.63,x+dx,h,1.9,.12,shade*1.15);
}
tile(13,(u,v,f,g)=>{
 let weave=.06*Math.sin(2*Math.PI*72*u)*Math.sin(2*Math.PI*72*v);
 return [.58+f*.72+weave+g*.22,f*.43+weave+g*.07,f];
},.55);
tile(14,(u,v,f,g)=>[.48+.95*f+g*.26,f*.78+g*.1,f],.6);
writeFileSync(new URL('../assets/surfaces.bin',import.meta.url),out);
