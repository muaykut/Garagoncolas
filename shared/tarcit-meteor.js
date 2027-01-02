// Seconds from the server epoch in event.start. The renderer and simulation
// sample the same flight, warning, impact and swept shock front.
export const meteor=Object.freeze({
 count:12,rise:1.25,height:7.5,warning:1.65,fall:.72,interval:.19,radius:3.6,
 descent:5.15,landing:6.15,end:7.65,centerRadius:6,waveSpeed:40,waveWidth:.7
});
export const impactAt=i=>meteor.rise+meteor.warning+i*meteor.interval;
const clamp=t=>Math.max(0,Math.min(1,t));
const smooth=t=>t*t*(3-2*t);
export function meteorPose(e,age,out){
 const up=smooth(clamp(age/meteor.rise));
 const t=clamp((age-meteor.descent)/(meteor.landing-meteor.descent));
 const travel=smooth(t);
 out.x=e.x*(1-travel);out.z=e.z*(1-travel);
 out.y=e.y+(35-e.y)*travel+meteor.height*up*(1-t*t);
 return out;
}
