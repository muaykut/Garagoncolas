import * as T from 'three'

// Draw the inlay once, in floor space. The stone grain still uses metre-scaled UVs.
export function mosaic(){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=2048
 const c=canvas.getContext('2d')
 c.translate(1024,1024)
 const gold='#ecc67a',ink='#314248',verdigris='#4c827c',ivory='#d5cdb1'
 function ring(r,width,color,fill){
  c.beginPath();c.arc(0,0,r,0,Math.PI*2)
  if(fill){c.fillStyle=fill;c.fill()}
  c.strokeStyle=color;c.lineWidth=width;c.stroke()
 }
 function shape(path,fill,line,width){
  const p=new Path2D(path)
  c.fillStyle=fill;c.fill(p);c.lineWidth=width;c.strokeStyle=line;c.stroke(p)
 }
 ring(1020,6,ink,ivory)
 ring(972,43,ink)
 ring(970,5,gold)
 ring(897,93,verdigris)
 for(let i=0;i<64;i++){
  shape('M0 -938 L38 -897 L0 -856 L-38 -897 Z',ink,gold,4)
  shape('M0 -920 L20 -897 L0 -874 L-20 -897 Z',ivory,ink,3)
  c.rotate(Math.PI/32)
 }
 ring(838,16,ink)
 ring(812,8,ink)
 for(let i=0;i<24;i++){
  shape('M0 -804 Q-34 -749 -101 -745 Q-42 -723 0 -596 Q27 -681 102 -745 Q20 -751 0 -804Z',ink,gold,5)
  shape('M0 -784 Q-21 -756 -58 -742 Q-23 -730 0 -648 Q17 -703 58 -742 Q23 -753 0 -784Z',verdigris,ivory,6)
  c.rotate(Math.PI/12)
 }
 ring(602,24,ink)
 ring(573,12,gold,verdigris)
 ring(538,12,ink)
 ring(516,5,ivory)
 for(let i=0;i<32;i++){
  c.save();c.translate(0,-550);ring(8,3,ink,gold);c.restore()
  c.rotate(Math.PI/16)
 }
 c.lineJoin='round'
 shape('M0 -440 Q68 -245 42 -65 Q10 196 105 290 L0 255 L-105 290 Q-10 196 -42 -65 Q-68 -245 0 -440Z',gold,ink,12)
 for(const sign of [-1,1]){
  c.save();c.scale(sign,1)
  for(const d of [
   'M10 95 C105 -190 326 -20 414 -251 Q408 -88 236 -58 Q110 -24 18 190',
   'M15 116 Q128 20 230 58 Q352 115 473 -57 Q406 134 235 109 Q97 70 22 203',
   'M17 -78 Q82 -226 225 -243 Q302 -248 281 -396 Q367 -230 222 -210 Q87 -175 25 0',
   'M19 -153 Q102 -272 82 -432 Q172 -323 19 -86',
   'M0 206 Q213 114 366 288 Q173 177 24 251',
   'M0 224 Q153 215 242 419 Q87 272 0 282',
   'M0 242 Q86 333 34 485 Q38 364 0 327'
  ])shape(d,gold,ink,8)
  for(const [x,y,a] of [[177,-354,.6],[332,-287,1],[401,-112,.4],[304,14,1.1],[244,-145,.35],[150,-98,.65],[197,19,1.3],[408,159,-1.3],[100,-233,.36]]){
   c.save();c.translate(x,y);c.rotate(a)
   shape('M0 64 Q-79 0 0 -76 Q63 0 0 64Z',ivory,ink,8)
   shape('M0 53 L-12 -9 L0 -56 L9 2Z',gold,ink,3)
   c.restore()
  }
  c.restore()
 }
 c.globalAlpha=.24
 for(let r=12;r<1024;r+=12){
  ring(r,1.5,ink)
  c.beginPath()
  for(let i=0;i<6.284;i+=15/r){
   c.moveTo(r*Math.cos(i),r*Math.sin(i));c.lineTo((r+12)*Math.cos(i),(r+12)*Math.sin(i))
  }
  c.stroke()
 }
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace
 map.anisotropy=8
 return map
}
