/**
 * Procedural architectural geometry.
 *
 * Every building is an extruded footprint polygon, optionally with a planar
 * sloped roof (the faceted "cut crystal" towers from the reference model),
 * stacked tiers, or chamfered corners. Geometry is non-indexed with flat
 * normals, so EdgesGeometry picks out only real architectural edges and no
 * triangulation lines.
 *
 * Each piece carries per-vertex attributes consumed by the building shader:
 *   color  – base tint (concrete / clay / metal)
 *   aSeed  – random per building, drives lit-window patterns
 *   aWin   – window style (integer part) + lit ratio (fractional part)
 */

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type P2 = readonly [number, number];

/** Facade styles drawn by the building shader (see building-material.ts). */
export const WIN = { none: 0, punched: 1, grid: 1, ribbon: 2, pilasters: 3, fins: 3, curtain: 4, glass: 5, louvre: 6, lobby: 7 } as const;

export type Paint = { color: THREE.ColorRepresentation; seed?: number; win?: number; lit?: number };

export type PrismOptions = {
  base?: number;
  /** Planar roof slope: roof height varies by amount * dot(p - c, dir). */
  slope?: { dir: P2; amount: number };
  cap?: boolean;
  bottom?: boolean;
};

function signedArea(pts: P2[]) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, z1] = pts[i];
    const [x2, z2] = pts[(i + 1) % pts.length];
    a += x1 * z2 - x2 * z1;
  }
  return a;
}

function centroid(pts: P2[]): P2 {
  let x = 0;
  let z = 0;
  for (const p of pts) {
    x += p[0];
    z += p[1];
  }
  return [x / pts.length, z / pts.length];
}

/** Extrude a footprint (x, z) into a solid prism. */
export function prism(footprint: P2[], height: number, opts: PrismOptions = {}) {
  const pts = signedArea(footprint) > 0 ? [...footprint].reverse() : [...footprint];
  const base = opts.base ?? 0;
  const [cx, cz] = centroid(pts);
  const tops = pts.map(([x, z]) => {
    if (!opts.slope) return base + height;
    const [dx, dz] = opts.slope.dir;
    const len = Math.hypot(dx, dz) || 1;
    const h = base + height + (opts.slope.amount * ((x - cx) * dx + (z - cz) * dz)) / len;
    return Math.max(base + 0.3, h);
  });

  const pos: number[] = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const [xi, zi] = pts[i];
    const [xj, zj] = pts[j];
    pos.push(xi, base, zi, xj, base, zj, xj, tops[j], zj);
    pos.push(xi, base, zi, xj, tops[j], zj, xi, tops[i], zi);
  }

  if (opts.cap !== false || opts.bottom) {
    const contour = pts.map(([x, z]) => new THREE.Vector2(x, z));
    const tris = THREE.ShapeUtils.triangulateShape(contour, []);
    for (const [a, b, c] of tris) {
      if (opts.cap !== false) {
        const A = new THREE.Vector3(pts[a][0], tops[a], pts[a][1]);
        const B = new THREE.Vector3(pts[b][0], tops[b], pts[b][1]);
        const C = new THREE.Vector3(pts[c][0], tops[c], pts[c][1]);
        const nrm = new THREE.Vector3().subVectors(B, A).cross(new THREE.Vector3().subVectors(C, A));
        if (nrm.y >= 0) pos.push(A.x, A.y, A.z, B.x, B.y, B.z, C.x, C.y, C.z);
        else pos.push(A.x, A.y, A.z, C.x, C.y, C.z, B.x, B.y, B.z);
      }
      if (opts.bottom) {
        const A = [pts[a][0], base, pts[a][1]];
        const B = [pts[b][0], base, pts[b][1]];
        const C = [pts[c][0], base, pts[c][1]];
        const crossY = (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]);
        if (crossY <= 0) pos.push(...A, ...B, ...C);
        else pos.push(...A, ...C, ...B);
      }
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

export function rect(w: number, d: number, x = 0, z = 0, rot = 0): P2[] {
  const hw = w / 2;
  const hd = d / 2;
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  return (
    [
      [-hw, -hd],
      [hw, -hd],
      [hw, hd],
      [-hw, hd],
    ] as P2[]
  ).map(([px, pz]) => [x + px * c - pz * s, z + px * s + pz * c] as P2);
}

export function regular(sides: number, r: number, x = 0, z = 0, rot = 0): P2[] {
  return Array.from({ length: sides }, (_, i) => {
    const a = rot + (i / sides) * Math.PI * 2;
    return [x + Math.cos(a) * r, z + Math.sin(a) * r] as P2;
  });
}

/** Rectangle with chamfered corners (octagonal plan). */
export function chamfered(w: number, d: number, c: number, x = 0, z = 0, rot = 0): P2[] {
  const hw = w / 2;
  const hd = d / 2;
  const pts: P2[] = [
    [-hw + c, -hd],
    [hw - c, -hd],
    [hw, -hd + c],
    [hw, hd - c],
    [hw - c, hd],
    [-hw + c, hd],
    [-hw, hd - c],
    [-hw, -hd + c],
  ];
  const cs = Math.cos(rot);
  const sn = Math.sin(rot);
  return pts.map(([px, pz]) => [x + px * cs - pz * sn, z + px * sn + pz * cs] as P2);
}

export function transform(pts: P2[], x: number, z: number, rot = 0, scale = 1): P2[] {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  return pts.map(([px, pz]) => [x + (px * c - pz * s) * scale, z + (px * s + pz * c) * scale] as P2);
}

/** Shrink a convex-ish polygon towards its centroid. */
export function inset(pts: P2[], amount: number): P2[] {
  const [cx, cz] = centroid(pts);
  return pts.map(([x, z]) => {
    const dx = x - cx;
    const dz = z - cz;
    const len = Math.hypot(dx, dz) || 1;
    const k = Math.max(0, (len - amount) / len);
    return [cx + dx * k, cz + dz * k] as P2;
  });
}

/** Add building-shader attributes to a geometry. */
export function paint(g: THREE.BufferGeometry, p: Paint) {
  const count = g.getAttribute("position").count;
  const color = new THREE.Color(p.color);
  const colors = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  const wins = new Float32Array(count);
  const seed = p.seed ?? Math.random();
  const win = (p.win ?? WIN.none) + Math.min(0.99, Math.max(0, p.lit ?? 0.35));
  // (fractional part reserved for per-building facade parameters)
  for (let i = 0; i < count; i++) {
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
    seeds[i] = seed;
    wins[i] = win;
  }
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  g.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
  g.setAttribute("aWin", new THREE.BufferAttribute(wins, 1));
  return g;
}

/** Collects painted pieces and merges them into one mesh + one edge set. */
export class Assembly {
  private pieces: THREE.BufferGeometry[] = [];
  private edgePieces: THREE.BufferGeometry[] = [];

  add(g: THREE.BufferGeometry, p: Paint, edges = true) {
    if (g.index) g = g.toNonIndexed();
    if (g.getAttribute("uv")) g.deleteAttribute("uv");
    paint(g, p);
    this.pieces.push(g);
    if (edges) this.edgePieces.push(new THREE.EdgesGeometry(g, 24));
    return this;
  }

  /** Add a Three primitive (box, cylinder...) positioned in world space. */
  addPrimitive(g: THREE.BufferGeometry, matrix: THREE.Matrix4, p: Paint, edges = true) {
    let geo = g.index ? g.toNonIndexed() : g;
    geo.applyMatrix4(matrix);
    if (geo.getAttribute("uv")) geo.deleteAttribute("uv");
    geo = geo.attributes.normal ? geo : (geo.computeVertexNormals(), geo);
    return this.add(geo, p, edges);
  }

  get empty() {
    return this.pieces.length === 0;
  }

  build(material: THREE.Material, edgeMaterial: THREE.Material | null) {
    const group = new THREE.Group();
    if (this.pieces.length) {
      const merged = mergeGeometries(this.pieces, false);
      if (merged) {
        merged.computeBoundingSphere();
        const mesh = new THREE.Mesh(merged, material);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        group.add(mesh);
      }
    }
    if (edgeMaterial && this.edgePieces.length) {
      const mergedEdges = mergeGeometries(this.edgePieces, false);
      if (mergedEdges) {
        const lines = new THREE.LineSegments(mergedEdges, edgeMaterial);
        lines.renderOrder = 1;
        group.add(lines);
      }
    }
    this.pieces.forEach((p) => p.dispose());
    this.edgePieces.forEach((p) => p.dispose());
    this.pieces = [];
    this.edgePieces = [];
    return group;
  }
}

export function boxMatrix(x: number, y: number, z: number, rotY = 0, sx = 1, sy = 1, sz = 1) {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY),
    new THREE.Vector3(sx, sy, sz),
  );
}

/** Seeded PRNG (mulberry32) so the city is identical on every visit. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rotateAround(pts: P2[], cx: number, cz: number, rot: number): P2[] {
  return transform(
    pts.map(([x, z]) => [x - cx, z - cz] as P2),
    cx,
    cz,
    rot,
  );
}

/**
 * Pitched roof over a rectangle (local w × d, centred at x,z, rotated):
 * insetX = w/2 gives a ridge along the depth (gable-like hip), smaller
 * values give a hipped roof with a flat top, like the reference model.
 */
export function roof(w: number, d: number, h: number, insetX: number, insetZ: number, x: number, z: number, rot: number, base: number) {
  const hw = w / 2;
  const hd = d / 2;
  const tw = Math.max(0, hw - insetX);
  const td = Math.max(0, hd - insetZ);
  const b: P2[] = [
    [-hw, -hd],
    [hw, -hd],
    [hw, hd],
    [-hw, hd],
  ];
  const t: P2[] = [
    [-tw, -td],
    [tw, -td],
    [tw, td],
    [-tw, td],
  ];
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const W = ([px, pz]: P2, y: number) => [x + px * c - pz * s, y, z + px * s + pz * c];
  const pos: number[] = [];
  const quad = (a: number[], bb: number[], cc: number[], dd: number[]) => {
    pos.push(...a, ...bb, ...cc, ...a, ...cc, ...dd);
  };
  const top = base + h;
  // Sides wound so normals face outwards (verified for the CCW order above).
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    quad(W(b[j], base), W(b[i], base), W(t[i], top), W(t[j], top));
  }
  if (tw > 0.01 && td > 0.01) quad(W(t[0], top), W(t[3], top), W(t[2], top), W(t[1], top));
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  // Guard against inverted winding: flip if the first face points inward.
  const n = g.getAttribute("normal");
  const p0 = new THREE.Vector3().fromBufferAttribute(g.getAttribute("position") as THREE.BufferAttribute, 0);
  const outward = new THREE.Vector3(p0.x - x, 0, p0.z - z);
  if (outward.dot(new THREE.Vector3(n.getX(0), 0, n.getZ(0))) < 0) {
    const arr = g.getAttribute("position").array as Float32Array;
    for (let i = 0; i < arr.length; i += 9) {
      for (let k = 0; k < 3; k++) {
        const tmp = arr[i + 3 + k];
        arr[i + 3 + k] = arr[i + 6 + k];
        arr[i + 6 + k] = tmp;
      }
    }
    g.computeVertexNormals();
  }
  return g;
}
