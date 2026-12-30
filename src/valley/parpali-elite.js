import * as T from 'three';

// The relief and occlusion stay aligned with the common carapace. Only
// pigmentation, metallic inlays and the luminous wing ring differ.
export function eliteMaps(anisotropy,wing,body){
 const tau=Math.PI*2;
 function canvas(size){
  const c=document.createElement('canvas');c.width=c.height=size;
  return c.getContext('2d',{willReadFrequently:true});
 }
 function texture(ctx,name,color,wrap){
  const t=new T.CanvasTexture(ctx.canvas);
  t.name='Parpali/elite/'+name;
  t.colorSpace=color?T.SRGBColorSpace:T.NoColorSpace;
  t.flipY=false;t.anisotropy=Math.max(1,anisotropy||1);
  t.wrapS=t.wrapT=wrap;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;
  return t;
 }
 // In the mask red marks metal, green marks the iris, blue marks the pupil.
 function inlay(ctx){
  ctx.scale(.5,.5);ctx.lineCap='round';
  function stroke(p,w,value){ctx.strokeStyle='rgb('+value+',0,0)';ctx.lineWidth=w;ctx.stroke(p)}
  for(let i=0;i<=12;i++){
   const a=i/12,x=24+2000*a;
   const p=new Path2D();
   p.moveTo(255+1460*a,-20);
   p.bezierCurveTo(x+105*(a-.5),510,x+70*Math.sin(a*9),1130,220+a*1620,2060);
   stroke(p,i%3?6:16,i%3?142:210);
   stroke(p,i%3?2:5,255);
  }
  for(const offset of [0,1]){
   const p=new Path2D();
   for(let x=-4;x<=2052;x+=2){
    const y=812+101*Math.sin(x*.0034-.62)+41*Math.cos(x*.0082)+16*Math.sin(x*.019)+7*Math.sin(x*.048);
    p.lineTo(x,y+offset*(153+29*Math.sin(x*.013)+38*Math.sin(.005*x)));
   }
   stroke(p,19,193);stroke(p,6,255);
  }
  const border=new Path2D();border.rect(16,16,2016,2016);
  stroke(border,43,159);stroke(border,15,243);
  const edge=new Path2D();edge.rect(54,54,1940,1940);stroke(edge,5,225);
  // Hairline branches between the metal ribs carry a faint ember glow.
  for(const side of [-1,1]){
   for(let j=0;j<5;j++){
    const y=195+j*188,reach=side*(125+j*53);
    const vein=new Path2D();
    vein.moveTo(1024,y);
    vein.bezierCurveTo(1024+reach*.22,y+154,1024+reach*.8,y+120,1024+reach,y+340);
    ctx.strokeStyle='#003600';ctx.lineWidth=13;ctx.stroke(vein);
    ctx.strokeStyle='#009200';ctx.lineWidth=5;ctx.stroke(vein);
   }
  }
  function ring(radius,color){
   const p=new Path2D();
   for(let i=0;i<=256;i++){
    const a=i*tau/256;
    const r=radius*(1+.036*Math.sin(3*a)+.022*Math.cos(5*a)+.012*Math.sin(11*a)+.006*Math.sin(25*a));
    p.lineTo(1090+465*r*Math.cos(a),1518+344*r*Math.sin(a));
   }
   ctx.fillStyle=color;ctx.fill(p);
  }
  ring(1.15,'#030000');ring(1.09,'#9c0000');ring(1.032,'#ef0000');ring(.945,'#000010');
  ring(.81,'#ff0000');ring(.765,'#007000');ring(.711,'#00b900');ring(.56,'#00ff00');
  ring(.473,'#0000ff');
 }
 function paint(base,isWing){
  const size=isWing?1024:512;
  const albedo=canvas(size),packed=canvas(size),glow=isWing?canvas(size):null;
  albedo.drawImage(base.map.image,0,0,size,size);
  if(isWing)inlay(packed);
  const colors=albedo.getImageData(0,0,size,size),c=colors.data;
  const mask=packed.getImageData(0,0,size,size),m=mask.data;
  const emission=glow?.createImageData(size,size);
  const clamp=v=>Math.max(0,Math.min(1,v));
  let seed=2987;
  for(let y=0;y<size;y++)for(let x=0,i=y*size*4;x<size;x++,i+=4){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   const grain=seed/4294967296-.5;
   const value=c[i],patina=(isWing?value/121:value/230)+grain*.13;
   let metal=m[i]/255;
   let burgundy=clamp((value-53)/103),ember=0;
   if(isWing){
    const iris=m[i+1]/255;
    const pupil=m[i+2]/255;
    if(iris){
     // Preserve the underlying radial streaks in both the colour and light.
     ember=clamp(iris*(.32+value*.002+grain*.19));
     burgundy=1;
    }else if(pupil){
     burgundy=0;
     ember=clamp((value-125)/115);
    }
    const e=emission.data;
    e[i]=e[i+1]=e[i+2]=Math.round(Math.sqrt(ember)*255);e[i+3]=255;
   }else{
    const u=x/size,v=y/size;
    const bend=.17*Math.cos(tau*u*4)+.042*Math.sin(tau*u*8)+.009*Math.sin(tau*u*31);
    const plate=(8*v+bend+1)%1;
    metal=.86*clamp(1-Math.abs(plate-.081)*24);
    burgundy=.025+.24*Math.sin(plate*Math.PI)**3;
   }
   const light=.42+.58*clamp(patina);
   const coal=light*(1-metal);
   c[i]=(24+84*burgundy)*coal+metal*(170+70*patina)+ember*113;
   c[i+1]=(23-4*burgundy)*coal+metal*(99+60*patina)+ember*64;
   c[i+2]=(30-3*burgundy)*coal+metal*(31+29*patina)+ember*12;
   // StandardMaterial samples roughness in G and metalness in B.
   const r=clamp((isWing?.54:.61)-metal*.16-ember*.095+grain*.055+(1-patina)*.055);
   m[i]=255;m[i+1]=Math.min(165,Math.max(90,Math.round(255*r)));
   m[i+2]=Math.round(36+219*metal);m[i+3]=255;
  }
  albedo.putImageData(colors,0,0);packed.putImageData(mask,0,0);
  const wrap=isWing?T.ClampToEdgeWrapping:T.RepeatWrapping,key=isWing?'wing/':'body/';
  const rm=texture(packed,key+'roughness-metalness',false,wrap);
  const maps={map:texture(albedo,key+'albedo',true,wrap),normalMap:base.normalMap,
   roughnessMap:rm,aoMap:base.aoMap,metalnessMap:rm};
  if(isWing){
   glow.putImageData(emission,0,0);
   const small=canvas(512);small.drawImage(glow.canvas,0,0,512,512);
   glow.canvas.width=1;
   maps.emissiveMap=texture(small,key+'embers',true,wrap);
  }
  return maps;
 }
 return {wing:paint(wing,true),body:paint(body,false)};
}
