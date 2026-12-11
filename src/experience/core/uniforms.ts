import * as THREE from "three";

/** Uniforms shared across materials so one write updates the whole world. */
export function createWorldUniforms() {
  return {
    uTime: { value: 0 },
    /** Construction reveal height: geometry above this is discarded. */
    uBuild: { value: 9999 },
    /**
     * Direction towards the moonlight (normalised): the shadow-casting light,
     * cloud shadows and recess shading. Same bearing as the visible moon, but
     * higher, so moon shadows stay short and clean.
     */
    uLightDir: { value: new THREE.Vector3(0.275, 0.62, -0.735).normalize() },
    /**
     * Where the moon disc hangs in the sky (normalised): low, ahead and to the
     * right of the opening view, so it rises over the road as the journey starts.
     */
    uMoonDir: { value: new THREE.Vector3(0.34, 0.2, -0.915).normalize() },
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
