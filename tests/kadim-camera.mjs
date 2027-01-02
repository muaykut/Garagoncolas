import {lens} from '../src/valley/kadim-camera.js';
import {PerspectiveCamera,MeshStandardMaterial,ShaderLib} from 'three';
import assert from 'node:assert/strict';
const bark=new MeshStandardMaterial();
const camera=new PerspectiveCamera(),pine={x:70,y:0,z:70,height:7};
const adjust=lens({city:{},environment:{forest:{bark}},chunks:new Map([[1,{pines:[pine]}]]),mines:{nodes:[]}});
const shader={fragmentShader:ShaderLib.standard.fragmentShader,uniforms:{}};
bark.onBeforeCompile(shader,{});
assert.ok(shader.fragmentShader.includes('discard;')&&shader.fragmentShader.includes('kadimHero.z>'));
camera.position.set(70,1.5,73);
adjust(camera,70,0,67,.016,[]);
assert.equal(camera.position.z,73);
for(let i=0;i<360;i++){
 const a=i*Math.PI/180;
 camera.rotation.y=a;
 camera.position.set(70+3*Math.sin(a),1.5,67+3*Math.cos(a));
 adjust(camera,70,0,67,1/60,[]);
 assert.ok(Math.hypot(camera.position.x-70,camera.position.z-70)>.32);
}
