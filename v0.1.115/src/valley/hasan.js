import * as T from 'three';

// Cross sections measured on the supplied 1200 x 1599 reference.
// Each row gives height in the photo, centre, horizontal radius, depth and forward offset.
export const guard={name:'Kapı Ağası Enes',x:605,y:410};
export function makeHasan(){return buildFigure(false)}
export function makeGuard(){return buildFigure(true)}
function buildFigure(enes){
 const root=new T.Group(),texture=new T.TextureLoader().load(enes?'/enes.png':'/hasan.png');
 texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
 const cloth=new T.MeshStandardMaterial({map:texture,roughness:.88,side:T.DoubleSide});
 const scale=enes?2.12/985:1.89/1350;
 root.scale.setScalar(scale);
 function form(type,rows,side=1){
  const vertices=[],uv=[],index=[],steps=48;
  for(let j=0;j<rows.length;j++){
   const [y,c,w,d,z=0]=rows[j];
   for(let i=0;i<=steps;i++){
    const a=i*Math.PI*2/steps,s=Math.sin(a),f=Math.cos(a),x=c+w*s;
    let u=x,v=y,depth=d*f;
    if((type==='face'||type==='guardFace')&&f>0){
     const bump=(cx,cy,rx,ry)=>Math.exp(-(((x-cx)/rx)**2+((y-cy)/ry)**2));
     if(enes)depth+=14*bump(272,231,10,19)+5*bump(272,250,18,8);
     else depth+=21*bump(377,290,13,24)+9*bump(376,317,29,11)-6*(bump(351,267,15,10)+bump(403,267,15,10));
    }
    if(type==='ear'){u=324+3*s;v=293}
    if(type==='sleeve')u=c+.88*w*s;
    if(type==='jeans')u=c+.91*w*s;
    if(f<0&&enes){
     if(type==='guardFace'){u=272+s*26;v=150+(y-190)*.23}
     if(type==='tunic'){u=198+17*s;v=Math.max(355,Math.min(487,y))}
     if(type==='robe'){u=190+s*18;v=Math.min(786,y)}
     if(type==='hat'){u=238+s*12;v=141}
     if(type==='belt'){u=222+s*20;v=524}
    }
    if(f<0&&!enes){
     if(type==='face'){u=372+45*s;v=y<347?192+17*f:365}
     if(type==='coat'){u=260+34*s;v=Math.max(485,Math.min(817,y))}
     if(type==='neck'){u=375+24*s;v=383}
     if(type==='boot'){u=c+23*s;v=1462}
    }
    vertices.push((x-(enes?272:378))*side,(enes?1093:1515)-y,z+depth);
    uv.push(u/(enes?864:1200),1-v/(enes?1152:1599));
    if(j&&i){
     const k=j*(steps+1)+i,b=k-steps-1;
     if(side===1)index.push(b-1,k-1,k,b-1,k,b);
     else index.push(b-1,k,k-1,b-1,b,k);
    }
   }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(index);g.computeVertexNormals();
  const normal=g.attributes.normal;
  for(let i=0;i<normal.count;i+=steps+1){
   const n=new T.Vector3().fromBufferAttribute(normal,i).add(new T.Vector3().fromBufferAttribute(normal,i+steps)).normalize();
   normal.setXYZ(i,n.x,n.y,n.z);normal.setXYZ(i+steps,n.x,n.y,n.z);
  }
  const m=new T.Mesh(g,cloth);m.castShadow=m.receiveShadow=true;root.add(m);
 }
 if(enes){
  form('hat',[[109,272,1,2],[121,272,13,14],[125,272,55,52],[134,272,60,60],[167,272,53,61],[192,272,51,61],[200,272,42,52]]);
  form('guardFace',[[178,272,42,50],[199,272,47,55],[219,272,46,56],[236,272,44,55],[251,272,41,53],[268,272,35,45,6],[281,272,24,30,14],[291,272,22,22]]);
  form('tunic',[[268,272,31,33],[285,272,47,49],[304,272,86,64],[322,272,118,72],[369,272,108,80],[424,272,103,80],[480,272,98,75],[514,272,94,70]]);
  form('belt',[[497,272,96,78],[519,272,101,81],[554,272,97,79],[585,272,101,79]]);
  form('robe',[[560,272,90,73],[600,272,107,82],[670,272,120,92],[753,272,134,104],[803,272,144,110],[813,272,132,104],[814,272,1,1]]);
  for(const side of [1,-1]){
   form('arm',[[315,158,1,4],[327,154,19,34],[350,156,24,44],[402,139,34,42],[435,128,36,41],[462,120,32,35],[490,105,31,34],[530,88,26,31],[581,71,20,26],[598,68,18,20]],side);
   form('hand',[[585,68,16,18],[613,67,20,17],[634,64,16,14],[659,60,9,9],[673,70,2,3]],side);
   form('hand',[[611,81,5,9,8],[633,85,6,6,11],[646,86,3,4,12]],side);
   form('leg',[[762,208,39,54],[816,208,50,55],[864,205,51,54],[885,201,35,41],[947,197,29,36],[1008,193,24,32],[1036,190,26,33],[1067,179,36,66,28],[1085,176,37,74,32],[1090,171,32,70,34],[1092,171,1,1,34]],side);
  }
  form('pouch',[[558,174,12,10,62],[567,174,26,21,68],[616,172,26,22,71],[630,173,17,9,72],[632,173,1,1,72]]);
  form('sword',[[521,321,4,4,84],[529,321,10,11,90],[573,343,9,10,98],[594,355,13,13,100],[634,382,13,12,103],[686,414,10,10,100],[747,458,10,10,94],[772,487,7,7,91],[776,490,1,1,91]]);
  const gold=new T.MeshStandardMaterial({color:0xcd9b46,roughness:.48,metalness:.48});
  const hilt=new T.Mesh(new T.CylinderGeometry(3,4,57,10),gold);
  hilt.position.set(81,509,110);hilt.rotation.z=-.78;root.add(hilt);
  root.name=guard.name;
  root.userData.release=()=>{root.children.forEach(m=>m.geometry.dispose());gold.dispose();texture.dispose();cloth.dispose()};
  return root;
 }
 form('face',[[166,379,1,1],[173,379,29,39],[190,379,53,70],[213,379,65,83],[250,379,66,88],[267,378,64,87],[282,378,64,86],[296,378,63,84],[314,378,60,82],[332,378,55,77],[350,378,49,66,8],[367,378,38,47,24],[378,378,21,27,43],[382,378,1,1,47]]);
 form('neck',[[319,378,42,52],[375,378,46,59],[421,378,64,59]]);
 form('coat',[[363,378,54,58],[383,378,87,75],[411,378,147,91],[437,378,161,97],[492,378,151,109],[550,378,145,116],[641,378,136,106],[728,378,138,107],[801,378,145,112],[844,378,146,115],[859,378,134,108],[861,378,1,1]]);
 form('jeans',[[819,378,123,93],[865,378,141,100],[924,378,141,99],[955,378,121,88],[968,378,1,1]]);
 for(const side of [1,-1]){
  form('ear',[[271,315,1,2],[280,314,9,13],[297,314,8,14],[310,317,2,3]],side);
  form('sleeve',[[415,235,1,2],[427,225,29,35],[459,208,47,54],[505,190,51,56],[582,163,49,54],[629,139,45,48],[664,131,46,49],[728,111,42,45],[787,99,34,40],[819,96,29,36],[823,96,1,1]],side);
  form('hand',[[804,96,25,29],[835,95,28,26],[862,92,28,23],[899,86,17,17],[926,94,8,9],[930,96,1,1]],side);
  form('hand',[[848,111,7,14,9],[873,117,9,11,13],[891,120,6,9,17],[894,120,1,1,17]],side);
  form('jeans',[[853,304,63,79],[936,302,70,86],[997,295,67,81],[1099,279,61,69],[1151,272,57,63],[1196,270,57,60],[1242,272,53,62],[1335,277,47,51],[1370,278,49,53],[1404,280,44,49],[1410,280,1,1]],side);
  form('boot',[[1384,279,34,42],[1412,276,40,55],[1445,262,47,72,15],[1479,249,53,92,33],[1498,248,54,95,34],[1510,248,51,93,34],[1513,248,1,1,33]],side);
 }
 root.name='Demirci Hasan';
 root.userData.release=()=>{root.children.forEach(m=>m.geometry.dispose());texture.dispose();cloth.dispose()};
 return root;
}
