/**
 * Red aviation beacons on the roofs of the tallest buildings: a small lamp and
 * a glow that pulse slowly together, as on a real skyline at night.
 */

import * as THREE from "three";
import { createHaloMaterial } from "../materials/world-materials";
import type { Animated } from "./Landmarks";

const RED = 0xff2f22;

export function buildBeacons(scene: THREE.Scene, tops: THREE.Vector3[], max = 70): Animated | null {
  // Tallest first; one beacon per roof, no two within 18 m of each other.
  const picked: THREE.Vector3[] = [];
  for (const t of [...tops].sort((a, b) => b.y - a.y)) {
    if (picked.length >= max) break;
    if (picked.every((p) => p.distanceToSquared(t) > 18 * 18)) picked.push(t);
  }
  if (!picked.length) return null;
  const lampMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(RED).multiplyScalar(2.2), fog: true });
  const lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 8, 6), lampMat, picked.length);
  const halo = createHaloMaterial(1, 0.9, RED);
  const halos = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), halo, picked.length);
  const m = new THREE.Matrix4();
  picked.forEach((t, i) => {
    const p = t.clone().setY(t.y + 0.5);
    lamps.setMatrixAt(i, m.makeTranslation(p.x, p.y, p.z));
    halos.setMatrixAt(i, m.compose(p, new THREE.Quaternion(), new THREE.Vector3(2.4, 2.4, 2.4)));
  });
  lamps.frustumCulled = false;
  halos.frustumCulled = false;
  halos.renderOrder = 3;
  lamps.name = "beacons";
  scene.add(lamps, halos);
  const base = lampMat.color.clone();
  return {
    update(time) {
      // A slow beat: bright for a moment, then a long dim glow.
      const k = Math.pow(0.5 + 0.5 * Math.sin(time * 1.9), 6);
      halo.uniforms.uStrength.value = 0.25 + 0.95 * k;
      lampMat.color.copy(base).multiplyScalar(0.35 + 0.65 * k);
    },
  };
}
