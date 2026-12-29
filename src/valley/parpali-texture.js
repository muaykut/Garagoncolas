import * as T from 'three';

// Wing-local UV: the first scanline is the shoulder, the last the tail.
// All four maps share the same contour, veins and eyespot relief.
export function shellMaps(anisotropy=4){
 const size=2048;
 let seed=53179;
 function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 function surface(n=size){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=n;
  return canvas.getContext('2d',{willReadFrequently:true});
 }
 const pigment=surface(),height=surface(),rough=surface();
 const layers=[pigment,height,rough];
 function fill(path,paints){
  for(let i=0;i<3;i++){layers[i].fillStyle=paints[i];layers[i].fill(path)}
 }
 function stroke(path,width,paints){
  for(let i=0;i<3;i++){
   const ctx=layers[i];ctx.strokeStyle=paints[i];ctx.lineWidth=width;ctx.lineCap='round';ctx.stroke(path);
  }
 }
 const base=pigment.createLinearGradient(0,0,size,0);
 for(const [t,col] of [[0,'#281713'],[.08,'#513121'],[.29,'#815138'],[.61,'#71442a'],[.89,'#522f20'],[1,'#2b1914']])base.addColorStop(t,col);
 const field=new Path2D();field.rect(0,0,size,size);fill(field,[base,'#777','#bababa']);
 // The transverse band has an unequal leading and trailing edge.
 function bandY(x){
  return 812+101*Math.sin(x*.0034-.62)+41*Math.cos(x*.0082)+16*Math.sin(x*.019)+7*Math.sin(x*.048);
 }
 const band=new Path2D();
 for(let x=-10;x<=size+10;x+=2)band.lineTo(x,bandY(x));
 for(let x=size+10;x>=-10;x-=2)band.lineTo(x,bandY(x)+153+29*Math.sin(x*.013)+38*Math.sin(.005*x));
 band.closePath();
 stroke(band,54,['#23120fb0','#606060','#aeaeae']);
 stroke(band,19,['#b67b40','#868686','#cccccc']);
 const ivory=pigment.createLinearGradient(0,700,0,1120);
 ivory.addColorStop(0,'#c4945e');ivory.addColorStop(.42,'#ead3a3');ivory.addColorStop(1,'#c99d67');
 fill(band,[ivory,'#828282','#c9c9c9']);
 // Tapered striations follow the longitudinal growth direction.
 for(let i=0;i<3700;i++){
  const x=random()*size,y=random()*size,w=1+random()*2.4,h=8+random()*110;
  const p=new Path2D();p.moveTo(x,y);p.lineTo(x+w,y+h*.38);p.lineTo(x+(x-1024)*.00013*h,y+h);p.closePath();
  pigment.fillStyle=i%3?'#210e091f':'#fbc58a30';pigment.fill(p);
  height.fillStyle=i%3?'#69696980':'#90909080';height.fill(p);
 }
 for(let i=0;i<=12;i++){
  const a=i/12,x=24+2000*a;
  const p=new Path2D();
  p.moveTo(255+1460*a,-20);
  p.bezierCurveTo(x+105*(a-.5),510,x+70*Math.sin(a*9),1130,220+a*1620,2060);
  const w=i%3===0?11:5;
  stroke(p,w*3.1,['#2313094f','#676767','#bababa']);
  stroke(p,w*1.5,['#2c170fad','#939393','#a3a3a3']);
  stroke(p,w*.54,['#d89e6688','#bcbcbc','#929292']);
 }
 // Distorted concentric rings, a moss-green iris, radial streaks and glints.
 const cx=1090,cy=1518,rx=465,ry=344;
 function spot(r){
  const path=new Path2D();
  for(let i=0;i<=256;i++){
   const t=i*Math.PI/128;
   const d=r*(1+.036*Math.sin(3*t)+.022*Math.cos(5*t)+.012*Math.sin(11*t)+.006*Math.sin(25*t));
   path.lineTo(cx+rx*d*Math.cos(t),cy+ry*d*Math.sin(t));
  }
  path.closePath();return path;
 }
 for(const [radius,color,elevation,sheen] of [
  [1.15,'#341f17','#686868','#ababab'],[1.09,'#ad8149','#888','#bcbcbc'],
  [1.035,'#ecd5a1','#999','#c6c6c6'],[.93,'#171615','#888','#999'],
  [.799,'#b4aa6b','#999','#aaa'],[.744,'#62683e','#999','#919191'],
  [.59,'#393f25','#a0a0a0','#888']
 ])fill(spot(radius),[color,elevation,sheen]);
 for(let i=0;i<600;i++){
  const t=random()*Math.PI*2,r=.55+random()*.2;
  const p=new Path2D();p.moveTo(cx+rx*.36*Math.cos(t),cy+ry*.36*Math.sin(t));
  p.lineTo(cx+rx*r*Math.cos(t+.025),cy+ry*r*Math.sin(t+.025));
  pigment.lineWidth=1+random()*5; pigment.strokeStyle=i%2?'#d9c37971':'#101b1264';pigment.stroke(p);
 }
 const pupil=pigment.createRadialGradient(cx-70,cy-80,0,cx,cy,246);
 pupil.addColorStop(0,'#393a31');pupil.addColorStop(.65,'#10110e');pupil.addColorStop(1,'#090905');
 fill(spot(.495),[pupil,'#a6a6a6','#777']);
 for(const [x,y,w,h] of [[-115,-94,54,24],[-42,-119,14,11],[135,80,18,8]]){
  const p=new Path2D();p.ellipse(cx+x,cy+y,w,h,-.43,0,Math.PI*2);
  fill(p,['#fff6de','#a6a6a6','#656565']);
 }
 // Multiscale cuticle mottling with independent high frequency surface grain.
 for(const n of [32,128,512,1024]){
  const noise=surface(n),pixels=noise.createImageData(n,n);
  for(let k=0;k<pixels.data.length;k+=4){
   const shade=random()*255;
   pixels.data[k]=pixels.data[k+1]=pixels.data[k+2]=shade;pixels.data[k+3]=255;
  }
  noise.putImageData(pixels,0,0);
  for(const ctx of layers){
   ctx.save();ctx.globalCompositeOperation='overlay';
   ctx.globalAlpha=ctx===pigment?.135:ctx===height?.071:.10;
   ctx.drawImage(noise.canvas,0,0,size,size);ctx.restore();
  }
  noise.canvas.width=1;
 }
 return finishMaps(pigment,height,rough,anisotropy,false);
}

// Curved overlapping chitin plates. Frequencies are whole periods in UV
// space so every tile and the two sides of a cylindrical seam meet.
export function bodyMaps(anisotropy=4){
 const size=1024;
 function surface(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
  return canvas.getContext('2d',{willReadFrequently:true});
 }
 const pigment=surface(),height=surface(),rough=surface();
 const paint=pigment.createImageData(size,size),relief=height.createImageData(size,size),coat=rough.createImageData(size,size);
 const tau=2*Math.PI,curve=new Float32Array(size),ribs=new Float32Array(size);
 for(let x=0;x<size;x++){
  const t=tau*x/size;
  curve[x]=.17*Math.cos(t*4)+.042*Math.sin(t*8)+.009*Math.sin(t*31);
  ribs[x]=.5+.5*Math.cos(t*32);
 }
 let seed=61417;
 for(let y=0;y<size;y++)for(let x=0,k=y*size*4;x<size;x++,k+=4){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  const grain=seed/4294967296-.5;
  const v=8*y/size+curve[x]+1,u=4*x/size+(Math.floor(v)&1)*.5+.018*Math.sin(v*tau);
  const fy=v%1,fx=u%1;
  const edge=Math.min(fy,1-fy,Math.min(fx,1-fx)*2.5);
  const crevice=Math.max(0,1-edge*19),lip=Math.max(0,1-Math.abs(fy-.081)*21);
  const channels=ribs[x]**6;
  const convex=Math.sin(fy*Math.PI)*(.8+.2*Math.sin(fx*Math.PI));
  const pits=grain<-.487?1:0;
  const shade=222+18*convex-43*crevice+12*lip-8*channels+grain*13-pits*29;
  paint.data[k]=shade+6;paint.data[k+1]=shade+2;paint.data[k+2]=shade-6;
  const h=112+convex*48-87*crevice+31*lip-9*channels+grain*9-22*pits;
  const r=221+20*crevice-9*lip-6*convex+grain*17+7*pits;
  relief.data[k]=relief.data[k+1]=relief.data[k+2]=h;
  coat.data[k]=coat.data[k+1]=coat.data[k+2]=r;
  paint.data[k+3]=relief.data[k+3]=coat.data[k+3]=255;
 }
 pigment.putImageData(paint,0,0);height.putImageData(relief,0,0);rough.putImageData(coat,0,0);
 return finishMaps(pigment,height,rough,anisotropy,true);
}

function finishMaps(pigment,height,rough,anisotropy,body){
 const size=height.canvas.width;
 const coat=rough.getImageData(0,0,size,size);
 const source=height.getImageData(0,0,size,size).data;
 const normals=height.createImageData(size,size),out=normals.data;
 const occlusion=height.createImageData(size,size),ao=occlusion.data;
 const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
 const ambient=canvas.getContext('2d');
 const stride=size*4,strength=body?39:32;
 for(let y=0;y<size;y++){
  const up=y?stride:body?stride*(1-size):0,down=y<size-1?stride:body?stride*(1-size):0;
  const y0=(body?(y-7+size)%size:Math.max(0,y-7))*stride;
  const y1=(body?(y+7)%size:Math.min(size-1,y+7))*stride;
  for(let x=0,k=y*stride;x<size;x++,k+=4){
   const dx=source[x?k-4:body?k+stride-4:k]-source[x<size-1?k+4:body?k-stride+4:k];
   const dy=source[k-up]-source[k+down];
   const f=127/Math.sqrt(dx*dx+dy*dy+strength*strength);
   out[k]=128+dx*f;out[k+1]=128+dy*f;out[k+2]=128+strength*f;out[k+3]=255;
   // Directional height differences darken recesses without staining plate crowns.
   const x0=body?(x+size-7)%size:Math.max(0,x-7);
   const x1=body?(x+7)%size:Math.min(size-1,x+7);
   const h=source[k];
   const horizon=Math.max(0,source[y*stride+4*x0]-h)+Math.max(0,source[y*stride+4*x1]-h)
     +Math.max(0,source[y0+4*x]-h)+Math.max(0,source[y1+4*x]-h);
   const shadow=Math.max(60,255-horizon*(body?.8:1.15)-Math.max(0,113-h)*.46);
   ao[k]=ao[k+1]=ao[k+2]=shadow;ao[k+3]=255;
   if(!body){
    const wet=45+.39*coat.data[k]+Math.min(14,horizon*.12);
    coat.data[k]=coat.data[k+1]=coat.data[k+2]=wet;
   }
  }
 }
 if(!body)rough.putImageData(coat,0,0);
 height.putImageData(normals,0,0);ambient.putImageData(occlusion,0,0);
 function texture(ctx,label){
  const t=new T.CanvasTexture(ctx.canvas);
  t.name='Parpali/'+(body?'body/':'shell/')+label;
  t.colorSpace=ctx===pigment?T.SRGBColorSpace:T.NoColorSpace;
  t.flipY=false;t.anisotropy=Math.max(1,anisotropy);
  t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;
  t.wrapS=t.wrapT=body?T.RepeatWrapping:T.ClampToEdgeWrapping;
  return t;
 }
 return {map:texture(pigment,'albedo'),normalMap:texture(height,'normal'),roughnessMap:texture(rough,'roughness'),aoMap:texture(ambient,'ao')};
}
