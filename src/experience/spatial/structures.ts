/**
 * Physical installation structures behind the HTML boards, in one design
 * language that varies by section:
 *
 *  - a bevelled ivory frame with rounded corners and a raised lip around the
 *    HTML face, plus a slim bronze ledge beneath it
 *  - supports by kind: twin posts, a central spine (engineering metrics),
 *    stone piers (entrance), slender posts with a bronze tie (projects)
 *  - a two-step concrete pedestal with a bronze inlay and a warm LED line,
 *    trimmed so it never reaches into the carriageway (the entrance board
 *    stands on two stone piers with their own footings instead)
 *  - a warm light pool on the paving and a soft contact shadow
 *  - at night, lit like a billboard: a row of lamps on arms above the frame
 *    with glowing heads and halos, a warm backlight glow spilling round the
 *    frame into the dark, and a frame that catches the lamps' light
 *
 * Only the board's world size feeds the camera; nothing here moves it.
 */

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { FlatStop } from "@/data/chapters";
import {
  ADD_LIGHT,
  PALETTE,
  createBronzeMaterial,
  createCharcoalMetalMaterial,
  createContactShadowMaterial,
  createGlowMaterial,
  createHaloMaterial,
  createLightPoolMaterial,
} from "../materials/world-materials";
import { ROAD, type Road } from "../layout";
import type { BoardFrame } from "./frames";

const UP = new THREE.Vector3(0, 1, 0);
/** Visible frame around the HTML face (m). */
export const FRAME_MARGIN = 0.2;
/** Corner radius of the HTML boards (CSS px; matches Installation.module.scss). */
export const BOARD_RADIUS_PX = 12;
const DEPTH = 0.34;
const BEVEL = 0.035;
const PLINTH_TOP = 0.55;

export type StructureMaterials = {
  frame: THREE.MeshStandardMaterial;
  stone: THREE.MeshStandardMaterial;
  bronze: THREE.MeshStandardMaterial;
  glow: THREE.MeshBasicMaterial;
  shadow: THREE.ShaderMaterial;
  pool: THREE.ShaderMaterial;
  lamp: THREE.MeshStandardMaterial;
  lampGlow: THREE.MeshBasicMaterial;
  lampHalo: THREE.ShaderMaterial;
  backlight: THREE.ShaderMaterial;
};

/** Billboard light colour: a warm white, so the boards read as lit at night. */
const BILLBOARD_LIGHT = 0xffe2b8;

export function createStructureMaterials(): StructureMaterials {
  return {
    // The frame catches the billboard lamps' light: a faint warm glow.
    frame: new THREE.MeshStandardMaterial({ color: 0xf4f2ed, roughness: 0.62, emissive: 0xb39572, emissiveIntensity: 0.5 }),
    stone: new THREE.MeshStandardMaterial({ color: PALETTE.concrete, roughness: 0.88 }),
    bronze: createBronzeMaterial(),
    glow: createGlowMaterial(3.0),
    shadow: createContactShadowMaterial(0.34),
    pool: createLightPoolMaterial(0.55, BILLBOARD_LIGHT),
    lamp: createCharcoalMetalMaterial(),
    lampGlow: createGlowMaterial(4.0),
    lampHalo: createHaloMaterial(1, 0.8, BILLBOARD_LIGHT),
    backlight: createBacklightMaterial(),
  };
}

/**
 * Warm light spilling round a lit board into the night: a quad behind the
 * frame whose glow falls off with distance (metres) from the frame's rounded
 * rectangle. Per-vertex `aOuter` / `aInner` carry the quad's and the frame's
 * half sizes, so every board shares one merged mesh.
 */
function createBacklightMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    ...ADD_LIGHT,
    fog: true,
    uniforms: { ...THREE.UniformsLib.fog, uColor: { value: new THREE.Color(BILLBOARD_LIGHT) }, uStrength: { value: 0.3 } },
    vertexShader: /* glsl */ `
      #include <common>
      #include <fog_pars_vertex>
      attribute vec2 aOuter;
      attribute vec2 aInner;
      varying vec2 vP;
      varying vec2 vInner;
      varying float vSpread;
      void main() {
        vP = (uv * 2.0 - 1.0) * aOuter;
        vInner = aInner;
        vSpread = aOuter.x - aInner.x;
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
      varying vec2 vP;
      varying vec2 vInner;
      varying float vSpread;
      void main() {
        vec2 q = abs(vP) - vInner;
        float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
        // Falls to exactly zero before the quad's edge: no visible box.
        float edge = 1.0 - smoothstep(vSpread * 0.35, vSpread * 0.95, d);
        float a = (exp(-max(d, 0.0) * 2.2) * 0.75 + exp(-max(d, 0.0) * 7.0) * 0.6) * smoothstep(-0.2, 0.05, d) * edge;
        gl_FragColor = vec4(uColor * a * uStrength, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #ifdef USE_FOG
          #ifdef FOG_EXP2
            float ff = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
          #else
            float ff = smoothstep(fogNear, fogFar, vFogDepth);
          #endif
          gl_FragColor.rgb *= 1.0 - ff;
        #endif
      }
    `,
  });
}

export function disposeStructureMaterials(m: StructureMaterials) {
  Object.values(m).forEach((mat) => mat.dispose());
}

export function roundedRect<T extends THREE.Path>(w: number, h: number, r: number, path: T, reverse = false): T {
  const x = -w / 2;
  const y = -h / 2;
  r = Math.min(r, w / 2, h / 2);
  if (!reverse) {
    path.moveTo(x + r, y);
    path.lineTo(x + w - r, y);
    path.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
    path.lineTo(x + w, y + h - r);
    path.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
    path.lineTo(x + r, y + h);
    path.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
    path.lineTo(x, y + r);
    path.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  } else {
    path.moveTo(x + r, y);
    path.absarc(x + r, y + r, r, Math.PI * 1.5, Math.PI, true);
    path.lineTo(x, y + h - r);
    path.absarc(x + r, y + h - r, r, Math.PI, Math.PI / 2, true);
    path.lineTo(x + w - r, y + h);
    path.absarc(x + w - r, y + h - r, r, Math.PI / 2, 0, true);
    path.lineTo(x + w, y + r);
    path.absarc(x + w - r, y + r, r, 0, -Math.PI / 2, true);
  }
  return path;
}

type Post = { x: number; sx: number; sz: number };

/** Support layout per installation kind (x as a fraction of the card width). */
function supportsFor(stop: FlatStop, w: number): { posts: Post[]; tie: boolean } {
  switch (stop.kind) {
    case "hero":
      return { posts: [-0.3, 0.3].map((x) => ({ x, sx: 0.5, sz: 0.7 })), tie: false };
    case "metrics":
      return { posts: [{ x: 0, sx: Math.min(1.1, w * 0.1), sz: 0.3 }], tie: false };
    case "project":
    case "supporting":
      return { posts: [-0.32, 0.32].map((x) => ({ x, sx: 0.18, sz: 0.18 })), tie: true };
    case "skills":
      return { posts: [-0.38, 0, 0.38].map((x) => ({ x, sx: 0.26, sz: 0.34 })), tie: false };
    default:
      return { posts: [-0.36, 0.36].map((x) => ({ x, sx: 0.24, sz: 0.34 })), tie: false };
  }
}

export type BoardRect = { x: number; y: number; w: number; h: number };

/**
 * Build the structure for one installation into `group` (cleared by the
 * caller). `centre` is the HTML element's world centre, `scale` metres per
 * CSS px, `width` the board's world width.
 */
export function buildStructure(
  group: THREE.Group,
  stop: FlatStop,
  frame: BoardFrame,
  centre: THREE.Vector3,
  scale: number,
  width: number,
  css: { w: number; h: number },
  rects: BoardRect[],
  mats: StructureMaterials,
  road: Road,
) {
  const q = frame.quaternion;
  const yaw = new THREE.Quaternion().setFromAxisAngle(UP, Math.atan2(frame.facing.x, frame.facing.z));
  const elevated = stop.kind === "contact";
  const piers = stop.kind === "hero";
  const floor = elevated ? frame.base : piers ? 0.4 : PLINTH_TOP;
  // Parts are baked into world space and merged into one mesh per material.
  const parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const add = (g: THREE.BufferGeometry, m: THREE.Material, pos: THREE.Vector3, quat: THREE.Quaternion, scale = new THREE.Vector3(1, 1, 1)) => {
    const geo = g.index ? g.toNonIndexed() : g;
    if (geo !== g) g.dispose();
    geo.applyMatrix4(new THREE.Matrix4().compose(pos, quat, scale));
    const list = parts.get(m) ?? [];
    list.push(geo);
    parts.set(m, list);
  };
  const local = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyQuaternion(q).add(centre);

  // Corner radii concentric with the HTML board's rounded corners.
  const rr = BOARD_RADIUS_PX * scale;
  const halos: THREE.Vector3[] = [];
  for (const r of rects) {
    const w = r.w * scale;
    const h = r.h * scale;
    const lx = (r.x + r.w / 2 - css.w / 2) * scale;
    const ly = -(r.y + r.h / 2 - css.h / 2) * scale;
    // Bevelled frame slab: front face just behind the HTML plane.
    const slab = new THREE.ExtrudeGeometry(roundedRect(w + FRAME_MARGIN * 2 - BEVEL * 2, h + FRAME_MARGIN * 2 - BEVEL * 2, rr + FRAME_MARGIN - BEVEL, new THREE.Shape()), {
      depth: DEPTH,
      bevelEnabled: true,
      bevelThickness: BEVEL,
      bevelSize: BEVEL,
      bevelSegments: 2,
      curveSegments: 5,
    });
    slab.translate(0, 0, -(DEPTH + BEVEL * 2) - 0.03);
    add(slab, mats.frame, local(lx, ly, 0), q);
    // Raised lip framing the face.
    const lipShape = roundedRect(w + FRAME_MARGIN * 2 - 0.1, h + FRAME_MARGIN * 2 - 0.1, rr + FRAME_MARGIN - 0.05, new THREE.Shape());
    lipShape.holes.push(roundedRect(w + 0.05, h + 0.05, rr + 0.025, new THREE.Path(), true));
    const lip = new THREE.ExtrudeGeometry(lipShape, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 1, curveSegments: 5 });
    lip.translate(0, 0, -0.045);
    add(lip, mats.frame, local(lx, ly, 0), q);
    // Slim bronze ledge centred beneath the face.
    add(new THREE.BoxGeometry(Math.min(w * 0.36, 3.4), 0.03, 0.05), mats.bronze, local(lx, ly - h / 2 - FRAME_MARGIN * 0.52, -0.005), q);

    // Billboard lighting. A warm glow behind the frame spills into the night.
    const spread = 1.8;
    const inner = new THREE.Vector2(w / 2 + FRAME_MARGIN, h / 2 + FRAME_MARGIN);
    const outer = inner.clone().addScalar(spread);
    const back = new THREE.PlaneGeometry(outer.x * 2, outer.y * 2);
    const count = back.getAttribute("position").count;
    back.setAttribute("aOuter", new THREE.Float32BufferAttribute(Array.from({ length: count }, () => [outer.x, outer.y]).flat(), 2));
    back.setAttribute("aInner", new THREE.Float32BufferAttribute(Array.from({ length: count }, () => [inner.x, inner.y]).flat(), 2));
    back.deleteAttribute("normal");
    add(back, mats.backlight, local(lx, ly, -(DEPTH + BEVEL * 2) - 0.08), q);
    // A row of lamps on arms above the frame, leaning out over the face.
    const lampCount = Math.max(2, Math.round(w / 2.4));
    const top = ly + h / 2 + FRAME_MARGIN;
    for (let i = 0; i < lampCount; i++) {
      const x = lx + (((i + 0.5) / lampCount) * 2 - 1) * (w / 2) * 0.96;
      add(new THREE.BoxGeometry(0.05, 0.36, 0.05), mats.lamp, local(x, top + 0.16, -DEPTH / 2 - 0.05), q);
      add(new THREE.BoxGeometry(0.04, 0.04, 1.0), mats.lamp, local(x, top + 0.33, 0.28), q);
      const tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.5);
      const headQ = q.clone().multiply(tilt);
      add(new THREE.BoxGeometry(0.42, 0.09, 0.2), mats.lamp, local(x, top + 0.3, 0.8), headQ);
      add(new THREE.BoxGeometry(0.36, 0.012, 0.15), mats.lampGlow, local(x, top + 0.3, 0.8).add(new THREE.Vector3(0, -0.05, 0).applyQuaternion(headQ)), headQ);
      halos.push(local(x, top + 0.22, 0.86));
    }

    // Supports from the frame's lower edge down to the pedestal.
    const { posts, tie } = supportsFor(stop, w);
    const tops: THREE.Vector3[] = [];
    for (const p of posts) {
      const top = local(lx + p.x * w, ly - h / 2 - FRAME_MARGIN + 0.05, -DEPTH / 2 - 0.05);
      const len = top.y - floor;
      if (len < 0.15) continue;
      tops.push(top);
      add(new THREE.BoxGeometry(p.sx, len, p.sz), mats.stone, new THREE.Vector3(top.x, floor + len / 2, top.z), yaw);
      if (piers) {
        add(new THREE.BoxGeometry(p.sx + 0.9, floor, p.sz + 0.9), mats.stone, new THREE.Vector3(top.x, floor / 2, top.z), yaw);
        add(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mats.shadow, new THREE.Vector3(top.x, 0.19, top.z), yaw, new THREE.Vector3(p.sx + 2.4, 1, p.sz + 2.4));
      }
      add(new THREE.BoxGeometry(p.sx + 0.06, 0.1, p.sz + 0.06), mats.bronze, new THREE.Vector3(top.x, floor + 0.12, top.z), yaw);
      add(new THREE.BoxGeometry(p.sx + 0.04, 0.05, p.sz + 0.04), mats.bronze, new THREE.Vector3(top.x, top.y - 0.03, top.z), yaw);
    }
    if (tie && tops.length === 2) {
      const a = tops[0];
      const b = tops[1];
      const span = Math.hypot(b.x - a.x, b.z - a.z);
      const mid = new THREE.Vector3((a.x + b.x) / 2, floor + 0.32, (a.z + b.z) / 2);
      add(new THREE.BoxGeometry(span, 0.05, 0.05), mats.bronze, mid, yaw);
    }
  }

  if (!elevated && !piers) pedestal(add, frame, width, yaw, mats, road);
  const additive = new Set<THREE.Material>([mats.pool, mats.shadow, mats.glow, mats.lampGlow, mats.backlight]);
  for (const [m, list] of parts) {
    const mesh = new THREE.Mesh(mergeGeometries(list, false)!, m);
    list.forEach((g) => g.dispose());
    mesh.castShadow = m === mats.frame || m === mats.stone || m === mats.lamp;
    mesh.receiveShadow = !additive.has(m);
    if (m === mats.shadow) mesh.renderOrder = 1;
    if (m === mats.pool) mesh.renderOrder = 2;
    if (m === mats.backlight) mesh.renderOrder = 3;
    group.add(mesh);
  }
  // Glow round each lamp head (camera-facing, instanced).
  if (halos.length) {
    const haloMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mats.lampHalo, halos.length);
    const m4 = new THREE.Matrix4();
    halos.forEach((p, i) => haloMesh.setMatrixAt(i, m4.compose(p, new THREE.Quaternion(), new THREE.Vector3(0.55, 0.55, 0.55))));
    haloMesh.renderOrder = 3;
    group.add(haloMesh);
  }
}

type Add = (g: THREE.BufferGeometry, m: THREE.Material, pos: THREE.Vector3, quat: THREE.Quaternion, scale?: THREE.Vector3) => void;

/**
 * Two-step pedestal with bronze inlay and LED line, a warm pool and a
 * contact shadow. Its road-side end is trimmed to stay on the paving.
 */
function pedestal(add: Add, frame: BoardFrame, width: number, yaw: THREE.Quaternion, mats: StructureMaterials, road: Road) {
  const g0 = frame.ground.clone();
  const fwd = frame.facing.clone();
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(yaw);
  const clear = ROAD.width / 2 + 0.55;
  const lat = (t: number) => Math.abs(road.locate(g0.x + right.x * t, g0.z + right.z * t).lateral);
  const l0 = lat(0);
  const trim = (t: number) => {
    const l1 = lat(t);
    return l1 >= clear || l0 <= clear ? t : (t * (l0 - clear)) / (l0 - l1);
  };
  const half = (width + 3) / 2;
  const t0 = trim(-half);
  const t1 = trim(half);
  const len = t1 - t0;
  const c = g0.clone().addScaledVector(right, (t0 + t1) / 2);
  add(new THREE.BoxGeometry(len, 0.3, 3.0), mats.stone, c.clone().setY(0.15), yaw);
  add(new THREE.BoxGeometry(len - 0.8, PLINTH_TOP - 0.3, 2.2), mats.stone, c.clone().setY((PLINTH_TOP + 0.3) / 2), yaw);
  // Bronze inlay on the pedestal face and a warm LED line along its top edge.
  add(new THREE.BoxGeometry(len - 2.2, 0.022, 0.012), mats.bronze, c.clone().setY(0.42).addScaledVector(fwd, 1.1 + 0.006), yaw);
  add(new THREE.BoxGeometry(len - 1.3, 0.022, 0.028), mats.glow, c.clone().setY(PLINTH_TOP + 0.011).addScaledVector(fwd, 1.1 - 0.03), yaw);
  // Warm pool on the paving in front (the billboard's light), and a soft
  // contact shadow around the base.
  add(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), mats.pool, c.clone().setY(0.2).addScaledVector(fwd, 2.8), yaw, new THREE.Vector3(len / 2 + 1.6, 1, 4.2));
  add(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mats.shadow, c.clone().setY(0.19), yaw, new THREE.Vector3(len + 1.4, 1, 4.4));
}
