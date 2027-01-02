import {GreatSwordRun} from '../boss/GreatSwordRun.js';
import {TarcitWeaponDraw} from '../boss/TarcitWeaponDraw.js';
import {TarcitPoseBlend} from '../boss/TarcitPoseBlend.js';
import {grab as grabTiming,grabHeight} from '../../shared/tarcit-phase2.js';
import {repulsePhase} from '../../shared/tarcit-repulse.js';
import {footTarget} from '../boss/tarcit-gait.js';
import {mountKnight} from '../boss/tarcit-skin.js';
import {attackPose,weaponPose} from '../boss/tarcit-poses.js';
import * as T from 'three';

// The atlas is the unmodified 1344 × 756 character sheet. The coordinates below
// are in pixels, in the artist's front, back and detail views.
const PI = Math.PI, sin = Math.sin, cos = Math.cos;
const mix = T.MathUtils.lerp;
const ease = (x, a=0, b=1) => T.MathUtils.smoothstep(x,a,b);
const down = new T.Vector3(0,-1,0);

export function createTarcit(scene) {
  const root = new T.Group();
  root.name = 'Tarcıt';
  scene.add(root);
  function joint(parent,name,x=0,y=0,z=0) {
    const g = new T.Group();
    g.name=name;
    parent.add(g);
    g.position.set(x,y,z);

    return g;
  }

  const chest=joint(root,'Spine'),head=joint(chest,'Head',0,.96,.015);
  const cape=joint(chest,'Mantle',0,.83,-.225);
  const sword=joint(root,'Runic greatsword');
  const drawRig=new TarcitWeaponDraw(root,sword,chest);
  const grips=[joint(sword,'hand_grip_R_ik',0,-.141,0),joint(sword,'hand_grip_L_ik',0,.129,0)];
  const limbs=[];
  for(const side of [-1,1]){
    const upper=joint(root,'Upper arm'),arm=joint(root,'Vambrace'),hand=joint(root,'Gauntlet');
    const thigh=joint(root,'Cuisses'),calf=joint(root,'Greaves'),foot=joint(root,'Sabatons');
    limbs.push({side,upper,arm,hand,thigh,calf,foot});
  }
  let rune;
  function fallback(){
  // Build tangent-space relief and packed occlusion/roughness once on load.
  const relief=new T.DataTexture(),surfaceData=new T.DataTexture();
  function bakeSurface(texture){
    const {width:w,height:h}=texture.image;
    const canvas=document.createElement('canvas');
    canvas.width=w;canvas.height=h;
    const ctx=canvas.getContext('2d');
    ctx.drawImage(texture.image,0,0);
    const src=ctx.getImageData(0,0,w,h).data;
    const light=new Uint8Array(w*h), normals=new Uint8ClampedArray(src.length), packed=new Uint8ClampedArray(src.length);
    for(let i=0;i<light.length;i++)light[i]=(src[i*4]+2*src[i*4+1]+src[i*4+2])>>2;
    for(let i=0;i<light.length;i++){
      const l=light[i-1]??light[i],r=light[i+1]??light[i],t=light[i-w]??light[i],b=light[i+w]??light[i];
      const k=i*4,dx=(l-r)*.006,dy=(b-t)*.006,n=127/Math.sqrt(1+dx*dx+dy*dy);
      normals[k]=128+dx*n;normals[k+1]=128+dy*n;normals[k+2]=128+n;normals[k+3]=255;
      packed[k]=255-Math.max(0,(l+r+t+b)*.25-light[i])*2;
      packed[k+1]=255-light[i]*.25;packed[k+3]=255;
    }
    function upload(map,bytes){
      map.image={width:w,height:h,data:new Uint8Array(bytes.buffer)};
      map.flipY=true;map.generateMipmaps=true;map.magFilter=T.LinearFilter;
      map.minFilter=T.LinearMipmapLinearFilter;map.anisotropy=4;map.needsUpdate=true;
    }
    upload(relief,normals);upload(surfaceData,packed);
  }
  const atlas = new T.TextureLoader().load(new URL('./tarcit-atlas.png', import.meta.url).href,bakeSurface);
  atlas.colorSpace = T.SRGBColorSpace;
  atlas.anisotropy = 4;
  atlas.minFilter = T.LinearMipmapLinearFilter;
  const materials = [];
  function material(color, metalness, roughness, map=null, glow=0) {
    const m = new T.MeshStandardMaterial({ color, metalness, roughness, map,
      side:T.DoubleSide, emissive:glow });
    if(map){
      m.normalMap=relief;m.normalScale.setScalar(metalness>.3?.52:.22);
      m.roughnessMap=surfaceData;m.aoMap=surfaceData;m.aoMapIntensity=.55;
    }
    materials.push(m);
    return m;
  }
  const steel = material(0xffffff,.42,.38,atlas);
  const cloth = material(0xffffff,.03,.84,atlas);
  const skin = material(0xfff3ea,.02,.62,atlas);
  const bronze = material(0xd4a356,.65,.33,null,0x251305);
  const dark = material(0x25222a,.5,.47);
  const hair = material(0x211811,.04,.8);
  const blade = material(0xfff5da,.42,.27,atlas,0x3a2109);
  rune = material(0xffcf6b,.34,.3,null,0xff9514);
  const gem = material(0x294b61,.62,.2,null,0x092237);

  // Batch the surfaces on each rigid bone at construction time.
  const batches = new Map();
  function surface(g,m,cols,rows,point) {
    if (!batches.has(g)) batches.set(g,new Map());
    const parts = batches.get(g);
    if (!parts.has(m)) parts.set(m,{xyz:[],uv:[],idx:[]});
    const {xyz,uv,idx} = parts.get(m);
    for(let i=0;i<=rows;i++) for(let j=0;j<=cols;j++) {
      const [x,y,z,u=0,v=0] = point(j/cols,i/rows,i,j);
      const k = xyz.length/3;
      xyz.push(x,y,z);
      uv.push(u/1344,1-v/756);
      if(i && j) idx.push(k-cols-2,k-cols-1,k, k-cols-2,k,k-1);
    }
  }
  // Horizontal sections, bottom to top. Front projection follows the changing
  // width of the section so the artwork stays registered on curved plate.
  function loft(g,m,profile,cx=0,x=0,z=0,n=24) {
    surface(g,m,n,profile.length-1,(s,t,i)=>{
      const [y,w,d,v,u,dz=0,dx=0] = profile[i];
      const a=(s-.5)*2*PI;
      return [x+dx+w*sin(a), y, z+dz+d*cos(a),cx+(u||0)*sin(a),v];
    });
  }
  function bead(g,m,x,y,z,w,h,d,n=10) {
    surface(g,m,n,6,(s,t)=>{
      const a=2*PI*s,b=PI*(t-.5);
      return [x+w*sin(a)*cos(b),y+h*sin(b),z+d*cos(a)*cos(b)];
    });
  }
  function tube(g,m,points,r,n=5) {
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    const count=(points.length-1)*3;
    const frame=path.computeFrenetFrames(count,false);
    surface(g,m,n,count,(s,t,i)=>{
      const p=path.getPointAt(t).addScaledVector(frame.normals[i],r*cos(2*PI*s))
        .addScaledVector(frame.binormals[i],r*sin(2*PI*s));
      return [p.x,p.y,p.z];
    });
  }
  function rim(g,y,w,d,r=.013,x=0,z=0) {
    loft(g,bronze,[[y-r,w,d],[y,w+r,d+r],[y+r,w,d]],0,x,z);
  }
  loft(chest,steel,[
    [-.22,.26,.175,371,46],[-.08,.36,.22,349,55],[.10,.32,.225,322,50],
    [.28,.36,.245,305,54],[.52,.456,.296,274,55],[.68,.48,.26,250,48],
    [.80,.425,.222,230,35],[.91,.20,.16,215,23],[.94,.008,.008,213,15]
  ],231);
  loft(chest,cloth,[[-.84,.125,.04,506,14,.29],[-.42,.147,.054,432,17,.27],[-.08,.16,.055,366,20,.19]],231);
  loft(chest,cloth,[[-.12,.36,.244,364,48],[-.04,.372,.245,347,51],[.05,.343,.236,330,52]],609);
  rim(chest,.05,.344,.235,.008);
  rim(chest,-.12,.36,.244,.009);
  bead(chest,bronze,0,-.04,.253,.092,.082,.026);
  bead(chest,dark,0,-.04,.27,.065,.057,.024);
  bead(chest,bronze,0,-.04,.29,.036,.039,.014);
  loft(chest,dark,[[.78,.285,.22],[.89,.225,.205],[1.03,.154,.153]]);
  rim(chest,.87,.24,.21);
  for(const s of [-1,1]) {
    tube(chest,bronze,[[0,.57,.30],[s*.12,.665,.26],[s*.195,.59,.27],[s*.134,.544,.29],[s*.108,.59,.298]],.012);
    tube(chest,bronze,[[0,.57,.30],[s*.165,.39,.265],[s*.355,.267,.077]],.009);
    tube(chest,bronze,[[0,.68,.27],[s*.226,.748,.216],[s*.365,.84,.107],[s*.33,1.012,-.075]],.016);
    bead(chest,bronze,s*.287,.69,.238,.096,.096,.037);
    bead(chest,dark,s*.287,.69,.265,.077,.077,.028);
    bead(chest,bronze,s*.287,.69,.286,.053,.053,.02);
    for(let j=0;j<10;j++) bead(chest,bronze,s*.287+.071*cos(j*.628),.69+.071*sin(j*.628),.289,.01,.01,.009,6);
  }
  // Nose, brow, cheeks and beard share a continuous surface with the portrait.
  const face=[
    [-.028,.021,.045,343,12,.058],[.00,.111,.122,334,32,.023],[.076,.164,.164,308,47,.008],
    [.105,.174,.178,298,50],[.146,.18,.18,285,51],[.17,.185,.178,276,52],
    [.217,.19,.174,261,52],[.25,.189,.19,250,52],[.32,.18,.181,227,49],
    [.395,.145,.15,203,44],[.44,.01,.01,187,6]
  ];
  surface(head,skin,56,face.length-1,(u,v,i)=>{
    const [y,w,d,py,px,z=0]=face[i],a=(u-.5)*PI*2;
    const nose=[0,0,.006,.013,.047,.039,.016,.003,0,0,0][i];
    return [w*sin(a),y,z+d*cos(a)+nose*Math.exp(-a*a*18),1206+px*sin(a),py];
  });
  bead(head,hair,0,.21,-.077,.22,.26,.162,20);
  for(const s of [-1,1]) {
    bead(head,hair,.181*s,.214,-.017,.043,.145,.099);
    for(let j=0;j<8;j++) {
      const a=s*(1.24+j*.25),x=.202*sin(a),z=.189*cos(a);
      tube(head,hair,[[.7*x,.392,.7*z],[x,.278,z],[1.09*x,.18,z-.023],[.99*x,.071,z-.047],[1.13*x,-.014-.035*sin(j),z-.061]],.032);
    }
  }
  loft(head,steel,[[.293,.209,.206,234,55],[.328,.219,.218,219,57],[.38,.222,.22,201,58]],1206);
  rim(head,.295,.211,.207,.009);
  rim(head,.368,.218,.218,.008);
  for(let i=0;i<10;i++) {
    const a=i*PI/5, h=i===0?.548:i%2?.47:.515;
    const x=.216*sin(a),z=.216*cos(a);
    loft(head,bronze,[[.338,.055,.045],[.40,.036,.031],[h,.001,.001,0,0,z*.14,x*.14]],0,x,z,6);
    bead(head,gem,x*1.14,.354,z*1.14,.019,.035,.017,6);
  }
  // Curved velvet panels and embroidered edges, with the back elevation
  // mapped across the outside. The hem trails behind the shoulders in flight.
  function panel(u,t) {
    const a=2*u-1;
    return [a*(.45+.45*t),-2.37*t+.09*a*a*t,-.035-.25*t+.24*a*a+.049*cos(11*PI*u)*t,950+(.5-u)*(62+84*t),250+t*(343-25*a*a)];
  }
  surface(cape,cloth,40,18,(u,t)=>panel(u,t));
  for(const u of [0,1]) tube(cape,bronze,Array.from({length:10},(_,i)=>panel(u,i/9).slice(0,3)),.017);
  tube(cape,bronze,Array.from({length:41},(_,i)=>panel(i/40,1).slice(0,3)),.012);
  for(const {side,upper,arm,hand,thigh,calf,foot} of limbs){
    loft(upper,steel,[[-.51,.108,.108,335,14],[-.325,.125,.13,302,15],[-.24,.142,.145,287,17],[0,.144,.15,249,20]],733);
    loft(upper,steel,[[-.22,.192,.195,262,20],[-.147,.216,.215,251,25],[-.04,.209,.219,235,25],[.083,.154,.177,218,18],[.135,.012,.015,211,2]],716,.028*side);
    rim(upper,-.216,.193,.194,.012,.028*side);
    for(let i=0;i<2;i++) rim(upper,-.275-i*.062,.15-i*.009,.151-i*.009,.008);
    bead(arm,dark,0,0,0,.133,.132,.135);
    loft(arm,steel,[[-.47,.086,.085,545,15],[-.394,.094,.097,531,17],[-.121,.132,.132,493,22],[-.052,.147,.146,473,20],[0,.121,.12,466,14]],1253);
    rim(arm,-.12,.132,.132);
    rim(arm,-.437,.094,.092,.008);
    bead(hand,dark,0,0,0,.112,.125,.102);
    for(let j=0;j<4;j++){
      const y=.079-j*.052;
      loft(hand,steel,[[y-.024,.085,.065,574,14],[y,.10,.079,565,16],[y+.022,.084,.061,558,13]],1231,0,.052,12);
    }
    bead(hand,dark,-side*.079,.041,.106,.041,.071,.049);
    loft(thigh,steel,[[-.752,.126,.129,483,17],[-.526,.156,.161,451,23],[-.29,.181,.193,404,25],[.065,.189,.193,364,24]],177);
    loft(thigh,steel,[[-.459,.186,.201,433,23],[-.214,.196,.211,394,26],[.02,.177,.189,361,22]],178);
    rim(thigh,-.46,.185,.201,.009);
    loft(calf,steel,[[-.725,.113,.124,609,15],[-.622,.097,.108,586,13],[-.341,.129,.145,549,18],[-.185,.151,.163,523,19],[0,.139,.149,494,19],[.105,.062,.083,477,10]],178);
    loft(calf,steel,[[-.191,.061,.062,531,10,.092],[-.07,.149,.111,511,17,.093],[.05,.141,.10,488,17,.093],[.131,.01,.015,474,1,.093]],178);
    rim(calf,-.186,.152,.167,.01);
    rim(calf,-.637,.106,.116,.009);
    loft(foot,steel,[[-.154,.13,.244,639,19,.106],[-.105,.133,.248,630,20,.108],[-.043,.12,.198,622,18,.071],[.057,.104,.117,603,14]],159);
    loft(foot,dark,[[-.166,.126,.24,0,0,.106],[-.134,.132,.247,0,0,.106]]);
  }

  loft(sword,steel,[[-.293,.035,.035,530,5],[.224,.038,.038,468,5]],1156);
  loft(sword,bronze,[[.202,.044,.044],[.266,.073,.064],[.354,.001,.001]],0,0,0,8);
  for(let i=0;i<5;i++) rim(sword,-.219+i*.09,.036,.036,.005);
  loft(sword,blade,[[-2.01,.001,.001,640,1],[-1.87,.067,.025,614,8],[-.68,.085,.036,408,10],[-.59,.123,.042,392,13],[-.548,.098,.046,383,10],[-.381,.077,.048,362,9],[-.27,.112,.044,351,13]],231,0,0,8);
  for(const s of [-1,1]) {
    tube(sword,bronze,[[0,-.27,0],[s*.103,-.242,0],[s*.235,-.231,0],[s*.29,-.27,0]],.033,8);
    bead(sword,bronze,s*.288,-.268,0,.046,.054,.049,6);
    tube(sword,rune,[[0,-.333,s*.048],[0,-.61,s*.044],[0,-1.79,s*.026]],.009);
    for(let j=0;j<9;j++){
      const y=-.501-j*.131,z=s*(.045-j*.0023);
      tube(sword,rune,[[-.021,y+.035,z],[.023,y,z],[0,y-.023,z]],.005,4);
    }
  }
  bead(sword,bronze,0,-.26,0,.104,.101,.069,8);
  bead(sword,gem,0,-.26,.061,.039,.061,.023,6);
  for(const [g,parts] of batches) for(const [m,b] of parts) {
    const geo=new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(b.xyz,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));
    geo.setIndex(b.idx);
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    const mesh=new T.Mesh(geo,m);
    mesh.castShadow=true;
    mesh.receiveShadow=true;
    g.add(mesh);
  }
  batches.clear();
  return ()=>{
    root.traverse(obj=>obj.geometry?.dispose());
    for(const m of materials) m.dispose();
    atlas.dispose();relief.dispose();surfaceData.dispose();
  };
  }
  const knight=mountKnight({root,chest,head,cape,sword,limbs,fallback});
  const axis=new T.Vector3(), bend=new T.Vector3(), segment=new T.Vector3();
  const start=new T.Vector3(),end=new T.Vector3(),grip=new T.Vector3();
  function chain(a,b,span,px,py,pz){
    axis.subVectors(end,start);
    const d=Math.max(.0001,axis.length());
    axis.divideScalar(d);
    bend.set(px,py,pz);
    bend.addScaledVector(axis,-bend.dot(axis)).normalize();
    a.position.copy(start);
    b.position.copy(start).addScaledVector(axis,d*.5).addScaledVector(bend,Math.sqrt(Math.max(0,span*span-d*d*.25)));
    a.quaternion.setFromUnitVectors(down,segment.subVectors(b.position,start).normalize());
    b.quaternion.setFromUnitVectors(down,segment.subVectors(end,b.position).normalize());
    a.scale.y=b.scale.y=Math.max(1,d/(2*span));
  }
  const runClip=new GreatSwordRun();
  const motion={},blend=new TarcitPoseBlend();
  function pose(phase,t,time,plant=0) {
    const divine=phase==='divinePrep'||phase==='divineFlight'||phase==='divineImpact';
    const grab=phase==='grabPrep'||phase==='grabReach'||phase==='grabLift'||phase==='grabSlam'||phase==='grabRecover'||phase==='grabMiss';
    const roar=phase===repulsePhase;
    const open=roar?ease(t,.01,.23)*(1-ease(t,.82,1)):0;
    const m=attackPose(roar||divine||grab?'ready':phase,t,motion,time);
    runClip.update(phase,t,time);
    m.plant=plant;
    if(phase==='seated'||roar||divine||grab){
      if(blend.phase!==null)blend.reset();
    }else blend.sample(m,phase,time);
    const raised=phase==='divinePrep'?ease(t):phase==='divineFlight'?1-ease(t,.47,.86):0;
    const planted=phase==='divineImpact'?1-ease(t,.33,1):0;
    const overhead=phase==='divineFlight'?1:raised+planted;
    // Stay low for the first 100 ms of impact. A miss releases directly from the reach.
    const recovering=phase==='grabRecover';
    const release=recovering?1-ease(t,.1/grabTiming.recover,1):phase==='grabMiss'?1-ease(t):1;
    const free=grab?(phase==='grabPrep'?ease(t):release):0;
    const reach=grab?(phase==='grabPrep'?0:phase==='grabReach'?ease(t):release):0;
    const held=phase==='grabLift'?grabHeight(t*grabTiming.lift):
      phase==='grabSlam'?grabHeight(grabTiming.lift+t*grabTiming.slam):0;
    const slam=phase==='grabSlam'?1-held:recovering?release:0;
    if(divine){
      m.yaw*=1-overhead;
      m.dip+=.19*raised*(phase==='divinePrep'?1:1-ease(t,0,.15));
    }else if(grab){
      m.yaw=mix(m.yaw,.1,free)-.66*reach+.09*held-.06*slam;
      m.dip+=.09*free+.23*reach-.30*held+.51*slam;
      m.lean+=.11*free+.41*reach-.14*held+.57*slam;
      m.cloak+=.24*reach+.29*slam;
    }
    sword.visible=!roar||open<.055;
    if(roar){
      m.dip=m.lean=m.run=m.sway=m.pelvis=m.shift=0;
      m.yaw*=1-open;
    }
    const ascending=phase==='meteorRise';
    const seated=phase==='seated',rise=phase==='rise',draw=ascending||phase==='draw',leap=phase==='leap',hit=phase==='impact';
    const sit=seated?1:rise?1-ease(t,.04,.75):0;
    // Seat lip is 0.87 m ahead of the encounter origin. Keep the hips on
    // the cushion, but let the knees and greaves clear its projecting edge.
    const seatZ=seated?.43:rise?.43*(1-ease(t)):0;
    const pull=seated||rise?0:draw?ease(t,.08,.92):1;
    const land=phase==='divineFlight'?ease(t,.78,1):phase==='divineImpact'?1-ease(t,.13,.71):
      leap?ease(t,.67,1):hit?1-ease(t,.22,1):0;
    const flight=phase==='divineFlight'?sin(PI*t):ascending?sin(.32*PI*ease(t)):leap?sin(t*PI):0;
    let lift=0;
    const crouch=ascending?0:draw?ease(t,.69,1):leap?1-ease(t,0,.18):0;
    const breath=.009*sin(time*2.19);
    const lean=rise?.48*sin(PI*t):0;
    const height=1.74-.135*sit-.64*land-.235*crouch-.113*lean-m.dip;
    chest.position.set(m.sway,height+breath,seatZ-.115*land);
    chest.rotation.z=head.rotation.z=0;
    chest.rotation.x=-.074*sit+lean+.45*land+.24*flight+.16*crouch;
    chest.rotation.x+=m.lean;chest.rotation.y=m.yaw;head.rotation.y=-m.yaw*.72;
    head.rotation.x=-.34*open+.112*sit-.51*chest.rotation.x+.21*land+.018*sin(time*1.6);
    runClip.torso(chest,head);
    cape.rotation.x=.092+.32*open+.015*sin(time*2.92)+.9*flight+.49*land-.075*sit+m.cloak;
    cape.rotation.z=.021*sin(time*2.7)-.038*m.shift;
    cape.rotation.y=-.075*m.step-.1*m.yaw;
    if(seated||rise){
      sword.position.set(-.045,height+.32+.105*sit,seatZ+.63+.16*sit);
      sword.rotation.set(-2.34,.98,0,'YXZ');
    }else if(draw||leap){
      // Keep both grips in front of the face as the torso pitches forward.
      // Draw and flight share the same high guard at takeoff.
      const raise=draw?ease(t,.02,.88):1;
      const strike=leap?ease(t,.35,.96):0;
      lift=raise*(1-strike);
      const reach=.63+.045*raise+.96*sin(chest.rotation.x)*raise;
      sword.position.set(-.045*(1-strike),mix(height+.32+.72*raise,2.01-.045*land,strike),
        mix(reach,.95,strike));
      sword.rotation.set((-2.34-.62*raise)*(1-strike),.98*(1-raise),0,'YXZ');
    }else{
      sword.position.set(0,2.01-.045*land,.95);
      sword.rotation.set(0,0,0,'YXZ');
    }
    if(ascending){
      const u=ease(t,.02,.88);
      sword.position.y=mix(1.92,sword.position.y,u);
      sword.position.z=mix(.59,sword.position.z,u);
    }
    weaponPose(m,sword);
    if(divine){
      lift=raised;
      const p=sword.position;
      // Keep the guard ahead of the crown until the edge clears the face.
      const strike=phase==='divineFlight'?ease(t,.78,1):phase==='divineImpact'?1:0;
      const pitch=-3.54*raised-.67*(1-raised)*(1-strike);
      p.set(p.x*(1-overhead),mix(p.y,mix(2.0116,3.055-m.dip,raised),overhead),
        mix(p.z,mix(.80+.15*land,.32+.65*sin(chest.rotation.x),raised)+.14*sin(PI*raised),overhead));
      sword.rotation.set(mix(sword.rotation.x,pitch,overhead),sword.rotation.y*(1-overhead),0,'YXZ');
      sword.rotateY(PI*.5*overhead);
    }else if(grab){
      const p=sword.position;
      p.set(mix(p.x,-.78,free),mix(p.y,2.02,free)-.32*reach+.31*held-.30*slam,mix(p.z,.39,free)-.43*reach);
      sword.rotation.set(mix(sword.rotation.x,-1.26,free),mix(sword.rotation.y,-1.82,free),0,'YXZ');
    }
    // Local -Y runs through both grips. Roll X (cutting edge) into the YZ swing plane.
    if(draw||leap||hit){
      const roll=draw?ease(t,.02,.88):hit?1-m.guard:1;
      sword.rotateY(PI*.5*roll);
    }
    runClip.weapon(sword);
    drawRig.sample(phase,t);
    const intensity=1.4*(m.lift+m.arm)+.36+.94*pull+1.8*land+.1*sin(time*5);
    if(rune)rune.emissiveIntensity=intensity;
    for(const limb of limbs){
      if(!limb)continue;
      const {side:s,upper,arm,hand,thigh,calf,foot}=limb;
      // Hold each boot on the upper plinth until its own step begins.
      const stride=seated?0:rise?ease(t,s<0?.31:.49,s<0?.79:1):1;
      const step=sin(PI*stride);
      const hips=m.pelvis+.34*m.arm*m.yaw;
      start.set(m.sway+s*.209*cos(hips),height,seatZ-.115*land-s*.209*sin(hips));
      end.set(s*(.356+.09*open+.13*sit+.13*land),.166+.30*sit+.20*step+(s>0?.576:.14)*flight,
        (1.28-(rise?1.93*ease(t):0))*(1-stride)+s*(.123+.384*land+.543*flight)*stride-.19*flight);
      if(foot&&thigh&&calf){
        foot.rotation.set(.09*sit+.48*flight-.07*step,s*.194,0);
        footTarget(m,s,end,foot);
        runClip.leg(s,start,end,foot);
        foot.position.copy(end);
        chain(thigh,calf,.792,s*.235,.08,1);
      }
      if(!hand||!upper||!arm||!drawRig.grip(grip,s,grips[s<0?0:1]))continue;
      start.set(s*.449,.651,0).applyQuaternion(chest.quaternion).add(chest.position);
      end.copy(grip);
      if(grab&&s>0){
        // Interpolate grip, windup and target once so the wrist clears the knee on release.
        const windup=free-reach;
        end.x=end.x*(1-free)+.52*windup;
        end.y=end.y*(1-free)+2.12*windup+1.50*reach+held-1.18*slam;
        end.z=end.z*(1-free)+.77*windup+1.30*reach;
        // Keep a small elbow bend as the shoulder turns back towards the sword.
        end.sub(start).clampLength(0,1.035).add(start);
      }
      if(roar){
        const spread=1.26+.08*sin(PI*t);
        end.x+=(s*spread-end.x)*open;
        end.y+=(2.15+.15*sin(PI*t)-end.y)*open;
        end.z+=(.26-end.z)*open;
      }
      hand.position.copy(end);
      hand.quaternion.copy(drawRig.rotation);
      chain(upper,arm,.52,s*(.67+.34*lift),-1+.66*lift,-.52+.77*lift);
      if(grab&&s>0)hand.quaternion.slerp(arm.quaternion,free);
    }
    knight.pose(intensity);
  }
  pose('seated',0,0);
  function dispose() {
    root.removeFromParent();
    runClip.dispose();drawRig.dispose();blend.dispose();knight.dispose();
  }
  return { root,pose,dispose,ready:knight.ready,sword,shieldHand:limbs[1]?.hand??sword };
}

