import { DynamicDrawUsage } from 'three';
import { elevation, mosaicRadius, throne, path } from '../valley/path.js';

// Walking uses a ramp. The visible floor has a raised mosaic, radial treads
// and rectangular stair slabs. Use their top faces, ignoring bevel grooves.
const stairs = [];
for (let i=2;i<path.length-1;i++) {
  const [,z,y]=path[i-1], [,end,top]=path[i];
  const n=Math.ceil(Math.max((top-y)/(z>path[6][1]?.215:.17),(z-end)/.68));
  stairs.push({z,end,y,depth:(z-end)/n,rise:(top-y)/n});
}
export function groundY(x,z) {
  const ax=Math.abs(x);
  let y=x*x+z*z<=mosaicRadius*mosaicRadius?35.012:35;
  if(z>=throne.z && z<=throne.z+throne.radius){
    const d=throne.radius-Math.hypot(x,z-throne.z);
    if(d>=0)y=Math.max(y,35+throne.rise*Math.min(throne.steps,1+Math.floor(d/throne.run)));
    if(ax<2.325 && z< -45.53)y=37.245;
    if(ax<2.085 && z< -45.9)y=37.475;
  }
  if(z>54 && ax<=2.4){
    for(let i=0;i<stairs.length;i++){
      const s=stairs[i];
      if(z<=s.z && z>s.end)return s.y+(Math.floor((s.z-z)/s.depth)+.5)*s.rise+(ax>1.87&&s.z<=66?.175:0);
    }
    return elevation(x,z);
  }
  return y;
}

// Same profile for instanced glyphs. Bake the island constants once so
// rotating glyphs never require per-frame CPU copies of the vertex grid.
export const groundShader=`
float groundY(vec2 p){
  float x=abs(p.x), z=p.y;
  float y=dot(p,p)<=${mosaicRadius*mosaicRadius}?35.012:35.;
  float dz=z-(${throne.z}.);
  if(dz>=0. && dz<=${throne.radius}){
    float d=${throne.radius}-length(vec2(x,dz));
    if(d>=0.)y=max(y,35.+${throne.rise}*min(${throne.steps}.,1.+floor(d/${throne.run})));
    if(x<2.325 && z< -45.53)y=37.245;
    if(x<2.085 && z< -45.9)y=37.475;
  }
  if(z>54. && x<=2.4){
    ${stairs.map(s=>`if(z<=${s.z.toFixed(3)} && z>${s.end.toFixed(3)})return ${s.y.toFixed(3)}+(floor((${s.z.toFixed(3)}-z)/${s.depth.toFixed(8)})+.5)*${s.rise.toFixed(8)}${s.z<=66?'+(x>1.87?.175:0.)':''};`).join('\n')}
    return 17.5;
  }
  return y;
}`;

export function prepareGround(mesh,order=4){
  mesh.renderOrder=order;
  Object.assign(mesh.material,{polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,
    transparent:true,depthWrite:false,depthTest:true});
  return mesh;
}

// Horizontal grid under an identity group. Keep the vertical scale at one.
export function placeGround(mesh,x,z,scaleX=1,scaleZ=scaleX,yaw=0,lift=.065){
  const pos=mesh.geometry.attributes.position;
  const data=mesh.userData;
  if(data.groundLift===lift && mesh.position.x===x && mesh.position.z===z &&
     mesh.scale.x===scaleX && mesh.scale.z===scaleZ && mesh.rotation.y===yaw)return;
  if(data.groundLift===undefined)pos.setUsage(DynamicDrawUsage);
  data.groundLift=lift;
  const y=groundY(x,z)+lift,c=Math.cos(yaw),s=Math.sin(yaw);
  mesh.position.set(x,y,z);
  mesh.rotation.y=yaw;
  mesh.scale.set(scaleX,1,scaleZ);
  for(let i=0;i<pos.count;i++){
    const u=pos.getX(i)*scaleX,v=pos.getZ(i)*scaleZ;
    pos.setY(i,groundY(x+c*u+s*v,z-s*u+c*v)+lift-y);
  }
  pos.needsUpdate=true;
  mesh.frustumCulled=false;
}
