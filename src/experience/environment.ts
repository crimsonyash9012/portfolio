/**
 * Procedural night environment for image-based lighting: the same sky as the
 * visible dome (navy night, moonlit clouds, city glow — see atmosphere.ts), a
 * soft HDR moon and a dark, warm ground lit by the streets. It is rendered
 * once into a PMREM, so glass and bronze catch the moon and shaded faces keep
 * a faint cool sky light. No HDR files.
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
