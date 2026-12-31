import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {mineSites} from '../../shared/mine-sites.js';
import {lootConfig} from '../../shared/loot.js';
import {terrainHeight} from './world-geometry.js';

function cluster(base,parts){
 const pieces=parts.map(([x,y,z,w,h,d,angle])=>base.clone().scale(w,h,d).rotateZ(angle).rotateY(x*3).translate(x,y,z));
 const result=mergeGeometries(pieces);
 for(const g of pieces)g.dispose();
 base.dispose();return result;
}
function prototype(v){
 const rank=lootConfig.profiles.findIndex(p=>p.name===v.rarity);
 const tint=lootConfig.profiles[rank].color;
 const height=[.58,.81,1.05,0,0,1.24][rank];
 const body=cluster(rank===1?new T.DodecahedronGeometry():new T.IcosahedronGeometry(1,rank?0:1),[
 [0,.17,0,.8,height,.73,.16],[-.51,.12,.14,.52,height*.75,.56,.47],
 [.45,.11,-.2,.58,height*.7,.6,-.34],[.35,.04,.51,.45,.33,.37,.4],
 [-.92,.09,-.22,.29,.21,.23,-.22],[.7,.09,.64,.23,.18,.28,.38],
 [.84,.1,.29,.22,.25,.28,-.51],[-.45,.09,-.7,.28,.22,.25,.23]]);
 const stone=new T.Mesh(body,new T.MeshStandardMaterial({color:rank===0?0x786459:rank===1?0x494e54:0x353346,flatShading:true,roughness:.94}));
 const pieces=[];
 for(let i=0;i<13;i++){
  const a=i*2.4,r=.18+.47*(i%4)/3;
  const x=Math.cos(a)*r,z=Math.sin(a)*r;
  pieces.push([x,.15+height*(.86-.68*r),z,rank===1?.063:.13,rank===0?.17:rank===1?.41:.32+height*(i%3)*.15,rank===1?.08:.15,-x*.96]);
 }
 const gem=cluster(rank===0?new T.DodecahedronGeometry():new T.OctahedronGeometry(),pieces);
 const metal=new T.Mesh(gem,new T.MeshStandardMaterial({color:rank?tint:0xd1814c,emissive:rank?tint:0x9a4920,emissiveIntensity:rank<2?.11:.31,metalness:.44,roughness:.33,flatShading:true}));
 const geo=new T.BufferGeometry(),xyz=[];
 for(let i=0;i<(rank>=2?14:5);i++)xyz.push(.68*Math.sin(i*8),i*.065,.68*Math.cos(i*8));
 geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
 const dust=new T.Points(geo,new T.PointsMaterial({size:rank>=2?.054:.034,color:tint,transparent:true,opacity:rank>=2?.85:.49,depthWrite:false,blending:T.AdditiveBlending}));
 const group=new T.Group();group.add(stone,metal,dust);
 if(rank>=2){
  const glow=new T.Mesh(new T.IcosahedronGeometry(1,1),new T.ShaderMaterial({
   transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{tint:{value:new T.Color(tint)}},
   vertexShader:'varying float fade;void main(){vec4 p=modelViewMatrix*vec4(position,1.);fade=pow(max(0.,dot(normalize(normalMatrix*normal),normalize(-p.xyz))),2.);gl_Position=projectionMatrix*p;}',
   fragmentShader:'uniform vec3 tint;varying float fade;void main(){gl_FragColor=vec4(tint,.15*fade);}'
  }));
  glow.position.y=.6;glow.scale.set(1.22,height+.42,1.22);group.add(glow);
 }
 return group;
}
export class Mines{
 constructor(scene){
  this.cache=new Map();
  this.nodes=mineSites.map(site=>{
   if(!this.cache.has(site.vein))this.cache.set(site.vein,prototype(site.vein));
   const obj=this.cache.get(site.vein).clone();
   obj.position.set(site.a,terrainHeight(site.a,site.b)-.09,site.b);
   obj.rotation.y=site.x*.37;scene.add(obj);
   return {site,obj,next:0};
  });
 }
 sync(data){
  const empty=new Set(data?.me.life?.depleted);
  const jobs=new Map();
  for(const p of data?.players||[])if(p.work?.mining)jobs.set(p.work.mining,p.work);
  const local=data?.me.life?.job;
  if(local?.mining)jobs.set(local.mining,local);
  for(const n of this.nodes){
   const {obj,site}=n,spent=empty.has(site.id);
   if(n.spent!==spent)n.next=0;
   n.spent=spent;n.job=jobs.get(site.id);n.at=performance.now();
   obj.children[1].visible=!spent;
   if(spent)for(let i=2;i<obj.children.length;i++)obj.children[i].visible=false;
   const progress=n.job?.progress||0;
   obj.scale.set(spent?.74:1,spent?.23:1-Math.floor(progress*5)*.07,spent?.74:1);
   if(!n.job)obj.rotation.z=0;
  }
 }
 update(t,camera){
  for(const n of this.nodes){
   const {obj,site,job}=n;
   if(t<n.next&&!job)continue;
   const dist=camera.position.distanceTo(obj.position);
   n.next=t+(dist>24?180:0);
   obj.visible=dist<54;
   if(!obj.visible)continue;
   const dust=obj.children[2],phase=t*.001+site.a;
   dust.visible=!n.spent&&dist<14;
   if(obj.children[3])obj.children[3].visible=!n.spent&&dist<11;
   dust.rotation.y=phase*.5;dust.position.y=.3+.37*(phase-Math.floor(phase));
   if(job){
    const dt=(job.progress*job.duration+performance.now()-n.at-442)%600;
    obj.rotation.z=dt>=0&&dt<160?.046*Math.sin(dt*.11)*(1-dt/160):0;
   }
  }
 }
 dispose(){
  for(const n of this.nodes)n.obj.removeFromParent();
  for(const root of this.cache.values())for(const o of root.children){o.geometry.dispose();o.material.dispose()}
  this.cache.clear();this.nodes=[];
 }
}
