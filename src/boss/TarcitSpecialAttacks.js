import { prepareGround, groundShader } from './TarcitGround.js';
import * as T from 'three';
import { elevation } from '../valley/path.js';

const tau = Math.PI * 2;
const sat = x => Math.max(0, Math.min(1, x));
const palette = {
  gold: { value: new T.Color('#FFD700') },
  light: { value: new T.Color('#FFF8DC') },
  amber: { value: new T.Color('#E5A93C') }
};

// Instance attributes carry brightness, charge progress and the age of the strike.
const vertex = `
${groundShader}
attribute vec3 params;
varying vec3 fx;
varying vec2 p;
void main(){
  fx=params;
  p=uv*2.-1.;
  #ifdef BILLBOARD
    vec4 center=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
    center.xy+=position.xy*vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
    gl_Position=projectionMatrix*center;
  #else
    vec4 q=instanceMatrix*vec4(position,1.);
    #ifdef SEAL
      if(instanceMatrix[3].y<40.)q.y=groundY(q.xz)+.09;
    #endif
    #ifdef LANE
      q.y=groundY(q.xz)+.1;
    #endif
    #ifdef WAVE
      q.y=groundY(q.xz)+.21+position.y;
    #endif
    gl_Position=projectionMatrix*modelViewMatrix*q;
  #endif
}`;

const fragment = `
uniform vec3 gold, light, amber;
uniform float clock;
varying vec3 fx;
varying vec2 p;
float band(float x,float w){return 1.-smoothstep(0.,w,abs(x));}
void main(){
  float energy=0.;
  float white=0.;
  float a=fx.y;
  #ifdef SEAL
    float r=length(p);
    float angle=atan(p.y,p.x);
    float tick=abs(fract(angle*3.81972+.5)-.5);
    float rune=band(abs(r-.84)+tick*.19-.052,.018);
    float petals=band(r-.59-.12*cos(angle*6.+clock*1.7),.015);
    float progress=band(r-(.16+.76*a),.035);
    float rim=band(r-.96,.035);
    white=rim+.6*progress+.4*rune;
    energy=.13*band(r,1.)+.46*band(r-.94,.13)+rim+progress*.72
      +rune+.5*band(r-.75,.012)+petals*.5+band(tick,.04)*band(r-.86,.17);
    if(fx.z>=0.){
      energy+=band(r-sqrt(fx.z),.13)+1.6*band(r,.88)*(1.-fx.z);
      white+=band(r,.55);
    }
    energy*=1.-smoothstep(.985,1.,r);
  #endif
  #ifdef SHIELD
    float side=abs(p.x);
    float rim=max(max(side-.77,.42*side+p.y-.91),max(.75*side-p.y-.94,1.68*side-p.y-1.37));
    float crest=abs(p.y-.08)+side*1.6;
    float star=band(crest-.45,.052)+band(side,.035)*band(p.y,.74);
    white=band(rim,.043)+star;
    energy=(.22+.65*band(rim,.21)+white+.8*band(rim+.11,.02)
           +.58*band(abs(p.y-.52*side+.08)-.22,.028))*(1.-smoothstep(.0,.07,rim));
  #endif
  #ifdef LANE
    float side=abs(p.x);
    float t=p.y*.5+.5;
    float chevron=band(fract(t*5.-clock*1.8+side*.4)-.5,.08);
    white=band(side-.964,.028)+band(t-a,.012);
    energy=.14+.11*a+white+.42*band(side-.95,.14)+.46*chevron*band(side,.86)
      +.42*band(side,.05)+.7*band(abs(p.y)-.985,.02);
  #endif
  #ifdef FLASH
    float d=length(p);
    white=band(d,.2);
    energy=pow(max(0.,1.-d),3.)*1.8+band(p.x,.025)*band(p.y,.95)
      +.8*band(p.y,.025)*band(p.x,.95);
  #endif
  #ifdef TRAIL
    float w=p.x+.08*sin(12.*p.y+clock*12.);
    white=band(w,.08);
    energy=(white+.68*band(w,.3)+.23*band(w,.92)+.48*band(abs(w)-.42,.033))*
      smoothstep(-1.,.75,p.y);
  #endif
  #ifdef WAVE
    float edge=1.-p.x*p.x;
    float line=p.y-.44;
    white=band(line,.11);
    energy=(white+.84*band(line,.37)+.33*band(line,.97)
      +.79*band(line+.44+.13*sin(p.x*8.+clock*14.),.043)
      +.61*band(line+.85,.055))*smoothstep(0.,.23,edge);
  #endif
  #ifdef METAL
    white=.8*band(p.x,.35)+band(abs(p.x)-.95,.11);
    energy=.66+white;
  #endif
  #ifdef CHIP
    energy=.72;
    white=0.;
  #endif
  #ifdef SPARK
    white=.9;
    energy=1.;
  #endif
  vec3 tint=mix(mix(amber,gold,.34),light,min(1.,white));
  #ifdef CHIP
    tint=mix(vec3(.055,.038,.022),amber,.2*band(p.y,.52));
  #endif
  gl_FragColor=vec4(tint,clamp(energy*fx.x,0.,1.));
  #include <colorspace_fragment>
}`;

// The point, central ridge, flared guard and pommel share a single draw.
function bladeGeometry() {
  const pos=[], uv=[];
  function section(y0,w0,y1,w1,depth){
    for(let i=0;i<4;i++){
      for(const j of [0,1,2,2,1,3]){
        const high=j>1, side=(i+j%2)%4, w=high?w1:w0;
        const x=[1,0,-1,0][side], z=[0,1,0,-1][side];
        pos.push(x*w,high?y1:y0,z*depth);
        uv.push(.5+.5*x,high?1:0);
      }
    }
  }
  section(0,.002,.52,.155,.045);
  section(.52,.155,2.65,.115,.045);
  section(2.65,.62,2.81,.5,.1);
  section(2.81,.058,3.46,.058,.055);
  section(3.46,.04,3.61,.14,.09);
  section(3.61,.14,3.76,.005,.09);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  return g;
}

function waveGeometry(){
  const g=new T.PlaneGeometry(2,2,64,4);
  const pos=g.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i), y=pos.getY(i);
    pos.setXYZ(i,4*x,.3+1.45*x*x+.23*y,-2*x*x+(y-.44)*.65);
  }
  return g;
}

export class TarcitSpecialAttacks {
  constructor(scene,king){
    this.king=king;
    this.group=new T.Group();
    this.group.name='TarcitSpecialAttacks';
    scene.add(this.group);
    this.tmp=new T.Object3D();
    this.point=new T.Vector3();
    this.clock={value:0};
    const pool=(key,n,geometry=new T.PlaneGeometry(2,2),billboard=false)=>{
      const params=new T.InstancedBufferAttribute(new Float32Array(n*3),3);
      geometry.setAttribute('params',params.setUsage(T.DynamicDrawUsage));
      const material=new T.ShaderMaterial({
        vertexShader:vertex,fragmentShader:fragment,
        defines:billboard?{[key]:1,BILLBOARD:1}:{[key]:1},
        uniforms:{...palette,clock:this.clock},
        transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide
      });
      material.forceSinglePass=true;
      const mesh=new T.InstancedMesh(geometry,material,n);
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.frustumCulled=false;
      this.group.add(mesh);
      return mesh;
    };
    this.ring=prepareGround(pool('SEAL',12,new T.PlaneGeometry(2,2,24,24)));
    this.shield=pool('SHIELD',1);
    this.lane=prepareGround(pool('LANE',1,new T.PlaneGeometry(2,2,16,96)));
    this.glow=pool('FLASH',32,undefined,true);
    this.ribbon=pool('TRAIL',24);
    this.wave=prepareGround(pool('WAVE',4,waveGeometry()));
    this.blades=pool('METAL',9,bladeGeometry());
    this.chips=pool('CHIP',72,new T.DodecahedronGeometry(1));
    this.sparks=pool('SPARK',256,new T.OctahedronGeometry(1));
    this.cancel();
  }

  startAttack(type,context){
    this.cancel();
    this.type=type;
    this.ctx=context;
    this.clock.value=0;
    this.update(0);
  }

  put(mesh,x,y,z,w,h,d,opacity,progress=0,age=-1,yaw=0,pitch=0,roll=0){
    if(opacity<=0)return;
    const obj=this.tmp, i=mesh.count++;
    obj.position.set(x,y,z);
    obj.rotation.set(pitch,yaw,roll,'YXZ');
    obj.scale.set(w,h,d);
    obj.updateMatrix();
    mesh.setMatrixAt(i,obj.matrix);
    mesh.geometry.attributes.params.setXYZ(i,opacity,progress,age);
  }

  seal(x,y,z,r,power,progress,age=-1,yaw=0){
    this.put(this.ring,x,y,z,r,r,1,power,progress,age,yaw,Math.PI/2);
  }

  burst(x,y,z,r,t,power){
    if(t<0||t>=.58)return;
    const a=t/.58, fade=(1-a)*power;
    this.seal(x,y,z,r,fade,1,a);
    this.put(this.glow,x,y+.36,z,r,r,1,fade*1.65);
    for(let j=0;j<24;j++){
      const theta=j*2.39996, dist=r*(.4+.55*(j%7)/6)*Math.sqrt(a);
      const height=(j%4+1)*.64*a*(1-a)*r;
      const size=(j%3===0?.18:.038)*(1-a);
      this.put(j%3===0?this.chips:this.sparks,x+Math.sin(theta)*dist,y+height,z+Math.cos(theta)*dist,
        size,size*(j%3===0?1.35:5),size,fade,0,-1,theta,a*3);
    }
  }

  charge(c,p,fade){
    const {x,z,ex,ez,angle,phase,phaseTime}=c;
    const length=Math.hypot(ex-x,ez-z);
    const dx=Math.sin(angle),dz=Math.cos(angle);
    if(phase==='prep'||phase==='cast'){
      const prep=phase==='prep';
      this.put(this.lane,(x+ex)/2,elevation(x,z)+.055,(z+ez)/2,1.5,length/2,1,
        prep?.55+.42*p:.54*(1-p),prep?p:1,-1,angle,Math.PI/2);
      if(prep)this.seal(ex,elevation(ex,ez)+.065,ez,3.4,.42+.39*p,p);
      const hand=this.king.shieldHand.getWorldPosition(this.point);
      this.put(this.glow,hand.x,hand.y,hand.z,2,2,1,prep?.44+p:1.45);
      this.put(this.shield,hand.x+dx*.23,hand.y,hand.z+dz*.23,1.19,1.32,1,.95,prep?p:1,-1,angle);
      if(!prep){
        const root=this.king.root.getWorldPosition(this.point);
        const len=Math.min(8,Math.hypot(root.x-x,root.z-z));
        for(let i=-2;i<=2;i++){
          const offset=i*.36;
          this.put(this.ribbon,root.x+dz*offset-dx*len/2,root.y+.49+.24*(i+2),root.z-dx*offset-dz*len/2,
            .64,len/2,1,.92,0,-1,angle,Math.PI/2);
        }
      }
    }else{
      this.burst(ex,elevation(ex,ez)+.07,ez,3.4,phase==='impact'?phaseTime:.5+phaseTime,fade);
    }
  }

  cleave(c,p,fade){
    const {x,z,phase,angle,travel}=c;
    if(phase==='prep'){
      const sword=this.king.sword;
      sword.updateWorldMatrix(true,false);
      for(let i=0;i<=8;i++){
        const tip=this.point.set(0,-.24*i,0).applyMatrix4(sword.matrixWorld);
        const size=i===8?1.1:.4;
        this.put(this.glow,tip.x,tip.y,tip.z,size,size,1,.2+.76*p);
      }
      return;
    }
    const dx=Math.sin(angle),dz=Math.cos(angle);
    const power=(phase==='cast'?1:phase==='impact'?1-p:0)*fade;
    for(let i=0;i<4;i++){
      const dist=travel-i*.52;
      const wx=x+dx*dist,wz=z+dz*dist;
      this.put(this.wave,wx,elevation(wx,wz)+.21,wz,1,1,1,power/(1+i*2),0,-1,angle);
    }
    for(let i=0;i<48;i++){
      const u=(i*17%48)/24-1, age=(this.clock.value*3+i*.619)%1;
      const dist=travel-2*u*u-age*2.1;
      const wx=x+dx*dist+dz*u*4, wz=z+dz*dist-dx*u*4;
      this.put(this.sparks,wx,elevation(wx,wz)+.38+u*u+age,wz,
        .035,.18,.035,power*(1-age),0,-1,angle,Math.PI/2);
    }
  }

  blade(c,p,fade){
    const {x,z,phase,phaseTime,targets}=c;
    const prep=phase==='prep';
    const time=prep?0:phase==='cast'?phaseTime:phase==='impact'?1.1+phaseTime:1.6+phaseTime;
    const spin=this.clock.value*1.6;
    const high=elevation(x,z)+6.4;
    const power=prep?.25+.75*p:sat(1-time);
    this.seal(x,high,z,4.5,power,p,-1,spin);
    this.seal(x,high+.14,z,3.15,power,p,-1,-spin);
    this.put(this.glow,x,high,z,2,3,1,power);
    const n=Math.min(9,targets.length);
    for(let i=0;i<n;i++){
      const target=targets[i],tx=target.x,tz=target.z,y=elevation(tx,tz)+.065;
      const hit=.4+i*.085, age=time-hit;
      const angle=i*tau/9+spin;
      if(age<0)this.seal(tx,y,tz,2.25,prep?.44+.44*p:1,prep?p:1,-1,angle*.25);
      if(prep){
        const bx=x+Math.sin(angle)*3.94,bz=z+Math.cos(angle)*3.94;
        this.put(this.blades,bx,high-2.16,bz,.61,.61,.61,power,0,-1,angle,-.34);
        this.put(this.glow,bx,high-2.16,bz,.66,.66,1,power);
      }else{
        const fall=sat(1+age/.4), h=10*(1-fall*fall);
        const alpha=sat((.65-age)*3)*fade;
        this.put(this.blades,tx,y+h-.16,tz,1,1,1,alpha,0,-1,angle*.25);
        this.put(this.glow,tx,y+h+.24,tz,1.15,1.7,1,alpha);
        for(let k=0;k<2;k++){
          this.put(this.ribbon,tx,y+h+2.7,tz,.36,2.8,1,.65*alpha,0,-1,k*Math.PI/2,0,Math.PI);
        }
        this.burst(tx,y,tz,2.25,age,fade);
      }
    }
  }

  update(dt){
    const c=this.ctx;
    if(!c)return;
    this.clock.value+=dt;
    const children=this.group.children;
    for(let i=0;i<children.length;i++)children[i].count=0;
    const p=sat(c.phaseTime/Math.max(.001,c.duration));
    const fade=c.phase==='cleanup'?1-p:1;
    if(this.type==='charge')this.charge(c,p,fade);
    if(this.type==='cleave')this.cleave(c,p,fade);
    if(this.type==='blade')this.blade(c,p,fade);
    for(let i=0;i<children.length;i++){
      const m=children[i];
      m.visible=m.count>0;
      if(m.visible){
        m.instanceMatrix.needsUpdate=true;
        m.geometry.attributes.params.needsUpdate=true;
      }
    }
    this.group.visible=fade>0;
  }

  cancel(){
    this.ctx=null;
    this.group.visible=false;
    for(const mesh of this.group.children)mesh.count=0;
  }

  dispose(){
    this.cancel();
    this.group.removeFromParent();
    for(const mesh of this.group.children){
      mesh.dispose();
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    this.group.clear();
  }
}

