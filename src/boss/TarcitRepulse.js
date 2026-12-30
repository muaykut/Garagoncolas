import {constrain} from '../valley/path.js';
import {wave} from '../../shared/tarcit.js';
import {repulsePhase,repulseRadius,repulseDuration,windupMs,travelMs} from '../../shared/tarcit-repulse.js';

// Use the actual encounter boundary, including the far side of an off-centre cast.
export class TarcitRepulse {
 contacts=new Map();
 active=null;
 start(f,now){
  this.reset();
  f.attack=null;f.moving=f.strafe=false;f.stamp=now;
  this.active=f.repulse={phase:repulsePhase,start:now,x:f.x,z:f.z,angle:f.angle,
   limit:wave.limit+Math.hypot(f.x,f.z)};
 }
 pushing(p){return this.contacts.get(p)?.moving===true}
 update(now,players){
  const a=this.active;
  if(!a||now<a.start+windupMs)return false;
  const radius=repulseRadius(a,now),finished=now-a.start>=repulseDuration*1000;
  for(const p of players){
   if(p.hp<=0)continue;
   let contact=this.contacts.get(p);
   if(!contact){
    const x=(p.x-600)/20,z=(p.y-360)/20;
    if(Math.hypot(x,z)>wave.limit+1e-6)continue;
    const dx=x-a.x,dz=z-a.z,d=Math.hypot(dx,dz);
    // Everything behind the front is caught too, including a dash across it.
    if(d>radius+1e-6)continue;
    const ux=d?dx/d:Math.sin(a.angle),uz=d?dz/d:Math.cos(a.angle);
    const along=x*ux+z*uz;
    const wall=Math.sqrt(Math.max(0,along*along+wave.limit**2-x*x-z*z))-along;
    const length=Math.max(0,Math.min(10,wall-.01));
    const until=a.start+windupMs+travelMs*d/a.limit;
    contact={moving:true,start:until,dx:20*length*ux,dy:20*length*uz,progress:0};
    this.contacts.set(p,contact);
    if(p.effect?.kind==='dash'||p.effect?.kind==='dodge')p.effect=null;
   }
   if(!contact.moving)continue;
   const t=finished?1:Math.min(1,Math.max(0,(now-contact.start)/300));
   const progress=t*(2-t),step=progress-contact.progress;
   if(step>0)constrain(p.x,p.y,p.x+step*contact.dx,p.y+step*contact.dy,p);
   contact.progress=progress;contact.moving=t<1;
  }
  return finished;
 }
 reset(){this.contacts.clear();this.active=null}
 dispose(){this.reset()}
}
