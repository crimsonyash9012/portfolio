/**
 * Daylight for a white model city: a warm, fairly low sun from the side that
 * casts the only shadows (its frustum follows the camera's focus so one shadow
 * map stays sharp wherever the visitor is), a cool blue sky / warm stone
 * hemisphere, and a weak cool fill so shaded faces keep their form. The warm
 * sun against cool sky light is what gives faces, roofs and shadows their
 * colour. Image-based light from the procedural sky (see environment.ts) adds
 * the rest, and drifting clouds dim the sun locally (atmosphere.ts).
 */

import * as THREE from "three";
import type { TierSettings } from "./core/quality";

export class WorldLighting {
  readonly group = new THREE.Group();
  private sun: THREE.DirectionalLight;
  private offset: THREE.Vector3;
  private focus = new THREE.Vector3();

  constructor(tier: TierSettings, sunDir: THREE.Vector3) {
    // Without image-based light (low tier) the hemisphere carries the ambient alone.
    const hemiIntensity = tier.tier === "low" ? 1.9 : 0.9;
    this.group.add(new THREE.HemisphereLight(0xdae5f0, 0xeadbc4, hemiIntensity));
    // Added first so it is the first directional light (cloud shadows rely on it).
    this.sun = new THREE.DirectionalLight(0xffe6c6, 3.4);
    this.offset = sunDir.clone().multiplyScalar(210);
    this.sun.castShadow = tier.shadows;
    if (tier.shadows) {
      this.sun.shadow.mapSize.set(tier.shadowMapSize, tier.shadowMapSize);
      const cam = this.sun.shadow.camera;
      const r = tier.tier === "low" ? 70 : 92;
      cam.left = -r;
      cam.right = r;
      cam.top = r;
      cam.bottom = -r;
      cam.near = 10;
      cam.far = 520;
      this.sun.shadow.bias = -0.00035;
      this.sun.shadow.normalBias = 0.5;
      this.sun.shadow.radius = 3;
      this.sun.shadow.intensity = 0.86;
    }
    this.group.add(this.sun, this.sun.target);
    const fill = new THREE.DirectionalLight(0xcfdff0, 0.32);
    fill.position.set(-sunDir.x * 100, 50, -sunDir.z * 100);
    this.group.add(fill);
  }

  /** Keep the shadow frustum centred slightly ahead of the camera. */
  follow(camera: THREE.Vector3, target: THREE.Vector3, dt: number) {
    const ahead = target.clone().sub(camera).setY(0);
    const len = Math.min(ahead.length(), 40);
    ahead.normalize().multiplyScalar(len);
    const goal = camera.clone().add(ahead).setY(0);
    this.focus.lerp(goal, 1 - Math.exp(-4 * dt));
    const step = 2;
    const fx = Math.round(this.focus.x / step) * step;
    const fz = Math.round(this.focus.z / step) * step;
    this.sun.target.position.set(fx, 0, fz);
    this.sun.position.set(fx + this.offset.x, this.offset.y, fz + this.offset.z);
  }
}
