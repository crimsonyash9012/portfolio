import * as THREE from "three";

/** Uniforms shared across materials so one write updates the whole world. */
export function createWorldUniforms() {
  return {
    uTime: { value: 0 },
    /** Construction reveal height: geometry above this is discarded. */
    uBuild: { value: 9999 },
    /** Direction towards the sun (normalised): lighting, sky, clouds, recess shading. */
    uSunDir: { value: new THREE.Vector3(-0.72, 0.52, 0.46).normalize() },
    /** Active destination focus point (ground highlight). */
    uFocus: { value: new THREE.Vector3() },
    uFocusStrength: { value: 0 },
    /** Ground ambient-occlusion texture (contact shadows) and its world bounds. */
    uAO: { value: null as THREE.Texture | null },
    uAOBounds: { value: new THREE.Vector4(0, 0, 1, 1) },
    uResolution: { value: new THREE.Vector2(1, 1) },
  };
}

export type WorldUniforms = ReturnType<typeof createWorldUniforms>;
