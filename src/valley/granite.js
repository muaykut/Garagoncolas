import * as T from 'three';
import {photoSet} from './pbr-pool.js';
import {surface} from './surface-paint.js';

export function graniteGeometry(){
 const geometry=new T.IcosahedronGeometry(1,7);
 const {position:p,uv}=geometry.attributes;
 const colors=[];
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
  // Intersect the radial surface with inclined fracture planes.
  const plane=Math.max(.86,1.14*y+.16*x-.12*z,-y,Math.abs(x-.19*y),Math.abs(z+.21*x),
   .91*x+.68*z+.29*y,-.69*x-.72*z+.57*y);
  const seam=Math.abs(Math.sin(5*x+2*y-3*z+.24*Math.sin(8*z)));
  const r=.91/plane+.044*Math.sin(9*x+7*z)*Math.sin(8*y-4*x)-.065*Math.exp(-18*seam);
  p.setXYZ(i,x*r,.24+y*r*.78,z*r*.8);
  uv.setXY(i,uv.getX(i)*2,uv.getY(i));
  const light=.81+.15*Math.sin(7*x+5*z)*Math.cos(4*y)+.16*seam;
  colors.push(light*.93,light,light*1.04);
 }
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 geometry.computeVertexNormals();geometry.computeBoundingSphere();
 return geometry;
}

export function graniteMaterial(pool){
 return pool.material('granite',photoSet('mossy_rock'),{scale:.91,ao:.92,env:.62},()=>surface(false,1024),s=>{
  s.vertexShader='varying vec3 rockSite;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   rockSite=position;
   #ifdef USE_INSTANCING
    rockSite.xz+=instanceMatrix[3].xz;
   #endif
  `);
  s.fragmentShader='varying vec3 rockSite;\n'+s.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   float baseWet=1.-smoothstep(-.08,.53,rockSite.y+.13*(reliefHeight-.5));
   float channel=dot(rockSite.xz,vec2(1.1,.68))+.028*sin(4.*rockSite.y);
   float trails=smoothstep(.28,.89,.57*sin(23.*channel)+.43*cos(43.*channel+rockSite.y));
   float moss=smoothstep(.38,.88,trails*.64+baseWet*.38+.48*(1.-reliefHeight));
   diffuseColor.rgb*=mix(vec3(.97,1.,1.035),vec3(.48,.62,.34),moss);
   diffuseColor.rgb*=1.-.43*baseWet-.12*trails;
  `).replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   roughnessFactor=clamp(.85+.13*roughnessFactor-.055*baseWet,.85,.98);
  `);
 });
}