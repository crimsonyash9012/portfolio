/**
 * Street furniture and landscaping for the architectural model:
 *
 *  - blossom trees: a trunk that forks into splayed branches carrying
 *    irregular ivory foliage clusters. Three asymmetric variants, instanced
 *    with varied scale and rotation, static (no sway), each in a concrete
 *    planter with a low shrub mound and a soft contact shadow.
 *  - lighting: slim charcoal streetlights with a warm luminaire, pedestrian
 *    lanterns opposite them, bollards flanking every crossing, warm light
 *    pools on the road and paving and a soft glow halo round every lamp (the
 *    night city's street light). Baked into merged meshes (metal + glow) and
 *    two instanced sets (pools, halos).
 *  - benches beside plaza planters.
 *  - district banners on bronze poles announcing each chapter.
 */

import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { chapters, type Chapter } from "@/data/chapters";
import { rng } from "../buildings/geometry";
import { hashGLSL } from "../shaders/chunks";
import { ROAD, SIDE_STREETS, type Road } from "../layout";
import {
  PALETTE,
  createBronzeMaterial,
  createContactShadowMaterial,
  createGlowMaterial,
  createHaloMaterial,
  createLightPoolMaterial,
} from "../materials/world-materials";
import type { CityBuilder } from "./CityBuilder";

const UP = new THREE.Vector3(0, 1, 0);
const ONE = new THREE.Vector3(1, 1, 1);
/** Top of the main-road pavements (Streets.ts). */
const PAVE_Y = 0.17;
const CURB_LINE = ROAD.width / 2 + 0.7;

const BARK = 0x7f766c;
const BLOSSOM = [0xf7f3ec, 0xf4efe6, 0xf0eadf];
const BLOSSOM_INNER = 0xe3dbcd;
const SHRUB = 0xdcded2;
const PLANTER = 0xe7e4dc;

/** Set a vertex colour attribute (optionally shaded per vertex). */
function tint(g: THREE.BufferGeometry, color: THREE.ColorRepresentation, shade?: (i: number) => number) {
  if (g.getAttribute("uv")) g.deleteAttribute("uv");
  const c = new THREE.Color(color);
  const n = g.getAttribute("position").count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const k = shade ? shade(i) : 1;
    arr[i * 3] = c.r * k;
    arr[i * 3 + 1] = c.g * k;
    arr[i * 3 + 2] = c.b * k;
  }
  g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  return g;
}

/** Tapered open cylinder from a to b. */
function limb(a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number) {
  const dir = b.clone().sub(a);
  const len = dir.length();
  const g = new THREE.CylinderGeometry(r1, r0, len, 5, 1, true).translate(0, len / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize()));
  g.translate(a.x, a.y, a.z);
  return tint(g, BARK);
}

/** Irregular foliage cluster: a lumpy, flattened sphere, darker underneath. */
function cluster(c: THREE.Vector3, radius: number, color: THREE.ColorRepresentation, r: () => number, flatten = 0.8) {
  let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, 1);
  g.deleteAttribute("normal");
  g.deleteAttribute("uv");
  g = mergeVertices(g);
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  const k1 = r() * 6.28;
  const k2 = r() * 6.28;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const lump = 0.84 + 0.14 * Math.sin(x * 3.1 + k1) * Math.sin(z * 2.7 + k2) + 0.2 * (r() - 0.5);
    p.setXYZ(i, c.x + x * radius * lump, c.y + y * radius * lump * flatten, c.z + z * radius * lump);
  }
  g.computeVertexNormals();
  const nrm = g.getAttribute("normal");
  return tint(g, color, (i) => 0.78 + 0.22 * (nrm.getY(i) * 0.5 + 0.5));
}

type TreeShape = { branches: number; spread: number; rise: number; lean: number; fork: number; crown: number };

const SHAPES: TreeShape[] = [
  { branches: 4, spread: 1.45, rise: 1.6, lean: 0, fork: 1.7, crown: 1 }, // broad
  { branches: 3, spread: 0.8, rise: 2.4, lean: 0.15, fork: 2.0, crown: 0.86 }, // upright
  { branches: 4, spread: 1.15, rise: 1.9, lean: 0.6, fork: 1.5, crown: 0.95 }, // leaning
];

function treeGeometry(shape: TreeShape, seed: number) {
  const r = rng(seed);
  const parts: THREE.BufferGeometry[] = [];
  const la = r() * Math.PI * 2;
  const lean = new THREE.Vector3(Math.cos(la), 0, Math.sin(la)).multiplyScalar(shape.lean);
  const fork = new THREE.Vector3(lean.x * 0.35, shape.fork, lean.z * 0.35);
  parts.push(limb(new THREE.Vector3(0, -0.25, 0), fork, 0.14, 0.095));
  const tips: THREE.Vector3[] = [];
  for (let i = 0; i < shape.branches; i++) {
    const a = (i / shape.branches) * Math.PI * 2 + (r() - 0.5) * 0.9;
    const s = shape.spread * (0.75 + r() * 0.5);
    const end = fork.clone().add(new THREE.Vector3(Math.cos(a) * s + lean.x, shape.rise * (0.8 + r() * 0.4), Math.sin(a) * s + lean.z));
    parts.push(limb(fork, end, 0.085, 0.04));
    tips.push(end);
    if (r() < 0.75) {
      const mid = fork.clone().lerp(end, 0.5 + r() * 0.2);
      const b = a + (r() > 0.5 ? 1 : -1) * (0.7 + r() * 0.5);
      const twig = mid.clone().add(new THREE.Vector3(Math.cos(b) * 0.7, 0.55 + r() * 0.5, Math.sin(b) * 0.7));
      parts.push(limb(mid, twig, 0.045, 0.022));
      tips.push(twig);
    }
  }
  const centre = tips.reduce((acc, t) => acc.add(t), new THREE.Vector3()).multiplyScalar(1 / tips.length);
  // Blossom clumps: one at every tip, a smaller satellite on most, and a
  // deeper-toned core so gaps between clumps read as depth.
  for (const t of tips) {
    const c = t.clone().add(new THREE.Vector3((r() - 0.5) * 0.3, 0.22 + r() * 0.2, (r() - 0.5) * 0.3));
    parts.push(cluster(c, (0.6 + r() * 0.26) * shape.crown, BLOSSOM[Math.floor(r() * BLOSSOM.length)], r));
    if (r() < 0.65) {
      const a = r() * Math.PI * 2;
      const c2 = c.clone().add(new THREE.Vector3(Math.cos(a) * 0.55, (r() - 0.4) * 0.45, Math.sin(a) * 0.55));
      parts.push(cluster(c2, (0.4 + r() * 0.18) * shape.crown, BLOSSOM[Math.floor(r() * BLOSSOM.length)], r));
    }
  }
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + r();
    const c = centre.clone().add(new THREE.Vector3(Math.cos(a) * 0.45, (r() - 0.3) * 0.5, Math.sin(a) * 0.45));
    parts.push(cluster(c, (0.85 + r() * 0.25) * shape.crown, BLOSSOM_INNER, r, 0.75));
  }
  const g = mergeGeometries(parts, false)!;
  parts.forEach((p) => p.dispose());
  return g;
}

export type Planter = { p: THREE.Vector3; rot: number; size: number; plaza: boolean };

/** Blossom trees in planters (instanced, static). Returns the planters for benches. */
export function buildTrees(scene: THREE.Scene, road: Road, city: CityBuilder, extra: THREE.Vector3[], max: number, shadows: boolean): Planter[] {
  const r = rng(77);
  const spots: { p: THREE.Vector3; plaza: boolean }[] = extra.map((p) => ({ p, plaza: true }));
  const lat = ROAD.width / 2 + ROAD.pavement - 1.3;
  for (let s = 6; s < road.length; s += 13) {
    if (SIDE_STREETS.some((st) => Math.abs(st - s) < 9)) continue;
    for (const side of [-1, 1]) {
      const p = road.at(s + (r() - 0.5) * 2, side * lat);
      if (city.blocked(p.x, p.z, 2)) continue;
      spots.push({ p, plaza: false });
    }
  }
  const count = Math.min(max, spots.length);
  const stride = spots.length / count;
  const chosen = Array.from({ length: count }, (_, i) => spots[Math.floor(i * stride)]);

  const material = createFoliageMaterial();
  const variants = SHAPES.map((shape, i) => treeGeometry(shape, 101 + i * 37));
  const buckets: { s: number; m: THREE.Matrix4 }[][] = variants.map(() => []);
  const shrubs: { s: number; m: THREE.Matrix4 }[] = [];
  const planters: Planter[] = [];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  chosen.forEach(({ p, plaza }, i) => {
    const sc = (plaza ? 0.95 : 0.82) + r() * 0.4;
    q.setFromAxisAngle(UP, r() * Math.PI * 2);
    // Plaza trees may stand on a raised deck (landmark positions carry their height).
    const base = plaza ? p.y : 0;
    m.compose(new THREE.Vector3(p.x, base + 0.16, p.z), q, new THREE.Vector3(sc, sc * (0.9 + r() * 0.25), sc));
    const s = road.locate(p.x, p.z).s;
    buckets[(i + Math.floor(r() * 3)) % variants.length].push({ s, m: m.clone() });
    const f = road.frame(s);
    const pl: Planter = { p: new THREE.Vector3(p.x, base, p.z), rot: Math.atan2(f.tangent.x, f.tangent.z), size: plaza ? 2.2 : 1.5, plaza };
    planters.push(pl);
    const h = plaza ? 0.55 : 0.42;
    q.setFromAxisAngle(UP, pl.rot);
    m.compose(new THREE.Vector3(p.x, (plaza ? base : PAVE_Y) + h, p.z), q, new THREE.Vector3(pl.size * 0.46, 0.5, pl.size * 0.46));
    shrubs.push({ s, m: m.clone() });
  });
  variants.forEach((g, vi) => chunked(scene, g, material, buckets[vi], `trees-${vi}`, shadows));
  chunked(scene, cluster(new THREE.Vector3(0, 0, 0), 1, SHRUB, rng(5), 0.45), material, shrubs, "shrubs", false);

  // Planters and their soft contact shadows (tiny geometry: one draw call each).
  const box = tint(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), PLANTER);
  const planterMesh = new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), planters.length);
  const shadowMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), createContactShadowMaterial(0.3), planters.length);
  planters.forEach((pl, i) => {
    const h = pl.plaza ? 0.55 : 0.42;
    const base = pl.plaza ? pl.p.y : PAVE_Y;
    q.setFromAxisAngle(UP, pl.rot);
    m.compose(new THREE.Vector3(pl.p.x, base, pl.p.z), q, new THREE.Vector3(pl.size, h, pl.size));
    planterMesh.setMatrixAt(i, m);
    m.compose(new THREE.Vector3(pl.p.x, base + 0.012, pl.p.z), q, new THREE.Vector3(pl.size * 1.7, 1, pl.size * 1.7));
    shadowMesh.setMatrixAt(i, m);
  });
  planterMesh.castShadow = shadows;
  planterMesh.receiveShadow = true;
  shadowMesh.renderOrder = 1;
  planterMesh.name = "planters";
  scene.add(planterMesh, shadowMesh);
  return planters;
}

const CHUNK = 160;

/** Instanced meshes split into road chunks so each chunk is frustum-culled. */
function chunked(scene: THREE.Scene, geometry: THREE.BufferGeometry, material: THREE.Material, items: { s: number; m: THREE.Matrix4 }[], name: string, cast: boolean) {
  const groups = new Map<number, THREE.Matrix4[]>();
  for (const it of items) {
    const k = Math.floor(it.s / CHUNK);
    const list = groups.get(k) ?? [];
    list.push(it.m);
    groups.set(k, list);
  }
  for (const [k, list] of groups) {
    const mesh = new THREE.InstancedMesh(geometry, material, list.length);
    list.forEach((mx, i) => mesh.setMatrixAt(i, mx));
    mesh.computeBoundingSphere();
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    mesh.name = `${name}-${k}`;
    scene.add(mesh);
  }
}

/**
 * Foliage: vertex-coloured standard material with a crinkled blossom surface
 * (noise-perturbed normals and fine tonal breakup) on the pale parts only,
 * so clumps read as masses of flowers rather than smooth spheres.
 */
function createFoliageMaterial() {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vTW;\nvarying float vLeaf;")
      .replace(
        "#include <worldpos_vertex>",
        `#include <worldpos_vertex>
        vec4 tw = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          tw = instanceMatrix * tw;
        #endif
        vTW = (modelMatrix * tw).xyz;
        vLeaf = smoothstep(0.3, 0.5, dot(color.rgb, vec3(0.3333)));`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vTW;\nvarying float vLeaf;\n${hashGLSL}`)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        vec3 tq = vTW * 5.5;
        float crinkle = bNoise(tq.xz + tq.y * 1.7) * 0.6 + bNoise(tq.xy * 2.3 + 5.3) * 0.4;
        diffuseColor.rgb *= mix(1.0, 0.89 + 0.15 * crinkle, vLeaf);`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        vec3 tj = vec3(bNoise(tq.xy * 1.4), bNoise(tq.yz * 1.4 + 3.1), bNoise(tq.zx * 1.4 + 7.7)) - 0.5;
        normal = normalize(normal + tj * 0.85 * vLeaf);`,
      );
  };
  material.customProgramCacheKey = () => "blossom-v2";
  return material;
}

/** Bake instances of a template into one geometry. */
function bake(template: THREE.BufferGeometry, mats: THREE.Matrix4[]) {
  const base = template.index ? template.toNonIndexed() : template;
  if (base.getAttribute("uv")) base.deleteAttribute("uv");
  return mats.map((mx) => base.clone().applyMatrix4(mx));
}

function merged(parts: THREE.BufferGeometry[]) {
  return mergeGeometries(
    parts.map((p) => (p.index ? p.toNonIndexed() : p)).map((p) => {
      if (p.getAttribute("uv")) p.deleteAttribute("uv");
      return p;
    }),
    false,
  )!;
}

/**
 * Streetlights, pedestrian lanterns opposite them, bollards at every
 * crossing, and warm light pools on the paving. Masts and lanterns keep out
 * of the installation zones so boards stay unobstructed.
 */
export function buildLighting(scene: THREE.Scene, road: Road, city: CityBuilder, shadows: boolean) {
  const lightMats: THREE.Matrix4[] = [];
  const lanternMats: THREE.Matrix4[] = [];
  const bollardMats: THREE.Matrix4[] = [];
  const pools: { p: THREE.Vector3; r: number }[] = [];
  const halos: { p: THREE.Vector3; size: number }[] = [];
  const place = (s: number, lateral: number, faceRoad: boolean) => {
    const f = road.frame(s);
    const p = f.point.clone().addScaledVector(f.right, lateral).setY(PAVE_Y);
    const dir = faceRoad ? f.right.clone().multiplyScalar(-Math.sign(lateral)) : f.tangent.clone();
    const q = new THREE.Quaternion().setFromAxisAngle(UP, Math.atan2(dir.x, dir.z));
    return { p, dir, mx: new THREE.Matrix4().compose(p, q, ONE) };
  };
  for (let s = 10; s < road.length; s += 24) {
    const side = Math.round(s / 24) % 2 ? 1 : -1;
    // Keep clear of installation zones, so no mast stands between a board and its viewer.
    const light = place(s, side * CURB_LINE, true);
    if (!city.blocked(light.p.x, light.p.z, 1)) {
      lightMats.push(light.mx);
      // The luminaire hangs 1.2 m out over the road: its pool lands there.
      const head = light.p.clone().addScaledVector(light.dir, 1.22);
      halos.push({ p: head.clone().setY(PAVE_Y + 7.24), size: 1.5 });
      pools.push({ p: light.p.clone().addScaledVector(light.dir, 2.2), r: 7.5 });
    }
    const lantern = place(s, -side * CURB_LINE, true);
    if (!city.blocked(lantern.p.x, lantern.p.z, 1) && !SIDE_STREETS.some((st) => Math.abs(st - s) < 7)) {
      lanternMats.push(lantern.mx);
      pools.push({ p: lantern.p, r: 4.2 });
      halos.push({ p: lantern.p.clone().setY(PAVE_Y + 3.66), size: 0.9 });
    }
  }
  for (const st of SIDE_STREETS) {
    for (const ds of [-13.2, -6.8]) {
      for (const side of [-1, 1]) {
        const b = place(st + ds, side * (ROAD.width / 2 + 0.5), true);
        bollardMats.push(b.mx);
        pools.push({ p: b.p, r: 1.4 });
        halos.push({ p: b.p.clone().setY(PAVE_Y + 0.72), size: 0.32 });
      }
    }
  }

  // Streetlight: tapered mast, slim arm, blade luminaire with a lit strip.
  const lightMetal = merged([
    new THREE.CylinderGeometry(0.15, 0.17, 0.45, 10).translate(0, 0.22, 0),
    new THREE.CylinderGeometry(0.042, 0.075, 7.4, 10).translate(0, 3.7, 0),
    new THREE.BoxGeometry(0.05, 0.05, 1.1).translate(0, 7.34, 0.52),
    new THREE.BoxGeometry(0.22, 0.06, 0.66).translate(0, 7.32, 1.22),
  ]);
  const lightGlow = new THREE.BoxGeometry(0.19, 0.035, 0.6).translate(0, 7.275, 1.22);
  // Lantern: slim post, bronze collar, glowing cylinder, charcoal cap.
  const lanternMetal = merged([
    new THREE.CylinderGeometry(0.11, 0.13, 0.3, 10).translate(0, 0.15, 0),
    new THREE.CylinderGeometry(0.045, 0.06, 3.3, 8).translate(0, 1.65, 0),
    new THREE.CylinderGeometry(0.17, 0.15, 0.07, 14).translate(0, 3.98, 0),
  ]);
  const lanternBronze = new THREE.CylinderGeometry(0.12, 0.12, 0.08, 14).translate(0, 3.32, 0);
  const lanternGlow = new THREE.CylinderGeometry(0.115, 0.115, 0.6, 14, 1, true).translate(0, 3.66, 0);
  // Bollard: short post with a lit band below the cap.
  const bollardMetal = merged([
    new THREE.CylinderGeometry(0.09, 0.1, 0.66, 10).translate(0, 0.33, 0),
    new THREE.CylinderGeometry(0.095, 0.09, 0.1, 10).translate(0, 0.83, 0),
  ]);
  const bollardGlow = new THREE.CylinderGeometry(0.092, 0.092, 0.12, 10, 1, true).translate(0, 0.72, 0);

  const metal = merged([...bake(lightMetal, lightMats), ...bake(lanternMetal, lanternMats), ...bake(bollardMetal, bollardMats)]);
  const glow = merged([...bake(lightGlow, lightMats), ...bake(lanternGlow, lanternMats), ...bake(bollardGlow, bollardMats)]);
  const bronze = merged(bake(lanternBronze, lanternMats));
  const metalMesh = new THREE.Mesh(metal, new THREE.MeshStandardMaterial({ color: 0x4b5155, metalness: 0.35, roughness: 0.5 }));
  metalMesh.castShadow = shadows;
  metalMesh.name = "street-lighting";
  const glowMesh = new THREE.Mesh(glow, createGlowMaterial(3.4));
  const bronzeMesh = new THREE.Mesh(bronze, createBronzeMaterial());
  scene.add(metalMesh, glowMesh, bronzeMesh);

  // Pools sit just above the road (street lights) or the paving (lanterns).
  const poolMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), createLightPoolMaterial(0.5), pools.length);
  const m = new THREE.Matrix4();
  pools.forEach(({ p, r }, i) => {
    m.compose(new THREE.Vector3(p.x, PAVE_Y + 0.015, p.z), new THREE.Quaternion(), new THREE.Vector3(r, 1, r));
    poolMesh.setMatrixAt(i, m);
  });
  poolMesh.renderOrder = 2;
  poolMesh.frustumCulled = false;
  scene.add(poolMesh);

  // Glow halos round every lamp head (instanced, camera-facing; size via scale).
  const haloMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), createHaloMaterial(1, 0.75), halos.length);
  halos.forEach(({ p, size }, i) => {
    m.compose(p, new THREE.Quaternion(), new THREE.Vector3(size, size, size));
    haloMesh.setMatrixAt(i, m);
  });
  haloMesh.renderOrder = 3;
  haloMesh.frustumCulled = false;
  haloMesh.name = "lamp-halos";
  scene.add(haloMesh);
}

/** Benches beside some plaza planters: timber seat on two concrete blocks. */
export function buildBenches(scene: THREE.Scene, planters: Planter[]) {
  const spots = planters.filter((p) => p.plaza).filter((_, i) => i % 3 === 0);
  if (!spots.length) return null;
  const seat = tint(new THREE.BoxGeometry(1.9, 0.09, 0.5).translate(0, 0.47, 0), 0xc9b293);
  const legs = [-0.7, 0.7].map((x) => tint(new THREE.BoxGeometry(0.16, 0.42, 0.44).translate(x, 0.21, 0), 0xe0ddd5));
  const geo = merged([seat, ...legs]);
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), spots.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  spots.forEach((pl, i) => {
    // Parallel to one planter edge, facing outwards.
    const off = new THREE.Vector3(pl.size / 2 + 0.75, 0, 0).applyAxisAngle(UP, pl.rot);
    q.setFromAxisAngle(UP, pl.rot + Math.PI / 2);
    m.compose(pl.p.clone().add(off), q, ONE);
    mesh.setMatrixAt(i, m);
  });
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = "benches";
  scene.add(mesh);
  return mesh;
}

// ------------------------------------------------------------------ banners

const BANNER = { w: 1.0, h: 2.9, panelW: 320, panelH: 928 };

function cssFont(name: string, fallback: string) {
  if (typeof document === "undefined") return fallback;
  const v = getComputedStyle(document.body).getPropertyValue(name).trim();
  return v ? `${v}, ${fallback}` : fallback;
}

async function bannerAtlas(list: Chapter[]) {
  // The site's one family (Satoshi) for numbers, titles and captions alike.
  const display = cssFont("--font-sans", "sans-serif");
  const mono = display;
  try {
    await Promise.race([
      Promise.all([document.fonts.load(`500 64px ${display}`), document.fonts.load(`600 48px ${display}`)]),
      new Promise((r) => setTimeout(r, 1500)),
    ]);
  } catch {
    /* fall back to system fonts */
  }
  const { panelW: PW, panelH: PH } = BANNER;
  const canvas = document.createElement("canvas");
  canvas.width = PW * list.length;
  canvas.height = PH;
  const ctx = canvas.getContext("2d")!;
  const hex = (c: number) => `#${c.toString(16).padStart(6, "0")}`;
  list.forEach((ch, i) => {
    const x0 = i * PW;
    const grad = ctx.createLinearGradient(0, 0, 0, PH);
    grad.addColorStop(0, "#f7f5f0");
    grad.addColorStop(1, "#ece9e2");
    ctx.fillStyle = grad;
    ctx.fillRect(x0, 0, PW, PH);
    ctx.fillStyle = hex(PALETTE.bronze);
    ctx.fillRect(x0, 0, PW, 16);
    ctx.fillRect(x0, PH - 10, PW, 10);
    const pad = 34;
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = hex(PALETTE.bronze);
    ctx.font = `500 104px ${mono}`;
    ctx.fillText(ch.number, x0 + pad - 4, 168);
    ctx.fillRect(x0 + pad, 204, 72, 5);
    ctx.fillStyle = hex(PALETTE.ink);
    const words = ch.title.toUpperCase().split(" ");
    let y = 318;
    for (const w of words) {
      let size = 62;
      ctx.font = `600 ${size}px ${display}`;
      while (ctx.measureText(w).width > PW - pad * 2 && size > 26) {
        size -= 2;
        ctx.font = `600 ${size}px ${display}`;
      }
      ctx.fillText(w, x0 + pad, y);
      y += size + 18;
    }
    ctx.fillStyle = "#626a70";
    ctx.font = `500 30px ${mono}`;
    ctx.fillText((ch.navLabel ?? "District").toUpperCase(), x0 + pad, PH - 104);
    ctx.fillStyle = hex(PALETTE.bronze);
    ctx.fillText(`${ch.number} / ${String(chapters.length).padStart(2, "0")}`, x0 + pad, PH - 58);
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * District banners: a wayfinding row on the entrance plaza (visible from the
 * opening view) and one banner on the approach to every later district.
 */
export async function buildBanners(scene: THREE.Scene, road: Road, city: CityBuilder) {
  const list = chapters.slice(1);
  const spots: { s: number; side: number; idx: number }[] = [];
  [0, 1, 2].forEach((idx, k) => spots.push({ s: 204 + k * 22, side: 1, idx }));
  list.forEach((ch, idx) => {
    const first = ch.installations[0];
    spots.push({ s: first.s - 34, side: -first.side, idx });
  });
  const tex = await bannerAtlas(list);
  const fabric: THREE.BufferGeometry[] = [];
  const poles: THREE.BufferGeometry[] = [];
  const { w, h } = BANNER;
  for (const spot of spots) {
    // Keep clear of the streetlight/lantern line (every 24 m from s = 10).
    let s = spot.s;
    const ph = (((s - 10) % 24) + 24) % 24;
    if (ph < 3 || ph > 21) s += 4;
    const f = road.frame(s);
    const lateral = spot.side * CURB_LINE;
    const p = f.point.clone().addScaledVector(f.right, lateral).setY(PAVE_Y);
    city.zones.push({ x: p.x, z: p.z, r: 1.6 });
    // Local frame: x towards the road, y up, z along the road (right-handed).
    const toRoad = f.right.clone().multiplyScalar(-spot.side);
    const along = new THREE.Vector3().crossVectors(toRoad, UP);
    const basis = new THREE.Matrix4().makeBasis(toRoad, UP, along).setPosition(p);
    const pole = merged([
      new THREE.CylinderGeometry(0.06, 0.075, 7.1, 10).translate(0, 3.55, 0),
      new THREE.CylinderGeometry(0.11, 0.13, 0.3, 10).translate(0, 0.15, 0),
      new THREE.BoxGeometry(1.25, 0.05, 0.05).translate(0.62, 6.72, 0),
      new THREE.CylinderGeometry(0.02, 0.02, w + 0.1, 6).rotateZ(Math.PI / 2).translate(0.62, 6.66, 0),
      new THREE.CylinderGeometry(0.02, 0.02, w + 0.1, 6).rotateZ(Math.PI / 2).translate(0.62, 6.62 - h, 0),
    ]);
    poles.push(pole.applyMatrix4(basis));
    // Two faces back to back (a rotated plane reads correctly from its own side).
    const u0 = spot.idx / list.length;
    const u1 = (spot.idx + 1) / list.length;
    const front = new THREE.PlaneGeometry(w, h).translate(0.62, 6.64 - h / 2, 0.012);
    const backFace = new THREE.PlaneGeometry(w, h).rotateY(Math.PI).translate(0.62, 6.64 - h / 2, -0.012);
    for (const g of [front, backFace]) {
      const uv = g.getAttribute("uv") as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setX(i, u0 + uv.getX(i) * (u1 - u0));
      g.applyMatrix4(basis);
      fabric.push(g);
    }
  }
  const fabricMesh = new THREE.Mesh(mergeGeometries(fabric, false)!, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.88 }));
  fabricMesh.castShadow = true;
  fabricMesh.receiveShadow = true;
  fabricMesh.name = "banners";
  const poleMesh = new THREE.Mesh(merged(poles), createBronzeMaterial());
  poleMesh.castShadow = true;
  scene.add(fabricMesh, poleMesh);
}
