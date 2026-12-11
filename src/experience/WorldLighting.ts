/**
 * Moonlight for the night city: a cool, silvery moon that casts the only
 * shadows (its frustum follows the camera's focus so one shadow map stays
 * sharp wherever the visitor is), a deep-blue night sky over a ground warmed
 * by the streetlights (hemisphere), and a faint warm fill from the city's
 * glow so faces turned away from the moon keep their form. The real light of
 * the night comes from emissive windows, lamps and the lit boards; image-based
 * light from the night sky (environment.ts) adds moon glints on glass.
 */

import * as THREE from "three";
import type { TierSettings } from "./core/quality";

export class WorldLighting {
  readonly group = new THREE.Group();
  private moon: THREE.DirectionalLight;
  private offset: THREE.Vector3;
  private focus = new THREE.Vector3();

  constructor(tier: TierSettings, lightDir: THREE.Vector3) {
    // Without image-based light (low tier) the hemisphere carries the ambient alone.
    const hemiIntensity = tier.tier === "low" ? 1.3 : 0.85;
    this.group.add(new THREE.HemisphereLight(0x4c5d8a, 0x5a4434, hemiIntensity));
    // Added first so it is the first directional light (cloud shadows rely on it).
    this.moon = new THREE.DirectionalLight(0xaebfff, 0.62);
    this.moon.name = "moon";
    this.offset = lightDir.clone().multiplyScalar(210);
    this.moon.castShadow = tier.shadows;
    if (tier.shadows) {
      this.moon.shadow.mapSize.set(tier.shadowMapSize, tier.shadowMapSize);
      const cam = this.moon.shadow.camera;
      const r = tier.tier === "low" ? 70 : 92;
      cam.left = -r;
      cam.right = r;
      cam.top = r;
      cam.bottom = -r;
      cam.near = 10;
      cam.far = 520;
      this.moon.shadow.bias = -0.00035;
      this.moon.shadow.normalBias = 0.5;
      this.moon.shadow.radius = 4;
      this.moon.shadow.intensity = 0.7;
    }
    this.group.add(this.moon, this.moon.target);
    // City glow: warm light from the streets, opposite the moon.
    const fill = new THREE.DirectionalLight(0xffb27a, 0.22);
    fill.position.set(-lightDir.x * 100, 30, -lightDir.z * 100);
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
    this.moon.target.position.set(fx, 0, fz);
    this.moon.position.set(fx + this.offset.x, this.offset.y, fz + this.offset.z);
  }
}
