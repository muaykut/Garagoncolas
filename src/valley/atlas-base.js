import {path,landings,landingSize} from './path.js';
let sheet;
export function atlasBase(){
 if(sheet)return sheet;
 sheet=document.createElement('canvas');sheet.width=1800;sheet.height=1080;
 const c=sheet.getContext('2d');
 const g=c.createLinearGradient(0,0,1800,1080);
 g.addColorStop(0,'#102831');g.addColorStop(.5,'#23505a');g.addColorStop(1,'#0b222b');
 c.fillStyle=g;c.fillRect(0,0,1800,1080);
 c.strokeStyle='#91bed322';
 for(let i=0;i<1800;i+=90){c.strokeRect(i,0,90,1080);c.strokeRect(0,i,1800,90)}
 c.translate(900,375);c.scale(4,4);
 function circle(r,fill,stroke){
  c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fillStyle=fill;c.fill();c.strokeStyle=stroke;c.stroke();
 }
 for(let j=3;j>=0;j--){
  c.beginPath();
  for(let i=0;i<180;i++){
   const a=i*Math.PI/90,r=69+j*2+Math.sin(17*a)*2+Math.sin(9*a)*3+Math.cos(31*a);
   c.lineTo(Math.cos(a)*r,Math.sin(a)*r);
  }
  c.closePath();c.strokeStyle='#89c7bf55';c.stroke();
  if(!j){c.fillStyle='#62694e';c.fill()}
 }
 circle(60,'#434647','#d6c596');circle(57.84,'#3a514c','#bfaf8d');
 c.fillStyle='#9c9171';c.beginPath();c.arc(0,-49,10.35,0,Math.PI);c.fill();
 for(let i=0;i<48;i++){c.rotate(Math.PI/24);c.fillStyle='#e0cba1';c.fillRect(-.8,56,1.6,4)}
 c.lineJoin='round';c.beginPath();for(const [x,z] of path)c.lineTo(x,z);
 c.lineWidth=7;c.strokeStyle='#283335';c.stroke();c.lineWidth=4;c.strokeStyle='#d5bd8e';c.stroke();
 c.fillStyle='#d5bd8e';for(const [x,z] of landings)c.fillRect(x-landingSize/2,z-landingSize/2,landingSize,landingSize);
 c.fillStyle='#f4e2b7';c.font='bold 7px Georgia';c.textAlign='center';c.fillText('ARENA',0,-6);
 c.font='6px Segoe UI';c.textAlign='left';
 for(const [t,x,z] of [['Antik Taş İskele',7,(path[0][1]+path[1][1])/2],['Uçurum Merdiveni',7,landings[0][1]-4],['Giriş Kemeri',7,67],['Sunak Kulesi',6,-48]])c.fillText(t,x,z);
 c.font='bold 8px Georgia';c.fillText('↑  K',-177,-60);
 return sheet;
}
export const offsetX=3900,offsetY=375/.2-360;
export const mapWidth=9000,mapHeight=5400;
