export function animateHero(bones,pose,time){
  let w=pose?.walk?Math.sin(pose.phase||0):0,hit=pose?.attack?Math.sin(Math.PI*pose.attack):0;
  let react=pose?.react||0,dodge=pose?.dodge||0;
  for(let [name,b] of bones){
   let s=name.startsWith('L_')?1:-1,x=0,y=0,z=0;
   if(name.endsWith('_Thigh'))x=s*w*.48-dodge*.48;
   if(name.endsWith('_Shin'))x=Math.max(0,-s*w)*.32+dodge*.65;
   if(name.endsWith('_UpperArm')){x=-s*w*.40+dodge*.35;z=s===1?-.17:.39;if(s===1){x-=hit*1.15;z+=hit*.12}}
   if(name.endsWith('_Forearm'))x=s===1?-.19-hit*.48:-.085;
   if(name==='L_Hand'){z=.17;x=.19}
   if(name==='Chest'){x=hit*.12-react*.13-dodge*.18+.013*Math.sin(time*.0026);y=hit*.15}
   if(name==='Cape_01')x=Math.abs(w)*.05+hit*.05;
   if(pose.crouch||pose.jump){
    const bend=pose.crouch?1:pose.jump;
    if(name.endsWith('_Thigh'))x-=bend*.84;
    if(name.endsWith('_Shin'))x+=bend*1.42;
    if(name==='Chest')x+=bend*.2;
   }
   if(pose.block&&name==='R_Forearm')x=-1.1;
   if(hit&&pose.cls==='ranger'&&name==='R_UpperArm')x=-hit*1.35;
   if(hit&&['occultist','arcanist'].includes(pose.cls)&&name==='L_Hand')x+=hit*.85;
   if(hit&&pose.cls==='destroyer'&&name==='Chest')y+=hit*.8;
   if(pose.work){
    if(name==='Chest')x=.84;
    if(name.endsWith('_Thigh'))x=-.64;
    if(name.endsWith('_Shin'))x=1;
    if(name.endsWith('_UpperArm'))x=-.48+.24*s*Math.sin(time*.012);
    if(name.endsWith('_Forearm'))x=-.55;
   }
   b.rotation.set(x,y,z);
  }
 }
