/**
 * Procedural daylight environment for image-based lighting: the same sky as
 * the visible dome (blue zenith, pale haze, clouds — see atmosphere.ts), a
 * soft HDR sun and a warm stone-coloured ground bounce. It is rendered once
 * into a PMREM, so glass and bronze pick up believable reflections and shaded
 * faces receive cool, directional sky light. No HDR files.
 */

import * as THREE from "three";
import { createEnvironmentScene } from "./atmosphere";
import type { WorldUniforms } from "./core/uniforms";

export function createSkyEnvironment(renderer: THREE.WebGLRenderer, u: WorldUniforms, cloudMap: THREE.Texture) {
  const scene = createEnvironmentScene(u, cloudMap);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(scene, 0.015, 0.1, 100);
  pmrem.dispose();
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.dispose();
    (mesh.material as THREE.Material).dispose();
  });
  return target;
}
