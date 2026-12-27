import assert from 'node:assert/strict';
import * as T from 'three';
import {shadowTracker,stabilizeCharacter} from '../src/valley/stable-light.js';
import {graniteGeometry} from '../src/valley/granite.js';

const light=new T.DirectionalLight();
light.shadow.mapSize.set(2048,2048);
Object.assign(light.shadow.camera,{left:-14,right:14,top:14,bottom:-14,near:9,far:66});
light.shadow.camera.updateProjectionMatrix();
const move=shadowTracker(light);
const point=new T.Vector3();
for(let i=0;i<240;i++){
 move(-18+i*.017,Math.sin(i*.06),13-i*.0041);
 light.updateMatrixWorld();light.target.updateMatrixWorld();light.shadow.updateMatrices(light);
 point.set(0,0,0).applyMatrix4(light.shadow.matrix);
 for(const value of [point.x,point.y])assert.ok(Math.abs(value*2048-Math.round(value*2048))<1e-7);
}
const material=new T.MeshStandardMaterial({normalMap:new T.Texture(),roughnessMap:new T.Texture()});
for(let i=0;i<2;i++)stabilizeCharacter({material},{capabilities:{getMaxAnisotropy:()=>16}});
assert.equal(material.normalScale.x,.74);
for(const t of [material.normalMap,material.roughnessMap]){
 assert.equal(t.minFilter,T.LinearMipmapLinearFilter);
 assert.equal(t.anisotropy,8);
 assert.equal(t.colorSpace,T.NoColorSpace);
}
const rock=graniteGeometry();
for(const attribute of Object.values(rock.attributes))assert.ok(attribute.array.every(Number.isFinite));
assert.ok(rock.attributes.position.count>2000);
rock.dispose();
console.log('Shadow grid, character filters and rock geometry passed');