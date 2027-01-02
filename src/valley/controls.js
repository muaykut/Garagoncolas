export const modes={
 shoulder:{yaw:-1.96,pitch:.255,distance:.89},
 iso:{yaw:Math.PI/8,pitch:.55,distance:.89}
};

export function selectedTarget({me,mobs},target,auto){
 if(me.safe)return null;
 let best=null,limit=680*680;
 for(const mob of mobs){
  if(mob.hp<=0)continue;
  const d=(mob.x-me.x)**2+(mob.y-me.y)**2;
  if(mob.id===target&&d<=680*680)return target;
  if(auto&&mob.kind!=='lamb'&&d<limit){best=mob.id;limit=d}
 }
 return best;
}

export function movementFilter(){
 let last=null,time=0;
 return (input,now)=>{
  if(last&&last.walk===input.walk&&last.block===input.block&&last.crouch===input.crouch&&
    Math.abs(last.x-input.x)<.001&&Math.abs(last.y-input.y)<.001&&
    (!last.x&&!last.y||now-time<450))return false;
  last=input;time=now;return true;
 };
}


export function nearestIsoEnemy({me,mobs}){
 if(me.safe||me.hp<=0)return null;
 let nearest=null,range=(me.ranged===false?105:680)**2;
 for(const m of mobs){
  if(m.id==null||!(m.hp>0)||m.kind==='lamb'||m.state==='Hidden'||m.state==='Dead')continue;
  if(me.zone&&typeof m.z==='string'&&m.z!==me.zone)continue;
  const d=(m.x-me.x)**2+(m.y-me.y)**2;
  if(d<=range){nearest=m.id;range=d}
 }
 return nearest;
}
// Only a short press followed by a separate press counts as a dash.
export function sprintTap(){
 let down=null,first=null;
 return {
  press(now){
   if(down!==null)return false;
   down=now;
   const dash=first!==null && now-first<=300;
   first=null;
   if(dash)down=-Infinity;
   return dash;
  },
  release(now){
   first=down!==null&&now-down<=180?down:null;
   down=null;
  },
  reset(){down=first=null}
 };
}
