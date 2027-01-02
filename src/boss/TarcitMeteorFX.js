import { prepareGround, groundShader } from './TarcitGround.js';
import * as T from 'three';
import { meteor, meteorPose, impactAt } from '../../shared/tarcit-meteor.js';

const tau = 2 * Math.PI;
const clamp = x => Math.max(0, Math.min(1, x));
const smooth = x => (x = clamp(x), x * x * (3 - 2 * x));
const glyph = 0, wave = 1, flare = 2, ribbon = 3, ember = 4;

const vertexShader = `
${groundShader}
attribute vec4 originSize, axisType, data;
varying vec2 p;
varying vec4 params;
varying float kind;
void main(){
  p = position.xy;
  params = data;
  kind = axisType.w;
  float radius = originSize.w;
  vec4 v = modelViewMatrix * vec4(originSize.xyz,1.);
  if(kind < 1.5){
    vec2 xz=originSize.xz+p*radius;
    v=modelViewMatrix*vec4(xz.x,groundY(xz)+.14,xz.y,1.);
  } else if(kind > 2.5 && kind < 3.5){
    // A ribbon keeps its endpoints in world space even when viewed from below.
    vec3 axis = mat3(modelViewMatrix)*axisType.xyz;
    vec2 side = vec2(axis.y,-axis.x);
    side /= max(.0001,length(side));
    p.y = .5+.5*p.y;
    v.xyz += axis*p.y;
    v.xy += side*radius*p.x;
  } else {
    v.xy += p*radius;
  }
  gl_Position = projectionMatrix*v;
}`;

const fragmentShader = `
varying vec2 p;
varying vec4 params;
varying float kind;
uniform float age;
float stroke(float d,float width,float aa){
  return 1.-smoothstep(width,width+aa,abs(d));
}
void main(){
  float r = length(p);
  float t = params.y;
  float seed = params.z;
  float light = 0.;
  if(kind < .5){
    float aa = max(.003,fwidth(r)*.72);
    float a = atan(p.y,p.x+.00001);
    float sector = abs(fract(a*3.81972+age*.16)-.5);
    float diamond = abs(r-.805)+sector*.16;
    float star = max(0.,1.-abs(sin(a*4.))*19.);
    float rim = stroke(r-.944,.009,aa)+.68*stroke(r-.711,.006,aa);
    float runes = stroke(diamond-.052,.006,aa)+star*stroke(r-.9,.092,aa);
    float charge = stroke(r-.64*t,.008,aa)+.5*stroke(r-.4,.005,aa);
    light = .09+.18*t+.8*rim+.74*runes+.5*charge+.42*exp(-24.*abs(r-.94));
    light *= 1.-smoothstep(.96,1.,r);
  } else if(kind < 1.5){
    float d = (r-t)*params.w;
    light = exp(-abs(d)*2.)+.6*exp(-abs(d+.65)*7.);
  } else if(kind < 2.5){
    float a = atan(p.y,p.x+.00001);
    float flames = .5+.3*sin(7.*a+seed+age*9.)+.2*sin(11.*a-age*14.);
    float shell = exp(-32.*abs(r-.23-.054*flames));
    float rays = exp(-38.*min(abs(p.x),abs(p.y)));
    light = (1.55*exp(-r*r*30.)+.68*shell+.46*rays+.54*exp(-r*3.))*(1.-smoothstep(.35,1.,r));
  } else if(kind > 2.5 && kind < 3.5){
    float y = p.y;
    float x = p.x+.13*y*sin(17.*y-age*15.+seed);
    float w = abs(x);
    float strands = .5+.5*sin(26.*x+seed+sin(12.*y-age*8.)+3.*y);
    float taper = mix(1.-.84*y,1.,t);
    light = (exp(-w*8./taper)+(.24+.6*strands*strands)*exp(-w*3.5/taper));
    light *= (1.-smoothstep(.0,1.,y))*(1.-smoothstep(.72,1.,w));
  } else {
    light = exp(-6.*r*r);
  }
  vec3 color = mix(vec3(1.,.35,.028),vec3(1.,.94,.71),smoothstep(.3,1.35,light));
  gl_FragColor = vec4(color,params.x*min(light,1.));
  #include <colorspace_fragment>
}`;

export class TarcitMeteorFX {
  constructor(scene) {
    this.pose = {};
    // Reserve space for simultaneous bursts, including the large landing.
    this.buffer = new T.InstancedInterleavedBuffer(new Float32Array((meteor.count*32+128)*12),12);
    this.buffer.setUsage(T.DynamicDrawUsage);
    const g = new T.InstancedBufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0, 1,-1,0, -1,1,0, 1,1,0],3));
    g.setIndex([0,1,2,0,2,3]);
    for (const [i,name] of ['originSize','axisType','data'].entries()) {
      g.setAttribute(name,new T.InterleavedBufferAttribute(this.buffer,4,4*i));
    }
    this.mesh = new T.Mesh(g,new T.ShaderMaterial({
      vertexShader, fragmentShader, uniforms:{age:{value:0}},
      blending:T.AdditiveBlending, transparent:true, depthWrite:false,
      side:T.DoubleSide, forceSinglePass:true, toneMapped:false
    }));
    this.mesh.name = 'TarcitMeteorFX';
    this.mesh.visible = this.mesh.frustumCulled = false;
    // Keep airborne particles on cheap quads. Reserve a denser grid only
    // for the arena-wide wave, sharing uniforms and the ground material.
    const material=this.mesh.material.clone();
    material.uniforms=this.mesh.material.uniforms;
    const grid=(n,count)=>{
      const plane=new T.PlaneGeometry(2,2,n,n);
      const geo=new T.InstancedBufferGeometry();
      geo.setIndex(plane.index);
      geo.setAttribute('position',plane.attributes.position);
      const buffer=new T.InstancedInterleavedBuffer(new Float32Array(count*12),12);
      buffer.setUsage(T.DynamicDrawUsage);
      for(const [i,name] of ['originSize','axisType','data'].entries()){
        geo.setAttribute(name,new T.InterleavedBufferAttribute(buffer,4,4*i));
      }
      const mesh=prepareGround(new T.Mesh(geo,material));
      mesh.visible=mesh.frustumCulled=false;
      this.mesh.add(mesh);
      return mesh;
    };
    this.marks=grid(32,meteor.count+3);
    this.front=grid(192,1);
    scene.add(this.mesh);
  }

  emit(type,x,y,z,size,opacity,t=0,seed=0,scale=0,dx=0,dy=0,dz=0) {
    if (opacity <= 0 || size <= 0) return;
    const geo=type<=wave?(size>8?this.front:this.marks).geometry:null;
    const a=geo?geo.attributes.originSize.data.array:this.buffer.array;
    let i=(geo?geo.instanceCount++:this.used++)*12;
    a[i++] = x; a[i++] = y; a[i++] = z; a[i++] = size;
    a[i++] = dx; a[i++] = dy; a[i++] = dz; a[i++] = type;
    a[i++] = opacity; a[i++] = t; a[i++] = seed; a[i] = scale;
  }

  ring(x,y,z,r,width,opacity) {
    const extent = r+2*width;
    this.emit(wave,x,y+.15,z,extent,opacity,r/extent,0,extent/width);
  }

  burst(x,y,z,dt,radius,big) {
    const t = dt / (big ? 1.5 : .78);
    if (t >= 1) return;
    const fade = (1-t)**2;
    this.emit(flare,x,y+.44,z,radius*(1.1+t),fade);
    this.emit(ribbon,x,y,z,radius*.8,.87*fade,1,0,0,0,radius*3,0);
    this.ring(x,y,z,radius*(1-fade),.33,1-t);
    const count = big ? 76 : 24;
    for (let i=0;i<count;i++) {
      const a = i*2.39996+x;
      const h = (i*.75488)%1;
      const d = radius*(.25+.94*((i*.38197)%1));
      const u = t/(.55+.45*h);
      if (u >= 1) continue;
      const dx = Math.cos(a)*d, dz = Math.sin(a)*d;
      const px = x+dx*u, py = y+.2+radius*(1+3*h)*u*(1-u), pz = z+dz*u;
      if (i%3) this.emit(ember,px,py,pz,.09+.19*h,1-u*u);
      else this.emit(ribbon,px,py,pz,.14+.22*h,1-u,0,i,0,
        -dx*.23,radius*(1+3*h)*(2*u-1)*.23,-dz*.23);
    }
  }

  update(event,now) {
    const age = event ? (now-event.start)*.001 : -1;
    this.mesh.visible = age >= 0 && age < meteor.end;
    if (!this.mesh.visible) return;
    this.used = 0;
    this.front.geometry.instanceCount=this.marks.geometry.instanceCount=0;
    this.mesh.material.uniforms.age.value = age;
    meteorPose(event,age,this.pose);
    const boss = this.pose;
    const lift = smooth(age/.35)*(1-smooth((age-meteor.rise)/.8));
    if (lift > 0) {
      this.emit(ribbon,event.x,event.y,event.z,3.3,.79*lift,1,0,0,0,32,0);
      this.emit(flare,event.x,event.y+.3,event.z,5,lift);
      this.ring(event.x,event.y,event.z,3.2*age,.25,lift);
      for (let i=0;i<42;i++) {
        const f = (i*.618+age*.73)%1, a = tau*f+i;
        this.emit(ember,event.x+Math.cos(a)*1.7,event.y+f*18,event.z+Math.sin(a)*1.7,
          .21,lift*Math.sin(f*Math.PI));
      }
    }

    for (let i=0;i<meteor.count;i++) {
      const target = event.targets[i];
      const left = impactAt(i)-age;
      if (left <= 0) {
        this.burst(target.x,target.y,target.z,-left,meteor.radius,false);
        continue;
      }
      const charge = clamp(1-left/meteor.warning);
      this.emit(glyph,target.x,target.y+.13,target.z,meteor.radius/.944,
        smooth(charge*7)*(.74+.26*charge),charge);
      const spawn = smooth((age-.31-i*.043)/.55);
      if (!spawn) continue;
      const a = event.angle+tau*i/meteor.count+age*.54;
      const r = spawn*(i%2 ? 5.6 : 7.4);
      const sx = boss.x+Math.cos(a)*r, sz = boss.z+Math.sin(a)*r;
      const sy = boss.y+1.6+spawn*(.55+i%3*1.24+1.35*Math.sin(3*a));
      const f = clamp(1-left/meteor.fall);
      const u = f*(.33+.67*f);
      const dx = sx-target.x, dy = sy-target.y-.15, dz = sz-target.z;
      const x = sx-u*dx, y = sy-u*dy, z = sz-u*dz;
      const k = Math.min(u,12/Math.max(1,Math.hypot(dx,dy,dz)));
      this.emit(flare,x,y,z,spawn*(2.1+.72*f),spawn,0,i);
      this.emit(ribbon,x,y,z,1.42,spawn,0,i,0,dx*k-(sz-boss.z)*.57*(1-f),dy*k+.3,dz*k+(sx-boss.x)*.57*(1-f));
    }

    const dt = age-meteor.landing;
    if (dt < 0) {
      const warning = clamp(1+dt/meteor.warning);
      this.emit(glyph,0,35.13,0,meteor.centerRadius/.944,smooth(warning*6),warning);
      const fall = smooth((age-meteor.descent)/(meteor.landing-meteor.descent));
      this.emit(ribbon,boss.x,boss.y,boss.z,4,fall,1,0,0,0,24,0);
      this.emit(flare,boss.x,boss.y+1,boss.z,5,.72*fall);
    } else {
      this.burst(0,35,0,dt,meteor.centerRadius,true);
      this.ring(0,35,0,dt*meteor.waveSpeed,meteor.waveWidth,clamp((meteor.end-age)*6));
    }
    this.marks.visible=this.marks.geometry.instanceCount>0;
    this.front.visible=this.front.geometry.instanceCount>0;
    if(this.marks.visible)this.marks.geometry.attributes.originSize.data.needsUpdate=true;
    if(this.front.visible)this.front.geometry.attributes.originSize.data.needsUpdate=true;
    this.mesh.geometry.instanceCount = this.used;
    this.buffer.clearUpdateRanges();
    this.buffer.addUpdateRange(0,this.used*12);
    this.buffer.needsUpdate = true;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.clear();
    this.marks.geometry.dispose();
    this.front.geometry.dispose();
    this.marks.material.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

