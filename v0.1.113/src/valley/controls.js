export const modes={
 shoulder:{yaw:-1.96,pitch:.255,distance:.89,help:'Shift · Koş　 Ctrl · Kaçın\nSol tık · Serbest nişan ve saldırı　 Sağ tık · Bıçak　 Boşluk · Zıpla\nAlt · Serbest bakış　 X · İmleç　 C · Çömel　 Q · Güçlü Atış　 E + WASD · Atılma　 R · Hançer'},
 iso:{yaw:Math.PI/8,pitch:.55,distance:.89,help:'Shift · Koş　 Ctrl · Kaçın\nSol tık · Yürü veya hedef seç　 Sağ tık · Avcı bıçağı　 Sağ sürükle · Kamerayı çevir\nBoşluk · Saldır　 Q · Yetenek　 E · Toplama   G · Erzakçı   3 · Pirzola　 T · Depo'}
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

