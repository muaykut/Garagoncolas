import * as T from 'three';
import {Mesh,home,lantern,woodland,meadow,random,cask,MAT} from './models.js';
import {landscape,lampSites} from './landscape.js';
import {meshArrays} from './mesh-arrays.js';

export function village(scene:T.Scene, block:(x:number,z:number,w:number,d?:number)=>void){
  const art=landscape(scene), rand=random(101);
  const batch=(m:Mesh)=>{
    const geometry=new T.BufferGeometry();
    for(const [key,data] of Object.entries(meshArrays(m,true)))
      if(data)geometry.setAttribute(key,new T.BufferAttribute(data,3));
    return new T.Mesh(geometry,art.terrain);
  };
  const town=new Mesh();
  const floor=(x:number,z:number,w:number,d:number,y:number,kind:number,color:string)=>{
    town.material=kind;
    town.quad([x-w,y,z-d],[x-w,y,z+d],[x+w,y,z+d],[x+w,y,z-d],color);
    town.material=0;
  };
  floor(0,53,90,67,-.035,MAT.earth,'#73904b');
  floor(0,3,21,18,-.01,MAT.paving,'#aba18c');
  floor(0,-13,85,3,.001,MAT.stone,'#877e69');
  home(town,0,0,2.45);block(0,0,4.6,3.7);
  for(const side of [-1,1]){
    for(const z of [-6,4,15]){
      home(town,side*27,z,2);block(side*27,z,3.8,3.2);
    }
    for(const x of [7,11]){
      cask(town,side*x,3.5,1.15);block(side*x,3.5,.4);
    }
  }
  for(const [x,z] of lampSites){lantern(town,x,z);block(x,z,.26)}
  scene.add(batch(town));
  for(let i=-3;i<3;i++)for(let j=0;j<5;j++){
    const patch=new Mesh();
    for(let k=0;k<8;k++){
      const x=(i+rand())*24,z=(j+rand())*21-8;
      if(Math.abs(x)<32 && z<23 || Math.abs(x)<3 || Math.abs(z-32)<2)continue;
      woodland(patch,x,z,.86+rand()*.82,rand()<.65,j<3,rand);
      block(x,z,.33);
    }
    for(let k=0;k<290;k++){
      const x=(i+rand())*24,z=(j+rand())*21-8;
      if(Math.abs(x)<25 && z<21)continue;
      meadow(patch,x,0,z,.16+rand()*.38,rand);
    }
    if(patch.v.length)scene.add(batch(patch));
  }
  const tree=new Mesh();
  woodland(tree,0,0,1.25,true,true,rand);
  const pine=batch(tree);
  return {pine,atlas:art.atlas,update:art.update};
}
