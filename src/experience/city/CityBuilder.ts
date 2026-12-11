/**
 * CityBuilder collects every architectural piece (procedural buildings and
 * landmarks) and merges them into a handful of chunks ordered along the road,
 * so the GPU sees ~1 mesh + 1 outline set per 180 m of city and whole chunks
 * are frustum-culled. It also records:
 *   - occluders (AABBs) used to hide HTML installations behind buildings
 *   - footprints used to bake ground contact shadows
 *   - exclusion zones that keep plazas, installations and the camera clear
 *   - the roofs of tall buildings, for the red aviation beacons at night
 */

import * as THREE from "three";
import { Assembly, prism, type P2, type Paint } from "../buildings/geometry";
import type { Road } from "../layout";

export type Occluder = { min: THREE.Vector3; max: THREE.Vector3 };
export type Zone = { x: number; z: number; r: number } | { ax: number; az: number; bx: number; bz: number; r: number };

const CHUNK = 180;

export class CityBuilder {
  readonly occluders: Occluder[] = [];
  readonly footprints: P2[][] = [];
  readonly zones: Zone[] = [];
  /** Roof centres of tall masses (aviation beacons). */
  readonly tops: THREE.Vector3[] = [];
  private chunks = new Map<number, Assembly>();
  private plain = new Map<number, Assembly>();

  constructor(readonly road: Road) {}

  private key(x: number, z: number) {
    return Math.floor(this.road.locate(x, z).s / CHUNK);
  }

  private bucket(map: Map<number, Assembly>, x: number, z: number) {
    const k = this.key(x, z);
    let a = map.get(k);
    if (!a) {
      a = new Assembly();
      map.set(k, a);
    }
    return a;
  }

  /** Add a geometry at world position (x, z) for chunking. */
  add(g: THREE.BufferGeometry, paint: Paint, at: { x: number; z: number }, edges = true) {
    this.bucket(edges ? this.chunks : this.plain, at.x, at.z).add(g, paint, edges);
  }

  /** Extruded solid mass from a world footprint; registers occluder + footprint. */
  mass(
    footprint: P2[],
    height: number,
    paint: Paint,
    opts: { base?: number; edges?: boolean; slope?: { dir: P2; amount: number }; occlude?: boolean; shadow?: boolean; bottom?: boolean; cap?: boolean } = {},
  ) {
    const base = opts.base ?? 0;
    const g = prism(footprint, height, { base, slope: opts.slope, bottom: opts.bottom, cap: opts.cap });
    let cx = 0;
    let cz = 0;
    for (const [x, z] of footprint) {
      cx += x;
      cz += z;
    }
    cx /= footprint.length;
    cz /= footprint.length;
    this.add(g, paint, { x: cx, z: cz }, opts.edges ?? true);
    if (base + height > 34 && !opts.slope) this.tops.push(new THREE.Vector3(cx, base + height, cz));
    if (opts.occlude !== false && height > 2.5) {
      const min = new THREE.Vector3(Infinity, base, Infinity);
      const max = new THREE.Vector3(-Infinity, base + height, -Infinity);
      for (const [x, z] of footprint) {
        min.x = Math.min(min.x, x);
        min.z = Math.min(min.z, z);
        max.x = Math.max(max.x, x);
        max.z = Math.max(max.z, z);
      }
      this.occluders.push({ min, max });
    }
    if (base < 0.5 && opts.shadow !== false) this.footprints.push(footprint);
  }

  /** Register one occluder box for a composite building (its pieces pass occlude: false). */
  occluder(footprint: P2[], base: number, height: number) {
    const min = new THREE.Vector3(Infinity, base, Infinity);
    const max = new THREE.Vector3(-Infinity, base + height, -Infinity);
    for (const [x, z] of footprint) {
      min.x = Math.min(min.x, x);
      min.z = Math.min(min.z, z);
      max.x = Math.max(max.x, x);
      max.z = Math.max(max.z, z);
    }
    this.occluders.push({ min, max });
  }

  /** Register a ground-contact footprint for the baked contact shadows. */
  footprint(footprint: P2[]) {
    this.footprints.push(footprint);
  }

  /** True if a circle at (x, z) with radius r touches any exclusion zone. */
  blocked(x: number, z: number, r: number) {
    for (const zone of this.zones) {
      if ("ax" in zone) {
        const dx = zone.bx - zone.ax;
        const dz = zone.bz - zone.az;
        const t = THREE.MathUtils.clamp(((x - zone.ax) * dx + (z - zone.az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
        const px = zone.ax + dx * t;
        const pz = zone.az + dz * t;
        if (Math.hypot(x - px, z - pz) < zone.r + r) return true;
      } else if (Math.hypot(x - zone.x, z - zone.z) < zone.r + r) {
        return true;
      }
    }
    return false;
  }

  /** Merge everything into chunk meshes. */
  build(material: THREE.Material, edgeMaterial: THREE.Material, shadows: boolean) {
    const group = new THREE.Group();
    group.name = "city";
    for (const map of [this.chunks, this.plain]) {
      for (const [k, asm] of map) {
        if (asm.empty) continue;
        const g = asm.build(material, map === this.chunks ? edgeMaterial : null);
        g.name = `chunk-${k}`;
        g.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh) {
            m.castShadow = shadows;
            m.receiveShadow = true;
          }
        });
        group.add(g);
      }
    }
    this.chunks.clear();
    this.plain.clear();
    return group;
  }
}
