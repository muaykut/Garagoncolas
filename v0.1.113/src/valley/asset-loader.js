import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();

export async function loadAsset(url, renderer) {
  const {scene,animations} = await loader.loadAsync(url);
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
