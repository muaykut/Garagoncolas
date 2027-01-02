import {AdditiveBlending, BufferGeometry, CatmullRomCurve3, Float32BufferAttribute,
  Group, Mesh, ShaderMaterial, Vector3} from 'three';

// Cross sections are [lateral, height, forward, half width, half depth] in metres.
// Build a single indexed surface batch. The last attribute tracks limb attachment.
function spiritGeometry(headOnly) {
  const xyz=[], traits=[], indices=[];
  let limb=0;
  function sweep(rows, light=1, sides=12, steps=3) {
    if(headOnly&&(limb||rows[0][2]<0||rows[0][1]<2.9))return;
    const path=new CatmullRomCurve3(rows.map(r=>new Vector3(...r.slice(0,3))));
    const profile=new CatmullRomCurve3(rows.map(r=>new Vector3(r[3],r[4]??r[3],0)),false,'catmullrom');
    const n=(rows.length-1)*steps, u=new Vector3(1,0,0), v=new Vector3();
    if(Math.abs(path.getTangent(0).x)>.9) u.set(0,1,0);
    for(let i=0;i<=n;i++){
      const t=i/n, p=path.getPoint(t), tangent=path.getTangent(t), r=profile.getPoint(t);
      u.addScaledVector(tangent,-u.dot(tangent)).normalize();
      v.crossVectors(tangent,u);
      const start=xyz.length/3;
      for(let j=0;j<sides;j++){
        const a=j*2*Math.PI/sides, x=Math.cos(a)*Math.max(.001,r.x), y=Math.sin(a)*Math.max(.001,r.y);
        xyz.push(p.x+x*u.x+y*v.x,p.y+x*u.y+y*v.y,p.z+x*u.z+y*v.z);
        traits.push(light,limb);
        if(i){
          const b=start+j,c=start+(j+1)%sides;
          indices.push(b-sides,c-sides,b,c-sides,c,b);
        }
      }
    }
  }
  function oval(x,y,z,w,h,d,light=1) {
    sweep([[x,y,z-d,0],[x,y,z-d*.72,w*.71,h*.71],[x,y,z,w,h],
      [x,y,z+d*.72,w*.71,h*.71],[x,y,z+d,0]],light,12,2);
  }
  // Tucked flank, deep rib cage, sloping crest and broad stop.
  sweep([[0,2.59,-2.42,0],[0,2.59,-2.18,.56,.62],[0,2.61,-1.67,.77,.84],
    [0,2.64,-.93,.61,.69],[0,2.5,-.16,.73,.85],[0,2.4,.7,.91,1.08],
    [0,2.49,1.39,.93,1.14],[0,2.75,1.94,.74,.84],[0,2.9,2.31,0]],.85,28);
  sweep([[0,2.18,1.05,0],[0,2.81,1.47,.94,.99],[0,3.31,1.86,.83,.89],
    [0,3.74,2.22,.69,.74],[0,4,2.63,.55,.57],[0,4.2,2.8,0]],.88,24);
  sweep([[0,4,1.84,0],[0,4,2.24,.67,.7],[0,4.04,2.64,.79,.79],
    [0,4,3.02,.71,.73],[0,4,3.35,.56,.49],[0,3.96,3.53,0]],1.05,26);
  sweep([[0,3.94,3,0],[0,3.91,3.36,.53,.38],[0,3.89,3.84,.47,.315],
    [0,3.88,4.06,.39,.28],[0,3.88,4.18,0]],.54,20);
  oval(0,3.99,4.1,.32,.197,.156,.13);
  sweep([[0,3.64,2.73,0],[0,3.52,3.13,.46,.24],[0,3.28,3.57,.36,.138],
    [0,3.23,3.88,.27,.118],[0,3.27,4,0]],.68,16);
  oval(0,3.385,3.68,.252,.069,.33,.36);
  // High-set recurved plume.
  sweep([[0,2.79,-1.69,0],[0,2.89,-2.15,.225],[.08,3.09,-2.9,.28],
    [.12,3.57,-3.32,.305],[.14,4.15,-3.27,.33],[.12,4.49,-2.81,.29],
    [.08,4.39,-2.33,.216],[0,4.06,-2.19,.13],[-.03,3.81,-2.36,0]],1.24,16,5);
  for(let s of [-1,1]){
    oval(s*.145,4.02,4.229,.076,.047,.038,.055);
    oval(s*.37,3.77,3.81,.158,.216,.332,.58);
    oval(s*.524,4.183,3.3,.184,.126,.107,.18);
    oval(s*.552,4.194,3.37,.091,.074,.073,3.8);
    sweep([[s*.27,4.24,3.41,0],[s*.47,4.36,3.31,.105,.093],
      [s*.665,4.4,3.08,.086],[s*.75,4.36,2.8,0]],1.27);
    sweep([[s*.44,4.51,2.75,0],[s*.685,4.48,2.68,.185,.35],
      [s*.823,4.29,2.53,.145,.382],[s*.88,4,2.38,.116,.265],
      [s*.89,3.84,2.27,.072,.12],[s*.867,3.8,2.19,0]],.52,16);
    sweep([[s*.72,4.57,2.94,0],[s*.9,4.3,2.86,.029],
      [s*.974,4,2.6,.022],[s*.907,3.81,2.26,0]],1.96,7);
    for(let i=0;i<5;i++){
      const z=3.38+i*.135, y=3.46-i*.018;
      sweep([[s*.32,y,z,0],[s*.325,y+.067,z,.042],[s*.337,y+(i===3?.24:.14),z+.035,0]],2.1,8,2);
    }
    sweep([[s*.392,3.72,3.85,.069],[s*.389,3.6,3.86,.057],[s*.38,3.446,3.856,0]],2.3,9);
    // Feathered ruff and guard hairs.
    for(let i=0;i<12;i++){
      const a=i*.254, x=Math.sin(a), y=Math.cos(a), f=.6+.23*Math.sin(9*i);
      sweep([[s*x*.51,3.52+y*.4,2.12-y*.39,0],[s*x*.774,3.4+y*.602,1.97-y*.555,.155,.146],
        [s*x*.89,3.28+y*.697,1.75-y*.64,.115,.12],
        [s*x*.985,3.24+y*.8-f*.24,1.59-y*.61-f*.55,0]],.94+.25*Math.cos(i),8,2);
    }
    for(let j=0;j<4;j++){
      const z=-2.4-j*.23;
      sweep([[s*.14,3.06+j*.114,z,0],[s*.216,3.13+j*.172,z-.31,.072],
        [s*.224,3.32+j*.22,z-.79,0]],1.36,8,2);
    }
    limb=s;
    const f=s*.207;
    sweep([[s*.55,3.385,1.15,0],[s*.682,2.82,1.26,.406,.481],
      [s*.755,2.23,1.195,.36,.41],[s*.732,1.78,1.24+f,.274,.282],
      [s*.727,1.44,1.937+f,.235,.25],[s*.725,1.065,2.683+f,.159,.169],
      [s*.728,.754,2.987+f,.168,.185],[s*.73,.53,3.09+f,0]],.98,16);
    oval(s*.73,.593,3.166+f,.253,.216,.3);
    for(let k=-1;k<=1;k++) oval(s*.73+k*.15,.491,3.366+f-.04*Math.abs(k),.108,.158,.172,1.15);
    limb=2*s;
    sweep([[s*.49,3.303,-1.7,0],[s*.58,2.634,-1.73,.468,.607],
      [s*.59,2.045,-1.716,.407,.503],[s*.57,1.725,-1.826+f,.327,.332],
      [s*.561,1.376,-2.42+f,.237,.28],[s*.56,.987,-3.07+f,.143,.179],
      [s*.576,.422,-3.34+f,.13],[s*.59,.234,-3.425+f,0]],.89,16);
    oval(s*.59,.237,-3.433+f,.205,.196,.216);
    for(let k=-1;k<=1;k++) oval(s*.59+k*.12,.146,-3.535+f,.09,.145,.158);
    limb=0;
  }
  // Gold double collar follows the incline of the neck.
  for(const d of [-.106,.106]){
    const ring=[];
    for(let j=0;j<=36;j++){
      const a=j*Math.PI/18, h=.99*Math.cos(a);
      const x=.946*Math.sin(a), y=3.473+.717*h+d*.697,z=2.034-.697*h+d*.717;
      ring.push([x,y,z,.043]);
      if(d>0 && j%3===0) oval(x,y,z,.087,.092,.086,2.18);
    }
    sweep(ring,1.91,8,1);
  }
  sweep([[0,2.91,2.717,0],[0,2.619,2.785,.188,.094],[0,2.278,2.81,0]],2.56,4,1);
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(xyz,3));
  geometry.setAttribute('trait',new Float32BufferAttribute(traits,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  geometry.boundingSphere.radius+=.65;
  return geometry;
}

export function createSpirit(parent,headOnly=false) {
  const root=new Group();
  root.name='Kutsal Kangal';
  const uniforms={time:{value:0},fade:{value:0}};
  const material=new ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:AdditiveBlending,
    vertexShader:`
      attribute vec2 trait;
      uniform float time;
      varying vec3 n,eye,p,forwardAxis;
      varying float light;
      void main(){
        p=position;
        light=trait.x;
        float back=step(1.5,abs(trait.y));
        float angle=sign(trait.y)*sin(time*12.+back*1.7)*.145*smoothstep(.0,1.5,2.93-p.y);
        mat2 rot=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
        vec2 pivot=vec2(2.69,mix(1.25,-1.72,back));
        p.yz=rot*(p.yz-pivot)+pivot;
        p.x+=.116*sin(time*7.+p.z)*smoothstep(2.3,3.3,-p.z)*smoothstep(2.,3.,p.y);
        n=normalMatrix*vec3(normal.x,rot*normal.yz);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        eye=-mv.xyz;forwardAxis=normalMatrix[2];
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      uniform float time, fade;
      varying vec3 n,eye,p,forwardAxis;
      varying float light;
      void main(){
        vec3 N=normalize(n);
        float edge=pow(1.-max(dot(N,normalize(eye)),0.),2.35);
        float silk=sin(27.*p.y+9.*p.x+2.4*sin(3.*p.z+time*3.)+p.z*4.+time*5.);
        float lit=.5+.5*dot(N,normalize(vec3(-.3,.82,.56)));
        float energy=light*(.28+.46*lit+.085*silk+.11*sin(p.z*3.5+time*6.))+edge*.91*min(light,1.);
        vec3 gold=mix(vec3(1.,.51,.105),vec3(1.,.974,.81),smoothstep(.26,1.24,energy));
        // Limit additive stacking through the overlapping neck, mane and skull.
        float facing=abs(dot(normalize(eye),normalize(forwardAxis)));
        float dense=smoothstep(1.3,2.9,p.y);
        float alpha=mix(.41,.23,dense)*mix(1.,.56,facing*dense);
        float detail=smoothstep(1.6,3.,light);
        gold=mix(vec3(1.,.49,.07),gold,.58);
        gl_FragColor=vec4(gold,fade*clamp(energy*(alpha+.35*detail),0.,1.));
        #include <colorspace_fragment>
      }`
  });
  if(headOnly){
    uniforms.bite={value:0};
    material.vertexShader='uniform float bite;\n'+material.vertexShader.replace('p=position;',`
      p=position;
      float jaw=smoothstep(3.04,3.78,p.z)*(1.-smoothstep(3.43,3.6,p.y));
      p.y+=jaw*mix(-.62,.13,bite);
    `);
  }
  const mesh=new Mesh(spiritGeometry(headOnly),material);
  root.add(mesh);
  parent.add(root);
  root.visible=false;
  return {
    root,
    pose(t,opacity){
      uniforms.time.value=t;
      uniforms.fade.value=opacity;
      root.visible=opacity>0;
    },
    dispose(){
      root.removeFromParent();
      mesh.geometry.dispose();
      material.dispose();
    }
  };
}
