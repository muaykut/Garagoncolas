import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Rest pose in the existing insect rig. +Z is the head. The shell's UV
// coordinates stay continuous across the pronotum, scutellum and hemelytra.
export function halysGeometry(low,rig){
 const {bones,thorax,head,needle,sparks,wings,legs}=rig;
 thorax.updateMatrixWorld(true);
 const groups=[[],[],[]],up=new T.Vector3(0,1,0);
 const V=T.Vector3,lerp=T.MathUtils.lerp,smooth=T.MathUtils.smoothstep;
 const dark=0x33231e,oak=0x825538,umber=0x593928,ivory=0xe2c392,honey=0xb38854;
 function add(bone,g,tint,group=0,influence){
  if(group!==1)g.applyMatrix4(bone.matrixWorld);
  const count=g.attributes.position.count,ids=new Uint16Array(count*4);
  const weights=new Float32Array(count*4),colors=new Float32Array(count*3);
  const c=new T.Color(tint),id=bones.indexOf(bone),base=bones.indexOf(thorax);
  for(let i=0;i<count;i++){
   const a=influence?influence(g.attributes.uv.getX(i),g.attributes.uv.getY(i)):1;
   ids[4*i]=id;ids[4*i+1]=base;
   weights[4*i]=a;weights[4*i+1]=1-a;
   c.toArray(colors,i*3);
  }
  g.setAttribute('skinIndex',new T.BufferAttribute(ids,4));
  g.setAttribute('skinWeight',new T.BufferAttribute(weights,4));
  g.setAttribute('color',new T.BufferAttribute(colors,3));
  groups[group].push(g);
 }
 function oval(b,x,y,z,w,h,d,color,group=0){
  add(b,new T.SphereGeometry(1,low?6:12,low?4:8).scale(w,h,d).translate(x,y,z),color,group);
 }
 function rod(b,start,end,r,t,color){
  const a=new V(...start),v=new V(...end).sub(a),mid=a.addScaledVector(v,.5);
  const g=new T.CylinderGeometry(t,r,v.length(),low?4:7,1,true);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,v.normalize())).translate(mid.x,mid.y,mid.z);
  add(b,g,color);
 }
 // Section profiles: distance from the neck, half-width, dorsal height.
 const sections=[[0,.36,1.62],[.055,.51,1.72],[.23,.995,1.79],[.27,1.05,1.80],
  [.31,.98,1.79],[.5,.945,1.74],[.69,.818,1.63],[.85,.581,1.51],
  [.951,.332,1.39],[.99,.153,1.32],[1,.034,1.28]];
 function profile(v){
  let i=1;
  while(i<sections.length-1&&sections[i][0]<v)i++;
  const a=sections[i-1],b=sections[i],t=(v-a[0])/(b[0]-a[0]);
  return [lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
 }
 function shell(u,v,h){
  const [w,y]=profile(v),f=2*u-1;
  const rim=.021*Math.exp(-((Math.abs(f)-.943)**2)*700);
  return [w*f,y-.33*w*f*f-.09*w*f**8+rim+h,.45-2.30*v];
 }
 function sheet(bone,cols,rows,point,blend){
  const geo=new T.PlaneGeometry(1,1,cols,rows);
  const {uv,position}=geo.attributes;
  for(let i=0;i<uv.count;i++){
   const [u,v,h]=point(uv.getX(i),uv.getY(i));
   uv.setXY(i,u,v);position.setXYZ(i,...shell(u,v,h));
  }
  geo.computeVertexNormals();
  add(bone,geo,0xffffff,1,blend);
 }
 // Dark underlying abdomen with overlapping tapered ventral segments.
 oval(thorax,0,-.024,-.479,.865,.354,1.092,umber);
 for(let j=0;j<6;j++){
  const z=-.24*j,w=profile((.63-z)/2.3)[0];
  oval(thorax,0,-.078,z,w*.94,.298-.008*j,.302,j%2?oak:umber);
 }
 // The thoracic shield has a turned-under rim at both ends.
 const nx=low?8:24,ny=low?8:22;
 sheet(thorax,nx,low?5:13,(u,t)=>{
  const v=t*.31;
  return [u,v,.074*Math.sin(Math.PI*t)+.018-.029*t**14];
 });
 // Wing roots remain attached. Weight fades towards the central ridge so
 // the idle/attack rotation does not tear a hole beneath the scutellum.
 sheet(thorax,nx,ny,(u,t)=>[u,.30+.70*t,-.052]);
 for(const s of [-1,1]){
  const wing=wings[s<0?0:1];
  sheet(wing,nx/2,ny,(x,t)=>{
   const u=(x+(s>0?1:0))*.5,v=.306+.694*t;
   const relief=.016+.022*Math.sin(Math.PI*x)-.015*t**6;
   return [u,v,relief];
  },(u,v)=>smooth(v,.306,.52)*smooth(Math.abs(u-.5),0,.33)*.72);
 }
 // Triangular scutellum with a convex midrib, chamfer and raised border.
 sheet(thorax,nx,low?7:16,(x,t)=>{
  const side=Math.abs(2*x-1),width=.26*(1-.987*t);
  const keel=.027*Math.exp(-side*side*47);
  const bevel=.018*Math.exp(-((side-.89)**2)*160);
  const relief=.036+(1-t)*(.046*(1-side*side)+keel+bevel);
  return [.5+(2*x-1)*width,.31+.45*t,relief];
 });
 // Flattened head, lateral compound eyes and paired cheek plates.
 oval(head,0,-.057,.087,.367,.217,.388,oak);
 oval(head,0,-.027,.293,.18,.127,.23,umber);
 for(const s of [-1,1]){
  oval(head,s*.166,-.05,.278,.126,.145,.208,oak);
  oval(head,s*.316,.006,.159,.122,.136,.157,dark);
  oval(head,s*.351,.024,.178,.104,.11,.132,0xe09237,2);
  if(!low)oval(head,s*.38,.073,.268,.027,.028,.025,ivory);
  const points=[[s*.21,-.036,.288],[s*.406,.033,.492],[s*.695,.142,.694],
   [s*.947,.235,.945],[s*1.135,.195,1.189],[s*1.265,.119,1.46]];
  for(let j=0;j<points.length-1;j++){
   const a=points[j],b=points[j+1],r=.034-.003*j;
   const split=a.map((p,i)=>lerp(p,b[i],j<2?.19:.31));
   rod(head,a,split,r,r*.98,j<2?honey:ivory);
   rod(head,split,b,r*.98,j===4?.006:r*.75,dark);
   if(!low)oval(head,...a,r*1.18,r*1.18,r*1.18,umber);
  }
 }
 // Hinged rostrum and narrow piercing tip follow the existing thrust bone.
 rod(needle,[0,0,0],[0,-.272,.344],.077,.057,umber);
 rod(needle,[0,-.272,.344],[0,-.325,.391],.061,.05,honey);
 rod(needle,[0,-.325,.391],[0,-.59,.63],.049,.002,dark);
 if(!low)for(let j=0;j<8;j++){
  const a=j*Math.PI/4;
  rod(sparks,[0,0,0],[.19*Math.cos(a),.19*Math.sin(a),-.097],.012,.001,0xf29831);
 }
 for(const {s,i,hip,knee,foot} of legs){
  const end=foot.position;
  oval(hip,0,0,0,.142,.15,.139,umber);
  rod(hip,[0,0,0],knee.position.toArray(),.13,.08,oak);
  oval(knee,0,0,0,.105,.105,.105,dark);
  const point=t=>[end.x*t,end.y*t,end.z*t];
  rod(knee,[0,0,0],point(.29),.099,.077,umber);
  rod(knee,point(.29),point(.39),.079,.074,ivory);
  rod(knee,point(.39),point(.78),.074,.055,oak);
  rod(knee,point(.78),point(.855),.056,.05,honey);
  rod(knee,point(.855),point(1),.051,.037,dark);
  for(const t of low?[.62]:[.22,.44,.60,.76,.91]){
   const a=point(t);
   rod(knee,a,[a[0]+s*(.18-.063*t),a[1]+.08,a[2]-.06],.033,.001,dark);
  }
  oval(foot,0,0,0,.055,.055,.055,dark);
  rod(foot,[0,0,0],[s*.18,-.052,i*.12],.056,.038,oak);
  for(const fork of [-1,1])rod(foot,[s*.18,-.052,i*.12],[s*.25,-.09,i*.12+fork*.07],.033,.002,dark);
 }
 const merged=mergeGeometries(groups.map(parts=>mergeGeometries(parts)),true);
 merged.computeBoundingBox();
 merged.boundingSphere=new T.Sphere(new V(0,1,0),3.4);
 return merged;
}
