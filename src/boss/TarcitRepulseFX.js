import { prepareGround, groundY } from './TarcitGround.js';
import * as T from 'three';
import { elevation } from '../valley/path.js';
import { repulseRadius, repulseDuration } from '../../shared/tarcit-repulse.js';

const tau = Math.PI * 2;
const segments = 384, rows = 8, particles = 288, shafts = 16;
const clamp = x => Math.min(1, Math.max(0, x));
const seed = i => (i * .61803398875) % 1;

const vertexShader = `
varying vec2 p;
varying vec2 worldXZ;
#ifdef MOTES
  attribute vec3 sizeFade;
  varying float fade;
#endif
void main(){
  p=uv;
  worldXZ=position.xz;
  vec4 v=modelViewMatrix*vec4(position,1.);
  #ifdef MOTES
    v.xy+=sizeFade.xy*p;
    fade=sizeFade.z;
  #endif
  gl_Position=projectionMatrix*v;
}`;

const fragmentShader = `
varying vec2 p;
varying vec2 worldXZ;
uniform float age, strength, spokes;
#ifdef MOTES
  varying float fade;
#endif
float hash(float a){return fract(sin(a*47.73)*752.53);}
void main(){
  float edge=1.-smoothstep(57.4,58.,length(worldXZ));
  vec3 gold=vec3(1.,.62,.22), ivory=vec3(1.,.94,.76);
  #ifdef MOTES
    float r=dot(p,p);
    float soft=max(0.,1.-r);
    vec3 glow=mix(vec3(1.,.34,.035),vec3(1.,.79,.42),soft)*soft*soft;
  #else
    float u=p.x*spokes;
    float d=abs(p.y);
    float ray=pow(max(0.,cos(u*18.84956)),12.);
    float pulse=.5+.5*sin(37.*age+floor(u)*5.);
    float halo=exp(-6.*d)*(.7+ray*.8+pulse*.21);
    float band=1.-smoothstep(.012,.045+fwidth(p.y)*.55,d);
    // Short angular segments form a broken, branching bolt in each sector.
    float t=d*14.;
    float k=floor(t);
    float h=floor(u)*31.+floor(age*12.)+step(0.,p.y)*57.;
    float bend=mix(hash(h+k),hash(h+k+1.),fract(t))-.5;
    float x=fract(u)-.5-bend*.25-p.y*.19;
    float branch=abs(x+.31*max(0.,d-.25)+.07*bend);
    float dist=min(abs(x),branch+.009);
    float aa=max(.012,fwidth(x)*.6);
    float bolt=(1.-smoothstep(.004,.004+aa,dist))*min(1.,.025/aa);
    bolt*=1.-smoothstep(.2+.48*hash(h),1.,d);
    vec3 glow=ivory*(band+bolt)+gold*(halo+.4*exp(-dist*24.)*(1.-d));
  #endif
  gl_FragColor=vec4(glow,edge*strength);
  #ifdef MOTES
    gl_FragColor.a*=fade;
  #endif
  #include <colorspace_fragment>
}`;

function mesh(group, uniforms, columns, levels, motes) {
  const geometry = motes ? new T.BufferGeometry() : new T.PlaneGeometry(1, 1, columns, levels);
  if (!motes) {
    const { position, uv } = geometry.attributes;
    position.setUsage(T.DynamicDrawUsage);
    for (let i = 0; i < uv.count; i++) uv.setY(i, 2 * uv.getY(i) - 1);
  }
  const material = new T.ShaderMaterial({
    uniforms, vertexShader, fragmentShader, defines: motes ? { MOTES: 1 } : {},
    transparent: true, depthWrite: false, side: T.DoubleSide,
    blending: T.AdditiveBlending, toneMapped: false, forceSinglePass: true
  });
  const object = new T.Mesh(geometry, material);
  object.frustumCulled = false;
  if(!motes)prepareGround(object);
  group.add(object);
  return geometry;
}

export class TarcitRepulseFX {
  constructor(scene) {
    this.group = new T.Group();
    this.group.name = 'TarcitRepulseFX';
    this.group.visible = false;
    scene.add(this.group);
    this.uniforms = { age: { value: 0 }, strength: { value: 0 }, spokes: { value: 0 } };
    this.ring = mesh(this.group, this.uniforms, segments, rows, false);
    const count = particles + shafts;
    this.motes = mesh(this.group, this.uniforms, 1, 1, true);
    const indices = [];
    const uv = new T.BufferAttribute(new Float32Array(count * 8), 2);
    for (let i = 0; i < count; i++) {
      const j = i * 4;
      indices.push(j, j+1, j+2, j+2, j+1, j+3);
      uv.setXY(j,-1,-1).setXY(j+1,1,-1).setXY(j+2,-1,1).setXY(j+3,1,1);
    }
    this.motes.setIndex(indices);
    this.motes.setAttribute('uv', uv);
    this.motes.setAttribute('position', new T.BufferAttribute(new Float32Array(count * 12), 3).setUsage(T.DynamicDrawUsage));
    this.motes.setAttribute('sizeFade', new T.BufferAttribute(new Float32Array(count * 12), 3).setUsage(T.DynamicDrawUsage));
  }

  update(event, now) {
    if (!event || now < event.start || now >= event.start + repulseDuration * 1000) {
      this.reset();
      return;
    }
    this.group.visible = true;
    const age = (now - event.start) * .001;
    const r = repulseRadius(event, now);
    const charge = clamp(age * 2);
    const flash = clamp(1 - Math.abs(age - .5) * 2.8);
    const radius = r + (1 - clamp(r / 3)) * (.9 + .65 * charge);
    const width = Math.min(radius * .88, 2 + radius * .046);
    this.uniforms.age.value = age;
    this.uniforms.strength.value = clamp(age * 8) * clamp((repulseDuration - age) / .3);
    this.uniforms.spokes.value = radius < 6 ? 12 : radius < 20 ? 32 : 72;
    const ring = this.ring.attributes.position;
    for (let i = 0; i <= segments; i++) {
      const a = event.angle + tau * i / segments;
      const dx = Math.cos(a), dz = Math.sin(a);
      for (let j = 0; j <= rows; j++) {
        const distance = radius + width * (1 - 2 * j / rows);
        const x = event.x + dx * distance, z = event.z + dz * distance;
        ring.setXYZ(j * (segments + 1) + i, x, groundY(x,z) + .16, z);
      }
    }
    ring.needsUpdate = true;

    const { position, sizeFade } = this.motes.attributes;
    for (let i = 0; i < particles + shafts; i++) {
      const beam = i >= particles, dust = i % 4 === 0;
      const a = beam ? Math.PI*1.5-event.angle+(seed(i)-.5)*Math.PI : event.angle + tau * seed(i);
      const t = (seed(i * 17) + age * (dust ? 1.5 : 2.7)) % 1;
      const s = seed(i * 73 + 1);
      const distance = beam ? .75 + .55*s : radius + width * (.25 - t * .95);
      const x = event.x + Math.cos(a)*distance, z = event.z + Math.sin(a)*distance;
      const h = beam ? (.5 + charge + flash*2) * (.6+s) : dust ? .55+t : .05+.16*s;
      const w = beam ? .07 + .17*flash : dust ? h*1.3 : .018+.045*s;
      const y = elevation(x,z) + (beam ? h*.7 : .12 + t*(.55+s*2.4));
      const fade = beam ? (.055*charge+.22*flash)*clamp((1.1-age)*3)
        : Math.sin(Math.PI*t) * (dust ? .12 : 1) * Math.min(1, radius/9);
      for (let j = i*4; j < i*4+4; j++) {
        position.setXYZ(j,x,y,z);
        sizeFade.setXYZ(j,w,h,fade);
      }
    }
    position.needsUpdate = sizeFade.needsUpdate = true;
  }

  reset() { this.group.visible = false; }

  dispose() {
    this.group.removeFromParent();
    for (const child of this.group.children) {
      child.geometry.dispose();
      child.material.dispose();
    }
    this.group.clear();
  }
}

