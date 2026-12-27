import * as T from 'three';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';

// Keep radiance linear until the final display transform.
export function optics(renderer,camera){
 if(!renderer.extensions.has('EXT_color_buffer_float'))return null;
 const target=new T.WebGLRenderTarget(1,1,{
  type:T.HalfFloatType,depthTexture:new T.DepthTexture(1,1),
  generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter
 });
 const size=new T.Vector2();
 const pass=new FullScreenQuad(new T.ShaderMaterial({
  uniforms:{frame:{value:target.texture},zMap:{value:target.depthTexture},
   size:{value:size},clipRange:{value:new T.Vector2(camera.near,camera.far)}},
  depthWrite:false,depthTest:false,
  vertexShader:`varying vec2 st;
   void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`#include <common>
   #include <dithering_pars_fragment>
   varying vec2 st;
   uniform sampler2D frame,zMap;
   uniform vec2 size,clipRange;
   float depthAt(vec2 p){
    float z=textureLod(zMap,p,0.).r;
    return clipRange.x*clipRange.y/mix(clipRange.y,clipRange.x,z);
   }
   vec3 readColor(vec2 p){return textureLod(frame,p,0.).rgb;}
   float brightness(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
   void main(){
    vec2 px=1./size;
    vec3 c=readColor(st);
    vec3 l=readColor(st-vec2(px.x,0.)),r=readColor(st+vec2(px.x,0.));
    vec3 u=readColor(st+vec2(0.,px.y)),d=readColor(st-vec2(0.,px.y));
    vec2 grad=vec2(brightness(r-l),brightness(u-d));
    vec2 tangent=vec2(-grad.y,grad.x)/max(.001,length(grad));
    vec3 aa=.5*(readColor(st+tangent*px*.74)+readColor(st-tangent*px*.74));
    c=mix(c,aa,.67*smoothstep(.08,.38,length(grad)/(.12+brightness(c))));
    float z=depthAt(st);
    // Opposite taps cancel the slope of a flat surface.
    float occ=0.;
    if(z<38.){
     vec2 axis=vec2(.932,.362);
     for(int i=0;i<8;i++){
      float radius=.032+.32*pow((float(i)+.5)/8.,2.);
      vec2 delta=axis*px*clamp(radius*size.y/z,1.,64.);
      vec2 dz=z-vec2(depthAt(st+delta),depthAt(st-delta));
      vec2 slope=dz*inversesqrt(dz*dz+radius*radius);
      occ+=max(0.,slope.x+slope.y-.09)*(1.-smoothstep(.22,.82,max(abs(dz.x),abs(dz.y))));
      axis=mat2(-.73737,.67549,-.67549,-.73737)*axis;
     }
    }
    c*=1.-min(.48,occ*.105)*(1.-smoothstep(18.,38.,z));
    vec3 haze=textureLod(frame,st,3.).rgb*.56+textureLod(frame,st,5.).rgb*.29+textureLod(frame,st,6.).rgb*.15;
    c+=.085*max(haze-.42,vec3(0.));
    c*=1.-.19*dot(st-.5,st-.5);
    gl_FragColor=vec4(max(c,vec3(0.)),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <dithering_fragment>
   }`,dithering:true
 }));
 return {
  render(scene,quality){
   if(quality<.8){renderer.render(scene,camera);return}
   renderer.getDrawingBufferSize(size);
   if(target.width!==size.x||target.height!==size.y)target.setSize(size.x,size.y);
   renderer.setRenderTarget(target);
   try{renderer.render(scene,camera)}finally{renderer.setRenderTarget(null)}
   const calls=renderer.info.render.calls;
   pass.render(renderer);
   if(renderer.info.autoReset)renderer.info.render.calls+=calls;
  },
  dispose(){target.dispose();pass.material.dispose();pass.dispose()}
 };
}