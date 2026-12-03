/**
 * The road: the organising principle of the city. A single centripetal
 * CatmullRom spline in the ground plane (metres). Everything — installations,
 * landmarks, building parcels, side streets and the camera route — is placed
 * relative to it through `road.frame(s)`.
 *
 *   start (z = +210) → entrance gate (s ≈ 215) → … → observation terrace (s ≈ 1350)
 */

import * as THREE from "three";

export const ROUTE: readonly [number, number][] = [
  [0, 210],
  [0, 110],
  [-3, 10],
  [6, -90],
  [20, -190],
  [26, -290],
  [12, -390],
  [-10, -490],
  [-20, -590],
  [-8, -690],
  [12, -790],
  [24, -890],
  [12, -990],
  [-6, -1080],
  [-14, -1170],
  [-12, -1260],
];

export const ROAD = {
  /** Carriageway width (asphalt). */
  width: 11,
  /** Pavement width on each side. */
  pavement: 4.5,
  /** Clear corridor (no buildings) either side of the centreline. */
  corridor: 17,
};

/** Side streets branch off at these distances along the road. */
export const SIDE_STREETS = [140, 262, 385, 486, 668, 742, 830, 925, 1022, 1205, 1300];

export type RoadFrame = {
  point: THREE.Vector3;
  /** Unit direction of travel. */
  tangent: THREE.Vector3;
  /** Unit vector pointing to the right of travel. */
  right: THREE.Vector3;
  /** Heading angle (rotation about Y so local +Z points along travel). */
  heading: number;
};

export class Road {
  readonly curve: THREE.CatmullRomCurve3;
  readonly length: number;
  private samples: { p: THREE.Vector3; s: number }[];

  constructor() {
    this.curve = new THREE.CatmullRomCurve3(
      ROUTE.map(([x, z]) => new THREE.Vector3(x, 0, z)),
      false,
      "centripetal",
    );
    this.length = this.curve.getLength();
    const n = Math.ceil(this.length / 2);
    this.samples = Array.from({ length: n + 1 }, (_, i) => ({ p: this.curve.getPointAt(i / n), s: (i / n) * this.length }));
  }

  frame(s: number): RoadFrame {
    const u = THREE.MathUtils.clamp(s / this.length, 0, 1);
    const point = this.curve.getPointAt(u);
    const tangent = this.curve.getTangentAt(u).setY(0).normalize();
    const right = new THREE.Vector3(-tangent.z, 0, tangent.x);
    return { point, tangent, right, heading: Math.atan2(tangent.x, tangent.z) };
  }

  /** World point at distance s, offset laterally (m) and vertically. */
  at(s: number, lateral = 0, y = 0) {
    const f = this.frame(s);
    return f.point.clone().addScaledVector(f.right, lateral).setY(y);
  }

  /** Nearest road distance and signed lateral offset for a world point. */
  locate(x: number, z: number) {
    let best = Infinity;
    let idx = 0;
    for (let i = 0; i < this.samples.length; i++) {
      const p = this.samples[i].p;
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < best) {
        best = d;
        idx = i;
      }
    }
    const s = this.samples[idx].s;
    const f = this.frame(s);
    const lateral = (x - f.point.x) * f.right.x + (z - f.point.z) * f.right.z;
    return { s, lateral, distance: Math.sqrt(best) };
  }
}
