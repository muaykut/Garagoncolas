import { AnimationMixer } from 'three';

// GLTFLoader sonucunu veya doğrudan model kökünü kabul eder.
// Harici AnimationClip nesneleri aynı iskelete uygun olmalıdır.
export function createWardenAnimator(model, externalClips = []) {
  const root = model.scene ?? model;
  const clips = [...(model.animations ?? []), ...externalClips];
  let mixer = clips.length ? new AnimationMixer(root) : null;
  let current = null;

  function play(name) {
    if (!mixer) return false;
    const clip = name === undefined ? clips[0] : clips.find(c => c.name === name);
    if (!clip) return false;
    const action = mixer.clipAction(clip);
    if (current !== action) {
      current?.stop();
      current = action.reset().play();
    }
    return true;
  }

  // delta saniye cinsindendir.
  function update(delta) {
    if (Number.isFinite(delta) && delta > 0) mixer?.update(delta);
  }

  function dispose() {
    if (!mixer) return;
    mixer.stopAllAction();
    mixer.uncacheRoot(root);
    current = null;
    mixer = null;
  }

  play();
  return { play, update, dispose };
}
