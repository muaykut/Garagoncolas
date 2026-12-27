// Periodic value noise. All octaves close at the tile boundary.
function random(seed){
 return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
}
function field(rand){
 const lut=Float32Array.from({length:65536},rand);
 return (x,y,n,m=n)=>{
  x*=n;y*=m;
  const a=Math.floor(x),b=Math.floor(y),i=a&(n-1),j=(a+1)&(n-1),k=(b&(m-1))*256,l=((b+1)&(m-1))*256;
  let u=x-a,v=y-b;u*=u*(3-2*u);v*=v*(3-2*v);
  return (lut[k+i]*(1-u)+lut[k+j]*u)*(1-v)+(lut[l+i]*(1-u)+lut[l+j]*u)*v;
 };
}
function canvas(size){
 const c=typeof OffscreenCanvas==='function'?new OffscreenCanvas(size,size):document.createElement('canvas');
 c.width=c.height=size;
 return c.getContext('2d',{willReadFrequently:true});
}
const sat=x=>Math.max(0,Math.min(1,x));
function litter(color,relief,n,r){
 for(let i=0;i<9800;i++){
  const x=r()*n,y=r()*n,angle=r()*6.28,scale=n/2048;
  const stone=i<8050,leaf=i>=8050&&i<8370;
  const w=stone?1.3+12*r()**4:leaf?9+15*r():7+14*r(),h=w*(.41+r()*.43);
  const tint=stone?['#958677','#76665b','#625c51','#afa596','#84776a'][i%5]:['#936334','#b78a4e','#724d30','#9c723a'][i%4];
  const shape=new Path2D();
  if(stone){
   for(let j=0;j<9;j++){
    const a=j*6.283/9,k=.79+.28*r();shape.lineTo(w*k*Math.cos(a),h*k*Math.sin(a));
   }
  }else if(leaf){
   shape.moveTo(-w,0);shape.bezierCurveTo(-.5*w,-h,.42*w,-.64*h,w,0);
   shape.bezierCurveTo(.54*w,h,-.25*w,.63*h,-w,0);
  }else for(let j=0;j<8;j++){
   const a=(r()-.5)*2.6,b=w*(.5+r());
   shape.moveTo(-1.2,0);shape.quadraticCurveTo(0,-b*.49,a*b,-b);shape.lineTo(1.2,0);
  }
  shape.closePath();
  for(const dx of [0,x<n/2?n:-n])for(const dy of [0,y<n/2?n:-n]){
   if(x+dx< -80*scale||x+dx>n+80*scale||y+dy< -80*scale||y+dy>n+80*scale)continue;
   for(const c of [color,relief]){
    c.save();c.translate(x+dx,y+dy);c.rotate(angle);c.scale(scale,scale);
    const albedo=c===color;
    if(albedo){
     c.fillStyle='rgba(32,21,10,.45)';c.translate(1,1);c.fill(shape);c.translate(-1,-1);
    }
    const grad=c.createRadialGradient(0,0,0,0,0,w);
    grad.addColorStop(0,albedo?stone||leaf?tint:'#4e572e':stone?'#eee':'#999');
    grad.addColorStop(1,albedo?stone?'#514942':leaf?'#654728':'#929549':'#727272');
    c.fillStyle=grad;c.fill(shape);
    if(leaf){
     c.strokeStyle=albedo?'#c79d63':'#bbb';c.lineWidth=.85;c.beginPath();c.moveTo(-w*1.25,0);c.lineTo(w,0);
     for(let j=-3;j<3;j++){c.moveTo(j*w/5,0);c.lineTo((j+1.6)*w/5,(j%2?1:-1)*h*.4)}
     c.stroke();
    }
    c.restore();
   }
  }
 }
}
export function surface(bark,n){
 const r=random(bark?835:572),noise=field(r);
 const color=canvas(n),relief=canvas(n),map=color.createImageData(n,n),height=color.createImageData(n,n);
 const rough=color.createImageData(n,n),normal=color.createImageData(n,n);
 for(let j=0,p=0;j<n;j++)for(let i=0;i<n;i++,p+=4){
  const x=i/n,y=j/n,fine=r()-.5,patch=noise(x,y,4),grain=noise(x,y,128);
  const wet=sat(1.9*patch+.63*noise(x,y,16)+.21*grain-.77);
  let red,green,blue,h;
  if(bark){
   const u=x+.046*noise(x,y,8,4)+.013*noise(x,y,32,8)+.004*noise(x,y,128,32);
   const fissure=Math.abs(noise(u,y,32,4)-.5);
   const ridge=sat(fissure*10)*.66+noise(u,y,128,16)*.34;
   const stria=noise(u,y,256,32);
   const moss=sat((noise(x+.37,y,8,8)+.44*grain+.23*fine-.89)*5);
   h=30+116*ridge+35*stria+19*fine+24*moss;
   const split=sat((noise(u,y,8,128)+.36*grain-1.02)*8);
   const value=(17+88*ridge+30*stria+23*fine+16*patch)*(1-.55*split);
   h-=35*split;
   red=value*(1-.34*moss);green=value*.815+13*moss;blue=value*(.67-.27*moss);
  }else{
   const clod=noise(x,y,32)*.5+noise(x,y,64)*.3+grain*.2;
   const grit=noise(x,y,256)*.46+fine*.54;
   h=54+70*clod+32*grit+12*patch;
   const value=(86+75*clod+68*grit+17*patch)*(1-.23*wet);
   red=value;green=value*(.77+.11*patch);blue=value*(.57+.09*grain);
  }
  map.data[p]=red;map.data[p+1]=green;map.data[p+2]=blue;map.data[p+3]=255;
  height.data[p]=height.data[p+1]=height.data[p+2]=h;height.data[p+3]=255;
  rough.data[p]=rough.data[p+1]=rough.data[p+2]=Math.round(249-32*wet);rough.data[p+3]=255;
 }
 color.putImageData(map,0,0);relief.putImageData(height,0,0);
 if(!bark)litter(color,relief,n,r);
 const z=relief.getImageData(0,0,n,n).data;
 const sample=(x,y)=>z[((y&(n-1))*n+(x&(n-1)))*4];
 for(let y=0,p=0;y<n;y++)for(let x=0;x<n;x++,p+=4){
  const dx=sample(x-1,y)-sample(x+1,y),dy=sample(x,y+1)-sample(x,y-1),dz=bark?37:64;
  const k=127/Math.sqrt(dx*dx+dy*dy+dz*dz);
  normal.data[p]=128+k*dx;normal.data[p+1]=128+k*dy;normal.data[p+2]=128+k*dz;normal.data[p+3]=255;
 }
 return {map:bark?map:color.getImageData(0,0,n,n),normalMap:normal,roughnessMap:rough};
}
export function foliage(pine){
 const c=canvas(1024),r=random(pine?89:91);
 function shoot(x,y,a,len,depth){
  const dx=Math.sin(a),dy=-Math.cos(a);
  c.lineCap='round';c.strokeStyle=depth?'#635039':'#837143';c.lineWidth=depth*3+2;
  c.beginPath();c.moveTo(x,y);c.lineTo(x+len*dx,y+len*dy);c.stroke();
  const count=depth?(pine?11:9):pine?50:10;
  for(let i=0;i<count;i++){
   const f=.08+.91*i/count,s=i%2?1:-1,b=a+s*(.42+.8*r());
   const X=x+len*f*dx,Y=y+len*f*dy;
   if(depth){shoot(X,Y,b,len*(.25+.19*r())*(1-.56*f),depth-1);continue}
   c.save();c.translate(X,Y);c.rotate(b);
   const w=pine?1.6+2*r():11+9*r(),h=pine?26+47*r():37+36*r();
   const g=c.createLinearGradient(0,0,0,-h);
   g.addColorStop(0,pine?'#243622':'#455623');g.addColorStop(1,pine?(r()<.5?'#869656':'#587c49'):(r()<.5?'#aab556':'#7b9b4e'));
   c.fillStyle=g;c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-w,-.23*h,-w,-.6*h,0,-h);
   c.bezierCurveTo(w,-.7*h,w,-.2*h,0,0);c.fill();
   if(!pine){
    c.strokeStyle='#d5d68099';c.lineWidth=1.3;c.beginPath();c.moveTo(0,0);c.lineTo(0,-h);
    for(let j=1;j<=5;j++)for(const side of [-1,1]){c.moveTo(0,-j*h/7);c.lineTo(side*w*.59,-(j+1)*h/7)}
    c.stroke();
   }
   c.restore();
  }
 }
 shoot(512,996,0,873,2);
 return c.canvas;
}

// Fill the existing grass layer so colour and shadow masks stay identical.
export function grassLayer(){
 const c=canvas(256),r=random(3157);
 for(let i=0;i<112;i++){
  const x=67+r()*122,y=264,h=48+195*r()**1.7,w=2+6*r();
  const lean=(x-128)*.56+(r()-.5)*70;
  const grad=c.createLinearGradient(0,y,0,y-h);
  grad.addColorStop(0,'#444');grad.addColorStop(.57,r()<.5?'#919191':'#aaa');grad.addColorStop(1,'#eee');
  c.fillStyle=grad;c.beginPath();c.moveTo(x-w,y);
  c.quadraticCurveTo(x+lean*.18-w*.61,y-h*.79,x+lean,y-h);
  c.quadraticCurveTo(x+lean*.25+w*.65,y-h*.72,x+w,y);
  c.fill();
 }
 return c.getImageData(0,0,256,256).data;
}
