import { prepareGround, placeGround } from './TarcitGround.js';
import * as T from 'three';
import { elevation } from '../valley/path.js';
import { leap, leapPose } from '../../shared/tarcit-phase2.js';

const reach = leap.speed * (leap.end - leap.landing) + leap.width;
const count = 96;
const seed = i => (i * .61803398875) % 1;
const additive = { transparent:true, depthWrite:false, blending:T.AdditiveBlending, toneMapped:false };

function groundEffect() {
  const geometry = new T.PlaneGeometry(reach*2, reach*2, 128, 128).rotateX(-Math.PI/2);
  const material = new T.ShaderMaterial({
    ...additive,
    uniforms:{
      t:{value:0}, radius:{value:leap.radius}, front:{value:0}, width:{value:leap.width},
      fade:{value:1}
    },
    vertexShader:`
      varying vec2 p, world;
      void main(){
        p=position.xz;
        world=(modelMatrix*vec4(position,1.)).xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 p, world;
      uniform float t,radius,front,width,fade;
      float line(float d,float w,float aa){
        return 1.-smoothstep(w,w+aa,abs(d));
      }
      // The two closest cell centres define the glowing seams between stones.
      float seam(vec2 q){
        vec2 cell=floor(q), f=fract(q);
        float a=9., b=9.;
        for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
          vec2 off=vec2(float(i),float(j)), k=cell+off;
          vec2 jitter=fract(sin(vec2(dot(k,vec2(41.,73.)),dot(k,vec2(17.,97.))))*752.53);
          vec2 v=off+.15+.7*jitter-f;
          float d=dot(v,v);
          b=min(b,max(a,d)); a=min(a,d);
        }
        return sqrt(b)-sqrt(a);
      }
      void main(){
        float r=length(p), aa=max(.008,fwidth(r));
        if(length(world)>58. || r>max(radius+.65,front+width)) discard;
        float angle=atan(p.y,p.x+.00001);
        float warm=0., core=0.;
        if(t<0.){
          float d=r-radius;
          float pulse=.65+.35*cos(13.*t);
          warm=.75*exp(-5.*abs(d))+.18*exp(-3.*abs(d+.68))+.07*pulse;
          core=line(d,.026,aa)+line(d+.68,.018,aa)+.6*line(d+.09,.008,aa);
          float sector=angle*6.3661977-t*.8;
          vec2 g=vec2((fract(sector)-.5)*.65,d+.38);
          float glyph=abs(g.x)+abs(g.y)*.68-.123;
          float stem=max(abs(g.x)-.012,abs(g.y)-.238);
          float fork=max(abs(g.y-.09+abs(g.x)*.75)-.012,abs(g.x)-.16);
          float rune=mod(floor(sector),3.);
          core+=max(line(stem,0.,aa),line(rune<1.?fork:rune<2.?glyph:abs(glyph)-.048,.012,aa));
          core+=line(r-.38,.02,aa)+.7*line(r-radius*clamp(-t/${leap.landing},0.,1.),.016,aa);
          warm+=exp(-r*.86)*pulse;
        }else{
          float band=abs(r-front)/width;
          float rays=pow(.5+.5*cos(angle*64.+sin(17.*angle)*4.),5.);
          warm=(1.-smoothstep(.05,1.,band))*(.86+.44*rays);
          core=line(r-front,.065,aa)+.4*line(r-front+.32,.018,aa);
          if(r<radius+.6){
            float mask=(1.-smoothstep(radius-.65,radius+.6,r))*exp(-2.2*t);
            float crack=seam(p*1.32+.065*sin(9.*p.yx)+.02*sin(26.*p));
            warm+=mask*(exp(-crack*6.)+exp(-t*12.)*1.7);
            core+=mask*(line(crack,.028,aa)+exp(-r*.9));
          }
        }
        gl_FragColor=vec4(vec3(1.,.53,.095)*warm+vec3(1.,.91,.63)*core,fade);
      }`
  });
  const mesh = new T.Mesh(geometry,material);
  mesh.frustumCulled=false;
  return mesh;
}

function fireEffect(){
  const material = new T.ShaderMaterial({
    ...additive,
    vertexShader:`
      varying vec2 p;
      void main(){
        p=uv*2.-1.;
        vec4 v=modelViewMatrix*instanceMatrix[3];
        v.xy+=p*vec2(instanceMatrix[0].x,instanceMatrix[1].y);
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`
      varying vec2 p;
      void main(){
        float f=max(0.,1.-dot(p,p));
        gl_FragColor=vec4(mix(vec3(1.,.41,.035),vec3(1.,.96,.72),pow(f,8.)),f*f);
      }`
  });
  return new T.InstancedMesh(new T.PlaneGeometry(),material,count);
}

export class TarcitLeapFX {
  constructor(scene){
    this.root=new T.Group();
    this.root.name='TarcitLeapFX';
    this.root.visible=false;
    this.pose={};
    this.tmp=new T.Object3D();
    this.ground=prepareGround(groundEffect());
    this.fire=fireEffect();
    this.rocks=new T.InstancedMesh(new T.DodecahedronGeometry(1),
      new T.MeshLambertMaterial({color:0x685141, flatShading:true}),36);
    for(const mesh of [this.fire,this.rocks]){
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.frustumCulled=false;
    }
    this.root.add(this.ground,this.fire,this.rocks);
    scene.add(this.root);
  }


  update(event,now){
    const age=event?.type==='leap' ? (now-event.start)*.001 : -1;
    this.root.visible=age>=0 && age<leap.end;
    if(!this.root.visible) return;
    const t=age-leap.landing, fade=Math.min(1,(leap.end-age)*7);
    const {ex,ey,ez}=event;
    placeGround(this.ground,ex,ez,1,1,0,.115);
    const u=this.ground.material.uniforms;
    u.t.value=t;
    u.front.value=Math.max(0,t)*leap.speed;
    u.fade.value=fade;
    const tmp=this.tmp;
    this.fire.visible=age>=leap.windup;
    if(!this.fire.visible) {
      this.rocks.visible=false;
      return;
    }
    tmp.rotation.set(0,0,0);
    for(let i=0;i<count;i++){
      const a=i*2.4, s=seed(i*13+2), h=seed(i*23+5);
      let size;
      if(t<0){
        const tail=i/count;
        leapPose(event,Math.max(leap.windup,age-tail*.31),this.pose);
        const spread=.48+tail*.8;
        tmp.position.set(this.pose.x+Math.cos(a+age*7)*spread,
          this.pose.y+.35+h*1.8+tail*.7,this.pose.z+Math.sin(a+age*7)*spread);
        size=(1-tail)*(.05+s*.33);
      }else{
        const r=.3+t*(2+s*10);
        tmp.position.set(ex+r*Math.cos(a),ey+.12+t*(2+h*12-10*t),ez+r*Math.sin(a));
        size=(.035+s*.23)*fade*(1-t*.75);
      }
      tmp.scale.set(size,size*(1.4+2*h),1);
      tmp.updateMatrix();
      this.fire.setMatrixAt(i,tmp.matrix);
    }
    this.fire.instanceMatrix.needsUpdate=true;
    this.rocks.visible=t>=0;
    if(t<0) return;
    for(let i=0;i<this.rocks.count;i++){
      const a=i*2.4, s=seed(i*7+3), h=seed(i*11+4);
      const r=.6+s*2+t*(1.5+h*4);
      const x=ex+r*Math.cos(a), z=ez+r*Math.sin(a);
      const lift=t*(4+h*8-13*t);
      const size=(.08+s*.17)*Math.min(1,Math.max(0,lift*5))*fade;
      tmp.position.set(x,elevation(x,z)+lift,z);
      tmp.scale.set(size,size*.6,size*1.35);
      tmp.rotation.set(a+t*8,a*.3-t*5,t*11);
      tmp.updateMatrix();
      this.rocks.setMatrixAt(i,tmp.matrix);
    }
    this.rocks.instanceMatrix.needsUpdate=true;
  }

  dispose(){
    this.root.removeFromParent();
    for(const mesh of this.root.children){
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.dispose?.();
    }
    this.root.clear();
  }
}
