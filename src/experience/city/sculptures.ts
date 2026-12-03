/**
 * District sculptures and details that are not buildings: small parts in
 * bronze, metal, stone or warm light, merged into one mesh per material.
 *
 *  - Human Atlas: a knowledge-graph space frame of nodes and rods, standing
 *    on legs on the ring laboratory, with a bronze "evidence trail" through it
 *  - Engineering campus: bar-chart monoliths on a plinth, a measured series
 *    drawn in stone with bronze caps and a bronze trend line
 *  - Observation terrace: stone paving, bronze promenade inlays and warm
 *    lanterns with light pools on the deck
 */

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { rng } from "../buildings/geometry";
import { createBronzeMaterial, createGlowMaterial, createLightPoolMaterial, createPavementMaterial } from "../materials/world-materials";

const UP = new THREE.Vector3(0, 1, 0);

/** Geometry collected per material and merged once. */
export class Parts {
  private map = new Map<THREE.Material, THREE.BufferGeometry[]>();

  add(material: THREE.Material, geometry: THREE.BufferGeometry) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    if (g !== geometry) geometry.dispose();
    for (const name of Object.keys(g.attributes)) if (name !== "position" && name !== "normal" && name !== "uv") g.deleteAttribute(name);
    const list = this.map.get(material) ?? [];
    list.push(g);
    this.map.set(material, list);
  }

  build(scene: THREE.Scene, name: string, opts: { cast?: (m: THREE.Material) => boolean; renderOrder?: (m: THREE.Material) => number } = {}) {
    const meshes: THREE.Mesh[] = [];
    this.map.forEach((list, material) => {
      const merged = mergeGeometries(list, false);
      list.forEach((g) => g.dispose());
      if (!merged) return;
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, material);
      mesh.name = name;
      mesh.castShadow = opts.cast?.(material) ?? false;
      mesh.receiveShadow = true;
      mesh.renderOrder = opts.renderOrder?.(material) ?? 0;
      scene.add(mesh);
      meshes.push(mesh);
    });
    this.map.clear();
    return meshes;
  }
}

/** A cylinder between two points (radius r0 at a, r1 at b). */
export function rod(a: THREE.Vector3, b: THREE.Vector3, r0: number, r1 = r0, sides = 6) {
  const d = new THREE.Vector3().subVectors(b, a);
  const g = new THREE.CylinderGeometry(r1, r0, d.length(), sides, 1, false);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return g;
}

/** A box at world position with yaw (rot about Y, radians). */
function box(w: number, h: number, d: number, x: number, y: number, z: number, rot: number) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.rotateY(-rot);
  g.translate(x, y, z);
  return g;
}

export type SculptureMaterials = {
  bronze: THREE.MeshStandardMaterial;
  /** The knowledge graph's evidence trail: bronze that warms when its board is in focus. */
  trail: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  node: THREE.MeshStandardMaterial;
  ivory: THREE.MeshStandardMaterial;
  glow: THREE.MeshBasicMaterial;
  pool: THREE.ShaderMaterial;
};

export function createSculptureMaterials(): SculptureMaterials {
  const trail = createBronzeMaterial();
  trail.emissive = new THREE.Color(0x8a5418);
  trail.emissiveIntensity = 0;
  return {
    bronze: createBronzeMaterial(),
    trail,
    metal: new THREE.MeshStandardMaterial({ color: 0x8e9599, metalness: 0.55, roughness: 0.42 }),
    node: new THREE.MeshStandardMaterial({ color: 0xf7f6f2, roughness: 0.42 }),
    ivory: new THREE.MeshStandardMaterial({ color: 0xefeee9, roughness: 0.62 }),
    glow: createGlowMaterial(2.1),
    pool: createLightPoolMaterial(0.22),
  };
}

/**
 * Knowledge graph: four tiers of nodes joined to their nearest neighbours by
 * slender rods. Hubs are larger; one bronze path climbs from a leg joint to
 * the summit — an AI suggestion traced back to its evidence. Four legs carry
 * the frame down onto the ring laboratory's roof (radius `legRadius`, height
 * `roofY`), so it stands rather than floats.
 */
export function knowledgeGraph(parts: Parts, mats: SculptureMaterials, cx: number, cz: number, roofY: number, legRadius: number) {
  const r = rng(9012);
  const tiers = [
    { y: roofY + 3.6, n: 4, rad: 4.6, rot: Math.PI / 4 },
    { y: roofY + 7.0, n: 6, rad: 6.4, rot: 0.15 },
    { y: roofY + 10.0, n: 5, rad: 4.6, rot: 0.75 },
    { y: roofY + 12.4, n: 2, rad: 1.6, rot: 0.4 },
  ];
  const nodes: { p: THREE.Vector3; tier: number }[] = [];
  tiers.forEach((t, ti) => {
    for (let i = 0; i < t.n; i++) {
      const a = t.rot + (i / t.n) * Math.PI * 2 + (r() - 0.5) * 0.25;
      const rad = t.rad * (0.9 + r() * 0.2);
      nodes.push({ p: new THREE.Vector3(cx + Math.cos(a) * rad, t.y + (r() - 0.5) * 0.8, cz + Math.sin(a) * rad), tier: ti });
    }
  });

  // Edges: each node to its three nearest neighbours (deduplicated).
  const key = (i: number, j: number) => (i < j ? `${i}-${j}` : `${j}-${i}`);
  const edges = new Map<string, [number, number]>();
  nodes.forEach((n, i) => {
    nodes
      .map((m, j) => ({ j, d: n.p.distanceTo(m.p) }))
      .filter((e) => e.j !== i)
      .sort((x, y) => x.d - y.d)
      .slice(0, 3)
      .forEach(({ j }) => edges.set(key(i, j), [i, j]));
  });
  const degree = nodes.map(() => 0);
  edges.forEach(([i, j]) => {
    degree[i]++;
    degree[j]++;
  });

  // Evidence trail: from the first leg joint, always climb to the highest neighbour.
  const trail = new Set<string>();
  const onTrail = new Set<number>([0]);
  for (let cur = 0, guard = 0; nodes[cur].tier < tiers.length - 1 && guard < 8; guard++) {
    let next = -1;
    edges.forEach(([i, j]) => {
      const o = i === cur ? j : j === cur ? i : -1;
      if (o >= 0 && nodes[o].p.y > nodes[cur].p.y + 0.5 && (next < 0 || nodes[o].p.y > nodes[next].p.y)) next = o;
    });
    if (next < 0) break;
    trail.add(key(cur, next));
    onTrail.add(next);
    cur = next;
  }

  edges.forEach(([i, j], k) => {
    const lit = trail.has(k);
    parts.add(lit ? mats.trail : mats.metal, rod(nodes[i].p, nodes[j].p, lit ? 0.1 : 0.075, lit ? 0.1 : 0.075, lit ? 8 : 6));
  });
  nodes.forEach((n, i) => {
    const hub = degree[i] >= 5;
    const radius = onTrail.has(i) ? 0.66 : hub ? 0.8 : 0.54;
    const g = new THREE.IcosahedronGeometry(radius, 2);
    g.translate(n.p.x, n.p.y, n.p.z);
    parts.add(onTrail.has(i) ? mats.trail : mats.node, g);
  });

  // Legs from the lowest tier down to the roof, each with a bronze shoe.
  nodes
    .filter((n) => n.tier === 0)
    .forEach((n) => {
      const a = Math.atan2(n.p.z - cz, n.p.x - cx);
      const foot = new THREE.Vector3(cx + Math.cos(a) * legRadius, roofY, cz + Math.sin(a) * legRadius);
      parts.add(mats.ivory, rod(foot, n.p, 0.2, 0.12, 8));
      const shoe = new THREE.CylinderGeometry(0.36, 0.42, 0.14, 12);
      shoe.translate(foot.x, roofY + 0.07, foot.z);
      parts.add(mats.bronze, shoe);
    });
}

/**
 * Bar-chart monoliths: one stone bar per value along the road direction
 * (yaw `rot`), on a plinth, each with a bronze cap, joined by a bronze trend
 * line. `toward` is the unit direction from the chart to the road.
 */
export function barChart(parts: Parts, mats: SculptureMaterials, x: number, z: number, rot: number, toward: [number, number], values: number[], scale: number) {
  const pitch = 1.7;
  const len = (values.length - 1) * pitch;
  const ux = Math.cos(rot);
  const uz = Math.sin(rot);
  const plinthTop = 0.45;
  parts.add(mats.ivory, box(len + 3.2, plinthTop, 3.0, x, plinthTop / 2, z, rot));
  // Bronze baseline along the road-facing edge of the plinth.
  parts.add(mats.bronze, box(len + 2.4, 0.03, 0.06, x + toward[0] * 1.42, plinthTop - 0.01, z + toward[1] * 1.42, rot));
  const tops: THREE.Vector3[] = [];
  values.forEach((v, i) => {
    const t = -len / 2 + i * pitch;
    const h = v * scale;
    const bx = x + ux * t;
    const bz = z + uz * t;
    parts.add(mats.ivory, box(0.92, h, 0.92, bx, plinthTop + h / 2, bz, rot));
    parts.add(mats.bronze, box(0.98, 0.07, 0.98, bx, plinthTop + h + 0.035, bz, rot));
    tops.push(new THREE.Vector3(bx, plinthTop + h + 0.55, bz));
  });
  for (let i = 0; i + 1 < tops.length; i++) parts.add(mats.bronze, rod(tops[i], tops[i + 1], 0.045, 0.045, 6));
  tops.forEach((p) => {
    parts.add(mats.bronze, rod(new THREE.Vector3(p.x, p.y - 0.48, p.z), p, 0.02, 0.02, 4));
    const dot = new THREE.IcosahedronGeometry(0.11, 1);
    dot.translate(p.x, p.y, p.z);
    parts.add(mats.bronze, dot);
  });
}

/**
 * Observation terrace finishing: stone paving over the deck, two bronze
 * promenade inlays, and warm lanterns on the railing posts with light pools.
 * `local(lx, lz)` maps deck-local metres to world x/z; `rot` is the deck yaw.
 */
export function terraceFinish(
  scene: THREE.Scene,
  parts: Parts,
  mats: SculptureMaterials,
  local: (lx: number, lz: number) => [number, number],
  rot: number,
  top: number,
  deckW: number,
  deckD: number,
  lanterns: [number, number][],
) {
  // Paving: a plane with deck-local UVs for the pavement shader's tile grid.
  const [cx, cz] = local(0, 0);
  const pave = new THREE.PlaneGeometry(deckW - 0.6, deckD - 0.6).rotateX(-Math.PI / 2);
  const pos = pave.attributes.position;
  const aUV = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    aUV[i * 2] = pos.getZ(i);
    aUV[i * 2 + 1] = pos.getX(i);
  }
  pave.setAttribute("aUV", new THREE.BufferAttribute(aUV, 2));
  pave.rotateY(-rot).translate(cx, top + 0.012, cz);
  const paving = new THREE.Mesh(pave, createPavementMaterial(0xe9e6df));
  paving.receiveShadow = true;
  paving.name = "terrace-paving";
  scene.add(paving);

  for (const lz of [-11.5, 11.5]) {
    const [x, z] = local(0, lz);
    parts.add(mats.bronze, box(deckW - 4, 0.014, 0.08, x, top + 0.02, z, rot));
  }
  for (const [lx, lz] of lanterns) {
    const [x, z] = local(lx, lz);
    parts.add(mats.bronze, box(0.22, 0.05, 0.22, x, top + 1.24, z, rot));
    parts.add(mats.glow, box(0.16, 0.26, 0.16, x, top + 1.4, z, rot));
    parts.add(mats.bronze, box(0.24, 0.04, 0.24, x, top + 1.55, z, rot));
    const [px, pz] = local(lx, lz * 0.93);
    const pool = new THREE.PlaneGeometry(3.4, 3.4).rotateX(-Math.PI / 2);
    pool.translate(px, top + 0.03, pz);
    parts.add(mats.pool, pool);
  }
}
