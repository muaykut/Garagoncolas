// The portrait is baked into the atlas. Use pre-skin coordinates so the
// lids follow the head without additional geometry or a second draw call.
export function attachEyelids(material,closed={value:0}){
 const compile=material.onBeforeCompile;
 material.onBeforeCompile=function(shader,renderer){
  compile.call(this,shader,renderer);
  shader.uniforms.tarcitClosed=closed;
  shader.vertexShader='varying vec3 faceBind;\n'+shader.vertexShader.replace(
   '#include <begin_vertex>','#include <begin_vertex>\n faceBind=position;');
  shader.fragmentShader='varying vec3 faceBind;uniform float tarcitClosed;\n'+shader.fragmentShader.replace(
   '#include <map_fragment>',`#include <map_fragment>
   if(tarcitClosed>0.0 && faceBind.z>.065 && abs(faceBind.y-.748)<.014){
    vec2 eye=vec2((abs(faceBind.x+.0007)-.039)/.0235,(faceBind.y-.748)/.010);
    float u=eye.x, v=eye.y-.09*u;
    float arch=max(0.,1.-u*u);
    float lower=-.39*arch;
    float seam=mix(.61*arch,lower,tarcitClosed);
    float mask=(1.-smoothstep(.68,1.08,length(vec2(u,v))))*smoothstep(-.40,-.12,v-seam);
    vec3 lid=mix(vec3(.26,.104,.065),vec3(.60,.33,.22),(1.-smoothstep(-.20,.70,v)));
    float lash=(1.-smoothstep(.035,.22,abs(v-seam)))*(1.-smoothstep(.62,1.,abs(u)));
    lid=mix(lid,vec3(.047,.015,.011),lash);
    diffuseColor.rgb=mix(diffuseColor.rgb,lid,mask*smoothstep(0.,.18,tarcitClosed));
   }`);
 };
 return closed;
}
