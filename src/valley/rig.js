const cache=new WeakMap();
export function animateHero(bones,pose,time){
  if(bones instanceof Map){
   if(!cache.has(bones))cache.set(bones,Array.from(bones.values()));
   bones=cache.get(bones);
  }
  const phase=pose.phase||0,weight=pose.weight??(pose.walk?1:0);
  const breath=Math.sin(time*.0026),wind=Math.sin(time*.0037)+.42*Math.sin(time*.0064);
  let w=weight*Math.sin(phase),hit=pose?.attack?Math.sin(Math.PI*pose.attack):0;
  const staff=pose.weapon?.endsWith('staff'),bow=pose.weapon?.endsWith('_bow');
  const musket=pose.weapon?.endsWith('_musket'),aim=bow||musket;
  const bend=pose.crouch?1:pose.jump||0;
  let react=pose?.react||0,dodge=pose?.dodge||0;
  for(let i=0;i<bones.length;i++){
   const b=bones[i],name=b.name;
   let s=name.startsWith('L_')?1:-1,x=0,y=0,z=0;
   if(name.endsWith('_Thigh'))x=s*w*.48-dodge*.48;
   const lift=weight*Math.max(0,s*Math.cos(phase));
   if(name.endsWith('_Thigh'))x-=.33*lift;
   if(name.endsWith('_Shin'))x=.76*lift+.09*weight+dodge*.65;
   if(name.endsWith('_Foot'))x=-.36*lift-.26*s*w;
   if(name==='Hips'){y=.095*w;z=.041*weight*Math.cos(phase)}
   if(name==='Spine'){y=-.16*w;x=.095*weight+.012*breath}
   if(name==='Neck'){x=-.055*weight-.014*breath;z=-.033*weight*Math.cos(phase)}
   if(name==='Head'){y=pose.guard?.46*Math.sin(time*.00079)*Math.cos(time*.00031):.045*w;x=.026*Math.sin(time*.0017)}
   if(name.endsWith('_Clavicle'))z=s*.018*breath;
   if(name.endsWith('_UpperArm')){x=-s*w*.40+dodge*.35;z=s===1?-.17:.39;if(s===1){x-=hit*1.15;z+=hit*.12}}
   if(name.endsWith('_Forearm'))x=s===1?-.19-hit*.48:-.085;
   if(name==='L_Hand'){z=.17;x=.19}
   if(name==='Chest'){x=hit*.12-react*.13-dodge*.18+.013*Math.sin(time*.0026);y=hit*.15}
   if(name==='Cape_01'){x=.09+.18*weight+.043*wind+hit*.08;z=.044*w}
   if(name==='Cape_02'){x=.045+.08*Math.sin(time*.0037-.92)+.12*weight*Math.sin(phase*2-.65);z=.053*wind}
   if(pose.crouch||pose.jump){

    if(name.endsWith('_Thigh'))x-=bend*.84;
    if(name.endsWith('_Shin'))x+=bend*1.42;
    if(name==='Chest')x+=bend*.2;
   }
   if(pose.block&&name==='R_Forearm')x=-1.1;
   if(pose.weapon){
    // Keep the wrist stable as the shoulder and elbow move.
    const swing=w*(staff||aim?.075:.16);
    const upper=-.22-swing+dodge*.22-hit*(aim?.94:staff?.65:1.18);
    const elbow=-.42-hit*(aim?.04:.23);
    if(name==='L_UpperArm'){x=upper;z=-.32+hit*.08}
    if(name==='L_Forearm')x=elbow;
    if(name==='L_Hand'){
     z=.32-hit*.08;
     x=-upper-elbow+(staff?.06+hit*.56:bow?0:musket?.22*(1-hit):hit*.72)-bend*.28;
    }
   }
   if(hit&&bow&&name==='R_UpperArm')x=-hit*.8;
   if(hit&&bow&&name==='R_Forearm')y=hit*.85;
   if((s===1?pose.weapon:pose.offhand)&&
      (name.endsWith('_Index')||name.endsWith('_Middle')||name.endsWith('_Ring')||name.endsWith('_Pinky')))z=-s*.95;
   if((s===1?pose.weapon:pose.offhand)&&name.endsWith('_Thumb'))z=s*.48;
   if(hit&&pose.cls==='destroyer'&&name==='Chest')y+=hit*.8;
   if(pose.blade){
    const sweep=hit*Math.cos(Math.PI*pose.attack),power=pose.heavy?1.3:1;
    if(name==='L_UpperArm'){x=.15;z=-.25}
    if(name==='L_Forearm')x=-.42;
    if(name==='R_UpperArm'){x=-.2-1.14*hit;z=.28+.6*sweep*power;y=-sweep*power}
    if(name==='R_Forearm'){x=-.38-.37*hit;y=.5*hit}
    if(name==='R_Hand')x=-.38+.68*hit;
    if(name==='Chest'){x=.24*hit;y=-.85*sweep*power}
   }
   if(pose.fishing){
    if(name.endsWith('_UpperArm')){x=-.51-pose.swing*.95;z=.31*s;y=.45*s}
    if(name.endsWith('_Forearm')){x=-.86;y=.38*s}
    if(name==='Chest')x=.08;
   }else if(pose.chopping){
    const swing=.5+.5*Math.cos(time*Math.PI/400);
    if(name==='Chest'){x=.12+.3*swing;y=.53-.98*swing}
    if(name==='R_UpperArm'){x=-2.2+1.26*swing;z=.36;y=.36-.68*swing}
    if(name==='R_Forearm')x=-.6+.44*swing;
    if(name==='R_Hand')x=-.35+.68*swing;
    if(name==='L_UpperArm')x=-.45;
    if(name==='L_Forearm')x=-.7;
   }else if(pose.work){
    if(name==='Chest')x=.84;
    if(name.endsWith('_Thigh'))x=-.64;
    if(name.endsWith('_Shin'))x=1;
    if(name.endsWith('_UpperArm'))x=-.48+.24*s*Math.sin(time*.012);
    if(name.endsWith('_Forearm'))x=-.55;
   }
   b.rotation.set(x,y,z);
  }
 }
