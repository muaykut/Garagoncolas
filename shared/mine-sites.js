import {miningConfig as M,quotas} from './miningConfig.js';
import {config,trees,bounds} from '../src/valley/life-config.js';
import {terrainHeight,trailZ,forestSites,townCollision} from '../src/valley/world-geometry.js';
const rocks=[];
const blocked=[...trees,...config.pastures].map(p=>({x:p.x/20-30,z:p.y/20-18,r:p.name?5:2.8}));
for(let i=0;i<Math.ceil(bounds.width/480);i++)for(let j=0;j<Math.ceil(bounds.height/480);j++)
 for(const t of forestSites(i,j)){
  blocked.push({...t,r:1.35+t.scale*.45});
  if(t.kind<.18)rocks.push(t);
 }
export function validSite(x,z){
 const u=(x+30)*20,v=(z+18)*20;
 if(u<70||u>bounds.maxX-50||v<70||v>bounds.maxY-50||Math.hypot(x+12,z)<18+M.townBuffer||
   Math.abs(z-trailZ(x))<4||townCollision.hit(u,v,0,0))return false;
 const h=terrainHeight(x,z);
 if(!rocks.some(t=>Math.hypot(x-t.x,z-t.z)<=M.rockRange))return false;
 if(h<-.26||blocked.some(t=>Math.hypot(x-t.x,z-t.z)<t.r))return false;
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4,y=terrainHeight(x+1.5*Math.cos(a),z+1.5*Math.sin(a));
  if(y<-.42||Math.abs(y-h)>1.5*Math.tan(M.maxSlope*Math.PI/180))return false;
 }
 return true;
}
export function generateMineSites(){
 const candidates=[],sites=[];
 for(let x=-26;x<107;x+=1.5)for(let z=-14;z<63;z+=1.5){
  if(validSite(x,z))candidates.push({x,z,h:terrainHeight(x,z),road:Math.abs(z-trailZ(x))});
 }
 // Reserve rare ridges, then starter copper routes before filling the foothills.
 const priority=[10,6,1,3];
 for(const [v,count] of quotas().sort(([a],[b])=>priority.indexOf(a.level)-priority.indexOf(b.level))){
  const score=t=>v.level>=10?t.h*5+t.x*.06-t.z*.025:v.level>=6?t.h*4-t.road*.04:
   v.level>=3?-Math.abs(t.h-.85)*3-Math.abs(t.road-10)*.09+t.z*.02:
   -Math.abs(t.h-.2)*2-t.z*.029-Math.abs(t.x-18)*.01;
  candidates.sort((a,b)=>score(b)-score(a));
  for(let i=0;i<count;i++){
   const p=candidates.find(t=>sites.every(s=>Math.hypot(t.x-s.a,t.z-s.b)>=M.minNodeSpacing));
   if(!p)throw Error('Yeterli maden alanı yok');
   sites.push({id:v.id+'-'+i,a:p.x,b:p.z,x:(p.x+30)*20,y:(p.z+18)*20,vein:v});
  }
 }
 return sites;
}
export const mineSites=generateMineSites();
