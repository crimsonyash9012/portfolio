/**
 * Streets and ground: the main road (asphalt, gutters, markings), real curbs
 * with a vertical face, tiled pavements, side streets with pedestrian
 * crossings, warm light strips along the curbs, the stone ground plane with
 * baked contact shadows (an AO texture painted from every footprint) and the
 * sky dome.
 */

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ROAD, SIDE_STREETS, type Road } from "../layout";
import type { P2 } from "../buildings/geometry";
import {
  WORLD_COLORS,
  createGroundMaterial,
  createPavementMaterial,
  createRoadMaterial,
  createSkyMaterial,
  createGlowMaterial,
  PALETTE,
} from "../materials/world-materials";
import type { WorldUniforms } from "../core/uniforms";

/**
 * Horizontal ribbon along the road between two lateral offsets at height y.
 * aUV = (lateral metres, metres along); uv = (0..1 across, s / 10).
 */
function ribbon(road: Road, from: number, to: number, y: number, sStart = 0, sEnd = road.length, step = 2) {
  const pos: number[] = [];
  const auv: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const n = Math.max(1, Math.ceil((sEnd - sStart) / step));
  for (let i = 0; i <= n; i++) {
    const s = sStart + ((sEnd - sStart) * i) / n;
    const f = road.frame(s);
    const a = f.point.clone().addScaledVector(f.right, from);
    const b = f.point.clone().addScaledVector(f.right, to);
    pos.push(a.x, y, a.z, b.x, y, b.z);
    auv.push(from, s, to, s);
    uv.push(0, s / 10, 1, s / 10);
    if (i < n) {
      const k = i * 2;
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aUV", new THREE.Float32BufferAttribute(auv, 2));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  if (g.getAttribute("normal").getY(0) < 0) {
    const ix = g.getIndex()!.array as Uint16Array | Uint32Array;
    for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]];
    g.computeVertexNormals();
  }
  return g;
}

/** Vertical face along the road at a lateral offset; `towardCentre` picks its facing. */
function face(road: Road, lateral: number, y0: number, y1: number, towardCentre: boolean, sStart = 0, sEnd = road.length, step = 2) {
  const pos: number[] = [];
  const auv: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const n = Math.max(1, Math.ceil((sEnd - sStart) / step));
  for (let i = 0; i <= n; i++) {
    const s = sStart + ((sEnd - sStart) * i) / n;
    const p = road.at(s, lateral);
    pos.push(p.x, y0, p.z, p.x, y1, p.z);
    auv.push(lateral, s, lateral, s);
    uv.push(0, 0, 1, 0);
    if (i < n) {
      const k = i * 2;
      idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aUV", new THREE.Float32BufferAttribute(auv, 2));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // Orient: normal should point towards (or away from) the centreline.
  const nrm = new THREE.Vector3().fromBufferAttribute(g.getAttribute("normal") as THREE.BufferAttribute, 0);
  const f = road.frame(sStart);
  const outward = f.right.clone().multiplyScalar(Math.sign(lateral) || 1);
  const pointsOut = nrm.dot(outward) > 0;
  if (pointsOut === towardCentre) {
    const ix = g.getIndex()!.array as Uint16Array | Uint32Array;
    for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]];
    g.computeVertexNormals();
  }
  return g;
}

/** Straight strip from p0 to p1 (world), width w; aUV = (lateral m, 1e5 + distance). */
function strip(p0: THREE.Vector3, p1: THREE.Vector3, w: number, y: number) {
  const dir = p1.clone().sub(p0).setY(0);
  const len = dir.length();
  dir.normalize();
  const side = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(w / 2);
  const pts = [p0.clone().sub(side), p0.clone().add(side), p1.clone().sub(side), p1.clone().add(side)];
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pts.flatMap((p) => [p.x, y, p.z]), 3));
  g.setAttribute("aUV", new THREE.Float32BufferAttribute([-w / 2, 1e5, w / 2, 1e5, -w / 2, 1e5 + len, w / 2, 1e5 + len], 2));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2));
  g.setIndex([0, 2, 1, 1, 2, 3]);
  g.computeVertexNormals();
  if (g.getAttribute("normal").getY(0) < 0) {
    g.setIndex([0, 1, 2, 1, 3, 2]);
    g.computeVertexNormals();
  }
  return g;
}

/** Warm light spill on the asphalt beside a curb strip: bright at the curb, fading across. */
function createSpillMaterial(strength: number) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    fog: true,
    uniforms: { ...THREE.UniformsLib.fog, uColor: { value: new THREE.Color(PALETTE.warm) }, uStrength: { value: strength } },
    vertexShader: /* glsl */ `
      #include <common>
      #include <fog_pars_vertex>
      varying float vX;
      void main() {
        vX = uv.x;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <fog_pars_fragment>
      uniform vec3 uColor;
      uniform float uStrength;
      varying float vX;
      void main() {
        float a = pow(1.0 - clamp(vX, 0.0, 1.0), 2.4) * uStrength;
        gl_FragColor = vec4(uColor * a, 1.0);
        #include <colorspace_fragment>
        #ifdef USE_FOG
          float ff = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
          gl_FragColor.rgb *= 1.0 - ff;
        #endif
      }
    `,
  });
}

export function buildStreets(scene: THREE.Scene, road: Road, sunDir: THREE.Vector3) {
  const group = new THREE.Group();
  group.name = "streets";
  const half = ROAD.width / 2;
  const roadMat = createRoadMaterial(half);
  const paveMat = createPavementMaterial();
  const curbMat = new THREE.MeshStandardMaterial({ color: WORLD_COLORS.curb, roughness: 0.84 });
  const add = (g: THREE.BufferGeometry, m: THREE.Material, shadow = true) => {
    const mesh = new THREE.Mesh(g, m);
    mesh.receiveShadow = shadow;
    group.add(mesh);
    return mesh;
  };

  const CURB = 0.28;
  const TOP = 0.17;
  const roadParts: THREE.BufferGeometry[] = [ribbon(road, -half, half, 0.02, 0, road.length, 2)];
  const paveParts: THREE.BufferGeometry[] = [];
  const curbParts: THREE.BufferGeometry[] = [];
  const glowParts: THREE.BufferGeometry[] = [];
  const spillParts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    const inner = side * half;
    const curbOut = side * (half + CURB);
    const outer = side * (half + ROAD.pavement);
    // Curb: top, a vertical face towards the road, and a small arris.
    curbParts.push(ribbon(road, Math.min(inner, curbOut), Math.max(inner, curbOut), TOP + 0.005));
    curbParts.push(face(road, inner, 0.02, TOP + 0.005, true));
    paveParts.push(ribbon(road, Math.min(curbOut, outer), Math.max(curbOut, outer), TOP));
    // Outer edge of the pavement down to the ground plane.
    curbParts.push(face(road, outer, 0, TOP, false));
    // Warm LED strip on the curb face with a soft spill on the asphalt.
    glowParts.push(face(road, inner - side * 0.02, 0.055, 0.085, true));
    spillParts.push(ribbon(road, inner, inner - side * 0.75, 0.026));
  }
  // Side streets and their pavements.
  for (const s of SIDE_STREETS) {
    const f = road.frame(s);
    for (const side of [-1, 1]) {
      const a = f.point.clone().addScaledVector(f.right, side * (half + ROAD.pavement));
      const b = f.point.clone().addScaledVector(f.right, side * 230);
      roadParts.push(strip(a, b, 8, 0.03));
      for (const k of [-1, 1]) {
        const off = new THREE.Vector3().copy(f.tangent).multiplyScalar(k * 5.6);
        paveParts.push(strip(a.clone().add(off), b.clone().add(off), 3.2, 0.15));
      }
    }
  }
  const merge = (parts: THREE.BufferGeometry[]) => {
    const m = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)), false)!;
    parts.forEach((p) => p.dispose());
    return m;
  };
  add(merge(roadParts), roadMat);
  add(merge(paveParts), paveMat);
  const curbs = add(merge(curbParts), curbMat);
  curbs.castShadow = false;
  const glow = add(merge(glowParts), createGlowMaterial(1.7), false);
  glow.name = "curb-light";
  const spill = add(merge(spillParts), createSpillMaterial(0.32), false);
  spill.renderOrder = 2;

  // Pedestrian crossings across the main road at each side street.
  const zebra: THREE.BufferGeometry[] = [];
  for (const st of SIDE_STREETS) {
    for (let k = 0; k < 11; k++) {
      const lat = -half + 0.55 + k * 1.0;
      if (Math.abs(lat) > half - 0.4) continue;
      zebra.push(ribbon(road, lat - 0.25, lat + 0.25, 0.028, st - 11.5, st - 8.5, 1.5));
    }
  }
  const zebraMesh = add(merge(zebra), new THREE.MeshStandardMaterial({ color: 0xdedbd4, roughness: 0.72, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
  zebraMesh.name = "crossings";
  scene.add(group);

  // Sky dome.
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 48, 24), createSkyMaterial(sunDir));
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  scene.add(sky);
  return group;
}

/** Ground plane with contact shadows baked from footprints (soft occlusion + tight contact). */
export function buildGround(scene: THREE.Scene, u: WorldUniforms, footprints: P2[][], tierLow: boolean) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const fp of footprints) {
    for (const [x, z] of fp) {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minZ = Math.min(minZ, z);
      maxZ = Math.max(maxZ, z);
    }
  }
  const pad = 24;
  minX -= pad;
  minZ -= pad;
  maxX += pad;
  maxZ += pad;
  const size = tierLow ? 1024 : 2048;
  const w = maxX - minX;
  const h = maxZ - minZ;
  // Fill every footprint once (no filter), then blur the whole image twice:
  // a broad pass for sky occlusion and a tight pass for the contact line.
  // (Blurring each polygon individually is thousands of GPU filter passes.)
  const cw = Math.round(size * Math.min(1, w / h));
  const ch = Math.round(size * Math.min(1, h / w));
  const mask = document.createElement("canvas");
  mask.width = cw;
  mask.height = ch;
  const mctx = mask.getContext("2d")!;
  const sx = cw / w;
  const sz = ch / h;
  mctx.fillStyle = "#fff";
  for (const fp of footprints) {
    mctx.beginPath();
    fp.forEach(([x, z], i) => {
      const px = (x - minX) * sx;
      const pz = (z - minZ) * sz;
      if (i === 0) mctx.moveTo(px, pz);
      else mctx.lineTo(px, pz);
    });
    mctx.closePath();
    mctx.fill();
  }
  const canvas = document.createElement("canvas");
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, cw, ch);
  ctx.globalAlpha = 0.34;
  ctx.filter = `blur(${Math.max(1, 7 * sx)}px)`;
  ctx.drawImage(mask, 0, 0);
  ctx.globalAlpha = 0.6;
  ctx.filter = `blur(${Math.max(1, 1.6 * sx)}px)`;
  ctx.drawImage(mask, 0, 0);
  ctx.globalAlpha = 1;
  ctx.filter = "none";
  mask.width = mask.height = 0;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.flipY = false; // uv.y = 0 ↔ minZ (first canvas row)
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 4;
  u.uAO.value = tex;
  u.uAOBounds.value.set(minX, minZ, w, h);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), createGroundMaterial(u));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  return ground;
}
