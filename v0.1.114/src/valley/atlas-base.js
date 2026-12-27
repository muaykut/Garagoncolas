import {bounds} from './life-config.js';
import {terrainHeight,trailZ} from './world-geometry.js';
import {fishing} from '../../shared/fishing.js';
import town from '../../shared/settlement.json' with {type:'json'};

let base;
export function atlasBase(){
 if(base)return base;
 base=document.getElementById('atlasBackdrop');
 const c=base.getContext('2d'),{width,height}=bounds;
 c.scale(base.width/width,base.height/height);
 c.fillStyle='#284950';c.fillRect(0,0,width,height);
 // Clip the game's triangular ground cells into elevation bands, once per session.
 const step=30,grid=[];
 for(let y=0;y<=height;y+=step){
  const row=[];grid.push(row);
  for(let x=0;x<width+step;x+=step)row.push([x,y,terrainHeight(x/20-30,y/20-18)]);
 }
 function triangle(a,b,d,level){
  const vertices=[a,b,d];
  let prev=d;
  for(const v of vertices){
   if((prev[2]>=level)!==(v[2]>=level)){
    const t=(level-prev[2])/(v[2]-prev[2]);
    c.lineTo(prev[0]+t*(v[0]-prev[0]),prev[1]+t*(v[1]-prev[1]));
   }
   if(v[2]>=level)c.lineTo(v[0],v[1]);
   prev=v;
  }
  c.closePath();
 }
 for(const [level,color] of [[fishing.seaLevel-.18,'#416767'],[fishing.seaLevel,'#a19971'],[fishing.seaLevel+.09,'#697b54'],[.12,'#526849'],[.66,'#435b41'],[1.16,'#374f3c'],[1.62,'#303f35']]){
  c.fillStyle=color;
  for(let j=1;j<grid.length;j++){
   for(let i=1;i<grid[j].length;i++){
    const a=grid[j-1][i-1],b=grid[j-1][i],d=grid[j][i],e=grid[j][i-1];
    if(Math.max(a[2],b[2],d[2],e[2])<level)continue;
    c.beginPath();
    if(Math.min(a[2],b[2],d[2],e[2])>=level){c.fillRect(a[0],a[1],step,step);continue;}
    else{
     triangle(a,b,d,level);
     c.fill();c.beginPath();
     triangle(a,d,e,level);
    }
    c.fill();c.strokeStyle=color;c.lineWidth=1.6;c.stroke();
   }
  }
 }
 c.lineJoin='round';c.lineCap='round';
 c.beginPath();c.moveTo(360,360);
 for(let x=0;x<=110;x+=.5)c.lineTo((x+30)*20,(trailZ(x)+18)*20);
 c.strokeStyle='#453e2a99';c.lineWidth=29;c.stroke();
 c.strokeStyle='#c2ac78';c.lineWidth=17;c.stroke();
 c.beginPath();
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4;c.lineTo(360+310*Math.cos(a),360+310*Math.sin(a));
 }
 c.closePath();c.fillStyle='#867451';c.fill();
 c.strokeStyle='#382e22';c.lineWidth=25;c.stroke();
 c.strokeStyle='#d5b97e';c.lineWidth=12;c.stroke();
 for(const [x,y,w,h] of town.obstacles){
  if(w<12||h<12)continue;
  c.fillStyle='#514531';c.fillRect(x-w,y-h,2*w,2*h);
  c.strokeStyle='#bca274';c.lineWidth=4;c.strokeRect(x-w,y-h,2*w,2*h);
 }
 return base;
}