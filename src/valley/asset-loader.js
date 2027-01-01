import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';

import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';

export async function loadAsset(url, renderer) {
  const draco = new DRACOLoader().setDecoderPath('/assets/models/tarcit/draco/').setWorkerLimit(1);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setDRACOLoader(draco);
  const {scene,animations} = await loader.loadAsync(url).finally(() => draco.dispose());
  scene.animations=animations;
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  scene.traverse(mesh => {
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of materials) {
      for (const [slot, texture] of Object.entries(material)) {
        if (!texture?.isTexture) continue;
        if (slot === 'map') texture.colorSpace = THREE.SRGBColorSpace;
        if (slot === 'normalMap' || slot === 'roughnessMap') texture.colorSpace = THREE.NoColorSpace;
        texture.anisotropy = anisotropy;
      }
    }
  });
  return scene;
}
