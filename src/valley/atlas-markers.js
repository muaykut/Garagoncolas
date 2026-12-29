import {Vector2} from 'three';

// World coordinates use 20 units per metre. The server sends up to 42.5 m.
export const MAP_ENTITY_RADIUS=20;
export const MAX_MAP_MARKERS=64;
export const MAP_REFRESH_MS=200;

export class AtlasMarkers{
 constructor(radius=MAP_ENTITY_RADIUS,capacity=MAX_MAP_MARKERS){
  this.radius=radius*20;
  this.radiusSquared=this.radius*this.radius;
  this.center=new Vector2();
  this.sample=new Vector2();
  this.x=new Float64Array(capacity);
  this.y=new Float64Array(capacity);
  this.distances=new Float64Array(capacity);
  this.lamb=new Uint8Array(capacity);
  this.ids=new Array(capacity).fill(null);
  this.clear();
 }
 clear(){
  this.ids.fill(null);
  this.count=0;
  this.nextRefresh=0;
 }
 begin(player,now){
  if(now<this.nextRefresh)return false;
  this.ids.fill(null,0,this.count);
  this.nextRefresh=now+MAP_REFRESH_MS;
  this.center.set(player.x,player.y);
  this.count=0;
  return true;
 }
 removeFallen(ids){
  if(!ids?.length||!this.count)return false;
  let next=0;
  for(let i=0;i<this.count;i++){
   if(ids.includes(this.ids[i]))continue;
   if(next!==i){
    this.ids[next]=this.ids[i];
    this.distances[next]=this.distances[i];
    this.x[next]=this.x[i];this.y[next]=this.y[i];this.lamb[next]=this.lamb[i];
   }
   next++;
  }
  if(next===this.count)return false;
  this.ids.fill(null,next,this.count);
  this.count=next;
  return true;
 }
 distanceSquared(entity){
  return this.center.distanceToSquared(this.sample.set(entity.x,entity.y));
 }
 // Called by the normal actor sync pass, never by a second world scan.
 consider(m){
  if(!(m.hp>0)||m.active===false||m.state==='Hidden'||m.state==='Dead'||m.state==='Fade')return;
  if(Math.abs(m.x-this.center.x)>this.radius||Math.abs(m.y-this.center.y)>this.radius)return;
  const d=this.distanceSquared(m);
  if(!(d<=this.radiusSquared))return;
  const capacity=this.x.length;
  if(!capacity||this.count===capacity&&d>=this.distances[capacity-1])return;
  let i=Math.min(this.count,capacity-1);
  while(i>0&&d<this.distances[i-1]){
   this.ids[i]=this.ids[i-1];
   this.distances[i]=this.distances[i-1];
   this.x[i]=this.x[i-1];this.y[i]=this.y[i-1];this.lamb[i]=this.lamb[i-1];i--;
  }
  this.ids[i]=m.id;
  this.distances[i]=d;this.x[i]=m.x;this.y[i]=m.y;this.lamb[i]=m.kind==='lamb'?1:0;
  if(this.count<capacity)this.count++;
 }
 draw(ctx,sx,sy,trader){
  if(this.distanceSquared(trader)<=this.radiusSquared){
   ctx.fillStyle='#ffdf8c';ctx.fillText('Erzakçı',trader.x*sx+5,trader.y*sy+15);
  }
  for(let kind=0;kind<2;kind++){
   ctx.fillStyle=kind?'#fff4bc':'#d67c68';
   ctx.beginPath();
   for(let i=0;i<this.count;i++){
    if(this.lamb[i]!==kind)continue;
    const x=this.x[i]*sx,y=this.y[i]*sy;
    ctx.moveTo(x+3,y);ctx.arc(x,y,3,0,Math.PI*2);
   }
   ctx.fill();
  }
 }
}