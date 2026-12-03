/**
 * Procedural building archetypes. Each builds a believable white
 * architectural-model building inside a lot (w along the road, d away from
 * it) from extruded footprints: projecting floor slabs over recessed glass,
 * pilotis, white structural frames, cantilevers, setbacks with terraces,
 * thin overhanging roof plates, entrance canopies and rooftop plant.
 *
 * Front rows (row 0–1) carry the full detail; distant rows fall back to
 * simple massing with shader facades, so detail follows distance.
 * Variation comes from a seeded RNG, so the city is identical on every visit.
 */

import { WIN, chamfered, rect, regular, roof, type P2 } from "../buildings/geometry";
import type { CityBuilder } from "./CityBuilder";

export type Lot = {
  x: number;
  z: number;
  /** Rotation in geometry.ts convention: local +x runs along the road. */
  rot: number;
  w: number;
  d: number;
  /** -1 / +1: which local-z direction faces the road. */
  face: number;
  row: number;
  r: () => number;
};

/** The main volume an archetype built, in lot-local terms (used for skybridges). */
export type Built = { lx: number; lz: number; w: number; d: number; top: number };

const WHITE = [0xf4f4f0, 0xf1f1ec, 0xeeefeb, 0xebece8, 0xf6f5f1];
/** Floor slabs, roof plates and frames: the brightest white. */
const SLAB = 0xf7f6f2;
const SECOND = 0xe4e6e3;
const RECESS = 0xd6d9d8;
const ROOF = 0xe8e9e6;

const pick = <T,>(r: () => number, arr: T[]) => arr[Math.floor(r() * arr.length) % arr.length];

/** Lot-local rectangle → world footprint. */
export function R(lot: Lot, w: number, d: number, lx = 0, lz = 0, extraRot = 0): P2[] {
  const c = Math.cos(lot.rot);
  const s = Math.sin(lot.rot);
  const wx = lot.x + lx * c - lz * s;
  const wz = lot.z + lx * s + lz * c;
  return rect(w, d, wx, wz, lot.rot + extraRot);
}

/** Lot-local rectangle with bevelled corners → world footprint. */
export function RC(lot: Lot, w: number, d: number, bevel: number, lx = 0, lz = 0): P2[] {
  const [x, z] = W(lot, lx, lz);
  return chamfered(w, d, bevel, x, z, lot.rot);
}

export function W(lot: Lot, lx: number, lz: number): [number, number] {
  const c = Math.cos(lot.rot);
  const s = Math.sin(lot.rot);
  return [lot.x + lx * c - lz * s, lot.z + lx * s + lz * c];
}

export function parapet(b: CityBuilder, lot: Lot, w: number, d: number, lx: number, lz: number, top: number, color: number) {
  const t = 0.4;
  const h = 0.9;
  const strips: [number, number, number, number][] = [
    [w, t, 0, -d / 2 + t / 2],
    [w, t, 0, d / 2 - t / 2],
    [t, d - 2 * t, -w / 2 + t / 2, 0],
    [t, d - 2 * t, w / 2 - t / 2, 0],
  ];
  for (const [sw, sd, ox, oz] of strips) {
    b.mass(R(lot, sw, sd, lx + ox, lz + oz), h, { color }, { base: top, edges: false, occlude: false });
  }
}

/** Thin projecting plate (floor slab, roof, canopy) with a visible soffit. */
function plate(b: CityBuilder, fp: P2[], base: number, t: number, edges = true, color = SLAB) {
  b.mass(fp, t, { color }, { base, bottom: true, occlude: false, shadow: false, edges });
}

/** Slim octagonal column in lot-local coordinates. */
function column(b: CityBuilder, lot: Lot, lx: number, lz: number, radius: number, height: number, base = 0, color = SLAB) {
  const [x, z] = W(lot, lx, lz);
  b.mass(regular(8, radius, x, z, lot.rot + Math.PI / 8), height, { color }, { base, edges: false, occlude: false, shadow: false });
}

function plant(b: CityBuilder, lot: Lot, w: number, d: number, top: number, lz = 0) {
  const n = 1 + Math.floor(lot.r() * 2);
  for (let i = 0; i < n; i++) {
    const pw = 2 + lot.r() * 3;
    const pd = 2 + lot.r() * 3;
    const lx = (lot.r() - 0.5) * (w - pw - 3);
    const oz = (lot.r() - 0.5) * (d - pd - 3);
    b.mass(R(lot, pw, pd, lx, lz + oz), 1.4 + lot.r() * 1.6, { color: RECESS }, { base: top, occlude: false, edges: false });
  }
}

/**
 * Entrance on the road face (faceZ = lot-local z of the facade): a glazed
 * door bay, a thin canopy on two slim posts and a low stone step.
 */
function entrance(b: CityBuilder, lot: Lot, lx: number, faceZ: number, width: number, height: number) {
  const f = lot.face;
  const depth = 2.6;
  b.mass(R(lot, width * 0.62, 0.16, lx, faceZ + f * 0.08), height - 0.2, { color: SLAB, win: WIN.lobby, seed: lot.r() }, { edges: false, occlude: false, shadow: false });
  plate(b, R(lot, width, depth, lx, faceZ + (f * depth) / 2), height, 0.3);
  for (const k of [-1, 1]) column(b, lot, lx + k * (width / 2 - 0.35), faceZ + f * (depth - 0.35), 0.11, height);
  b.mass(R(lot, width + 1.2, 1.5, lx, faceZ + f * 0.75), 0.16, { color: SECOND }, { edges: false, occlude: false, shadow: false });
}

/** A rooftop pavilion: setback glass room under a thin overhanging plate. */
function pavilion(b: CityBuilder, lot: Lot, w: number, d: number, lx: number, lz: number, top: number, seed: number) {
  b.mass(R(lot, w, d, lx, lz), 3.2, { color: SLAB, seed, win: WIN.glass, lit: 0.2 }, { base: top, cap: false, occlude: false, shadow: false, edges: false });
  plate(b, R(lot, w + 2.4, d + 2, lx, lz), top + 3.2, 0.4);
}

// ---------------------------------------------------------------------------

export function office(b: CityBuilder, lot: Lot, height: number): Built {
  const { r } = lot;
  const near = lot.row <= 1;
  const w = lot.w * (0.82 + r() * 0.18);
  const d = lot.d * (0.75 + r() * 0.25);
  const ground = 4.4;
  const color = pick(r, WHITE);
  const win = pick(r, [WIN.curtain, WIN.pilasters, WIN.ribbon, WIN.curtain]);
  const seed = r();
  // Subtle corner bevels on some blocks catch the light as a separate facet.
  const bevel = r() < 0.45 ? 0.8 + r() * 0.9 : 0;
  const body = (ww: number, dd: number) => (bevel ? RC(lot, ww, dd, bevel) : R(lot, ww, dd));
  // Recessed glazed ground storey under a crisp first-floor slab.
  b.mass(body(w - 2.2, d - 2.2), ground, { color, seed, win: WIN.lobby }, { edges: near, occlude: false, shadow: false });
  plate(b, body(w + 0.5, d + 0.5), ground, 0.5, near);
  b.mass(body(w, d), height - ground - 0.5, { color, seed, win }, { base: ground + 0.5, occlude: false });
  if (!bevel && r() < 0.5) parapet(b, lot, w, d, 0, 0, height, color);
  else plate(b, body(w + 1.2, d + 1.2), height, 0.7);
  plant(b, lot, w, d, height + (bevel ? 0.7 : 0));
  if (near) entrance(b, lot, (r() - 0.5) * w * 0.3, (lot.face * d) / 2, Math.min(10, w * 0.4), ground - 0.4);
  b.occluder(R(lot, w, d), 0, height);
  b.footprint(body(w, d));
  return { lx: 0, lz: 0, w, d, top: height };
}

/**
 * Horizontal layers: projecting white floor slabs over recessed glass
 * storeys, a glazed lobby behind pilotis, a deep roof plate and sometimes
 * full-height vertical fins on the road face.
 */
export function bands(b: CityBuilder, lot: Lot, height: number): Built {
  const { r } = lot;
  const near = lot.row <= 1;
  const w = lot.w * (0.84 + r() * 0.14);
  const d = Math.min(lot.d * 0.95, 15 + r() * 8);
  const lz = lot.face * (lot.d / 2 - d / 2 - 1);
  const color = pick(r, WHITE);
  const seed = r();
  const lobbyH = 4.6;
  const storey = 3.6;
  const slabT = 0.5;
  const floors = Math.max(2, Math.round((height - lobbyH) / storey));
  const top = lobbyH + floors * storey;
  const fp = R(lot, w, d, 0, lz);
  if (lot.row >= 3) {
    // Distant: one volume with ribbon glazing drawn by the shader.
    b.mass(fp, top, { color, seed, win: WIN.ribbon }, { occlude: false });
    plate(b, R(lot, w + 1, d + 1, 0, lz), top, 0.7, false);
    b.occluder(fp, 0, top);
    return { lx: 0, lz, w, d, top };
  }
  const out = 0.75 + r() * 0.5;
  const cw = w - out * 2;
  const cd = d - out * 2;
  const lit = 0.25 + r() * 0.3;
  b.mass(R(lot, cw - 2.6, cd - 2.6, 0, lz), lobbyH, { color, seed, win: WIN.lobby }, { edges: near, occlude: false, shadow: false, cap: false });
  for (let i = 0; i < floors; i++) {
    const y = lobbyH + i * storey;
    plate(b, fp, y, slabT, near);
    b.mass(R(lot, cw, cd, 0, lz), storey - slabT, { color: SLAB, seed, win: WIN.glass, lit }, { base: y + slabT, cap: false, occlude: false, shadow: false, edges: false });
  }
  // Roof plate: deeper overhang towards the road.
  const ov = 1.2 + r() * 1.4;
  plate(b, R(lot, w + 0.6, d + ov, 0, lz + (lot.face * ov) / 2), top, 0.8);
  // Pilotis along both long faces of the lobby.
  const n = Math.max(2, Math.round(w / 6.5));
  for (let i = 0; i <= n; i++) {
    const lx = -w / 2 + 1 + ((w - 2) * i) / n;
    for (const k of [-1, 1]) column(b, lot, lx, lz + k * (d / 2 - out - 0.4), 0.34, lobbyH);
  }
  // Vertical fins on the road face (about half of them).
  if (near && r() < 0.5) {
    const pitch = 3 + r() * 1.5;
    const m = Math.floor((w - 1) / pitch);
    for (let i = 0; i <= m; i++) {
      const lx = -((m * pitch) / 2) + i * pitch;
      b.mass(R(lot, 0.3, 0.75, lx, lz + lot.face * (d / 2 - 0.27)), top - lobbyH, { color: SLAB }, { base: lobbyH, edges: false, occlude: false, shadow: false });
    }
  }
  if (near && r() < 0.6) pavilion(b, lot, w * 0.34, d * 0.42, (r() - 0.5) * w * 0.3, lz - lot.face * d * 0.18, top + 0.8, seed);
  else plant(b, lot, w, d, top + 0.8, lz);
  if (near) entrance(b, lot, (r() - 0.5) * w * 0.25, lz + lot.face * (cd / 2 - 1.3), Math.min(9, w * 0.34), lobbyH - 0.5);
  b.occluder(fp, 0, top + 0.8);
  b.footprint(R(lot, w - out, d - out, 0, lz));
  return { lx: 0, lz, w, d, top };
}

/** Exoskeleton: a recessed glass box inside a white structural grid. */
export function frame(b: CityBuilder, lot: Lot, height: number): Built {
  const { r } = lot;
  const near = lot.row <= 1;
  const w = lot.w * (0.8 + r() * 0.16);
  const d = Math.min(lot.d * 0.95, 16 + r() * 8);
  const lz = lot.face * (lot.d / 2 - d / 2 - 1);
  const storey = 3.6;
  const levels = Math.max(3, Math.round(height / storey));
  const top = levels * storey;
  const inset = 1.1;
  const color = pick(r, WHITE);
  const seed = r();
  const fp = R(lot, w, d, 0, lz);
  b.mass(R(lot, w - inset * 2, d - inset * 2, 0, lz), top, { color, seed, win: WIN.curtain, lit: 0.4 }, { edges: false, occlude: false, shadow: false });
  plate(b, R(lot, w + 0.8, d + 0.8, 0, lz), top, 0.9, lot.row <= 2);
  b.occluder(fp, 0, top + 0.9);
  b.footprint(fp);
  if (lot.row >= 3) return { lx: 0, lz, w, d, top };
  const sq = 0.9;
  const nx = Math.max(2, Math.round(w / 7.5));
  const nz = Math.max(1, Math.round(d / 7.5));
  for (let i = 0; i <= nx; i++) {
    const lx = -w / 2 + sq / 2 + ((w - sq) * i) / nx;
    for (const k of [-1, 1]) b.mass(R(lot, sq, sq, lx, lz + k * (d / 2 - sq / 2)), top, { color: SLAB }, { edges: near, occlude: false, shadow: false });
  }
  for (let j = 1; j < nz; j++) {
    const oz = -d / 2 + sq / 2 + ((d - sq) * j) / nz;
    for (const k of [-1, 1]) b.mass(R(lot, sq, sq, k * (w / 2 - sq / 2), lz + oz), top, { color: SLAB }, { edges: near, occlude: false, shadow: false });
  }
  // Horizontal members every one or two storeys.
  const every = r() < 0.5 ? 2 : 1;
  for (let l = every; l < levels; l += every) plate(b, fp, l * storey - 0.28, 0.55, near);
  if (near) entrance(b, lot, (r() - 0.5) * w * 0.3, lz + lot.face * (d / 2 - inset), Math.min(9, w * 0.36), storey + 0.4);
  else plant(b, lot, w, d, top + 0.9, lz);
  return { lx: 0, lz, w, d, top };
}

/** A box floating over a smaller glazed podium, with its soffit exposed. */
export function cantilever(b: CityBuilder, lot: Lot, height: number): Built {
  const { r } = lot;
  const near = lot.row <= 1;
  const w = lot.w * (0.86 + r() * 0.12);
  const d = Math.min(lot.d * 0.95, 15 + r() * 7);
  const lz = lot.face * (lot.d / 2 - d / 2 - 1);
  const color = pick(r, WHITE);
  const seed = r();
  const podiumH = 7.4;
  const pw = w * (0.5 + r() * 0.15);
  const pd = d * 0.7;
  const plx = (r() > 0.5 ? 1 : -1) * ((w - pw) / 2) * 0.8;
  const plz = lz - (lot.face * (d - pd)) / 2;
  const top = Math.max(height, podiumH + 7.2);
  b.mass(R(lot, pw, pd, plx, plz), podiumH, { color, seed, win: WIN.lobby }, { occlude: false, shadow: false, edges: near });
  const upperWin = pick(r, [WIN.ribbon, WIN.glass, WIN.louvre, WIN.punched]);
  b.mass(R(lot, w, d, 0, lz), top - podiumH, { color, seed, win: upperWin }, { base: podiumH, bottom: true, occlude: false });
  plate(b, R(lot, w + 0.6, d + 0.6, 0, lz), top, 0.6, near);
  plant(b, lot, w, d, top + 0.6, lz);
  b.occluder(R(lot, w, d, 0, lz), podiumH, top - podiumH);
  b.occluder(R(lot, pw, pd, plx, plz), 0, podiumH);
  b.footprint(R(lot, pw, pd, plx, plz));
  return { lx: 0, lz, w, d, top };
}

export function stepped(b: CityBuilder, lot: Lot, height: number): Built {
  const { r } = lot;
  const near = lot.row <= 1;
  const tiers = 2 + Math.floor(r() * 3);
  let w = lot.w * (0.85 + r() * 0.15);
  let d = lot.d * (0.8 + r() * 0.2);
  const w0 = w;
  const d0 = d;
  let lx = 0;
  let lz = 0;
  let base = 0;
  let first = 0;
  const color = pick(r, WHITE);
  const win = pick(r, [WIN.ribbon, WIN.curtain, WIN.punched, WIN.louvre]);
  for (let i = 0; i < tiers; i++) {
    const h = (height / tiers) * (i === 0 ? 1.25 : 0.9 - i * 0.05);
    b.mass(R(lot, w, d, lx, lz), h, { color, seed: r(), win }, { base });
    base += h;
    if (i === 0) first = base;
    if (near) {
      // Terrace edge: a projecting slab with a low upstand and planters.
      plate(b, R(lot, w + 0.7, d + 0.7, lx, lz), base, 0.45);
      b.mass(R(lot, w + 0.7, 0.18, lx, lz + lot.face * (d / 2 + 0.26)), 1.0, { color: SLAB }, { base: base + 0.45, edges: false, occlude: false });
    } else {
      parapet(b, lot, w, d, lx, lz, base, color);
    }
    // Set back on one or two sides, leaving a terrace.
    const sx = w * (0.12 + r() * 0.12);
    const sz = d * (0.12 + r() * 0.16);
    w -= sx;
    d -= sz;
    lx += (r() > 0.5 ? 1 : -1) * sx * 0.5;
    lz += -lot.face * sz * 0.5;
    if (near && i < tiers - 1) {
      for (let k = 0; k < 3; k++) {
        const px = lx + (k - 1) * w * 0.3;
        b.mass(R(lot, 1.6, 1.0, px, lz + lot.face * (d / 2 + sz * 0.3)), 0.7, { color: SECOND }, { base: base + 0.45, edges: false, occlude: false });
      }
    }
  }
  b.mass(R(lot, w * 0.5, d * 0.5, lx, lz), 3, { color: SECOND }, { base: base + (near ? 0.45 : 0), occlude: false });
  return { lx: 0, lz: 0, w: w0, d: d0, top: first };
}

export function perimeter(b: CityBuilder, lot: Lot, height: number, pitched: boolean): Built {
  const { r } = lot;
  const near = lot.row <= 1;
  const w = lot.w;
  const d = lot.d;
  const ww = 9 + r() * 3;
  const color = pick(r, WHITE);
  const win = WIN.punched;
  const seed = r();
  const tall = r() > 0.6 ? 1.25 : 1;
  const cornice = r() < 0.55;
  const wings: [number, number, number, number, number][] = [
    [w, ww, 0, -d / 2 + ww / 2, lot.face < 0 ? tall : 1],
    [w, ww, 0, d / 2 - ww / 2, lot.face > 0 ? tall : 1],
    [ww, d - 2 * ww, -w / 2 + ww / 2, 0, 1],
    [ww, d - 2 * ww, w / 2 - ww / 2, 0, 1],
  ];
  for (const [ow, od, ox, oz, k] of wings) {
    const h = height * k;
    b.mass(R(lot, ow, od, ox, oz), h, { color, seed, win }, {});
    const [rx, rz] = W(lot, ox, oz);
    if (pitched) {
      // Roof with a slight eaves overhang.
      const alongX = ow > od;
      const rw = ow + 0.9;
      const rd = od + 0.9;
      b.add(roof(rw, rd, 3.2, alongX ? 1.5 : rw / 2, alongX ? rd / 2 : 1.5, rx, rz, lot.rot, h), { color: ROOF, seed }, { x: rx, z: rz });
    } else if (cornice) {
      plate(b, R(lot, ow + 0.7, od + 0.7, ox, oz), h, 0.55, near);
    } else {
      parapet(b, lot, ow, od, ox, oz, h, color);
    }
  }
  // Shopfront fascia along the road face.
  if (near) plate(b, R(lot, w + 0.2, 1.1, 0, lot.face * (d / 2 + 0.55)), 3.5, 0.32, true);
  return { lx: 0, lz: lot.face * (d / 2 - ww / 2), w, d: ww, top: height * (tall > 1 ? tall : 1) };
}

/** Low-rise: modern houses with glazed, set-back ground floors; some pitched. */
export function lowrise(b: CityBuilder, lot: Lot, height: number): Built | null {
  const { r } = lot;
  const n = 2 + Math.floor(r() * 2);
  const unit = lot.w / n;
  const towardRoad: P2 = [-Math.sin(lot.rot) * lot.face, Math.cos(lot.rot) * lot.face];
  for (let i = 0; i < n; i++) {
    const uw = unit * (0.86 + r() * 0.1);
    const ud = Math.min(lot.d, 11 + r() * 5);
    const lx = -lot.w / 2 + unit * (i + 0.5);
    const lz = lot.face * (lot.d / 2 - ud / 2 - r() * 2);
    const h = height * (0.8 + r() * 0.4);
    const color = pick(r, WHITE);
    const seed = r();
    const kind = r();
    const [rx, rz] = W(lot, lx, lz);
    if (kind < 0.32) {
      b.mass(R(lot, uw, ud, lx, lz), h, { color, seed, win: WIN.punched }, {});
      const hip = r() > 0.4;
      const rw = uw + 0.8;
      const rd = ud + 0.8;
      b.add(roof(rw, rd, 3 + r() * 1.5, hip ? 2.4 : rw / 2 - 0.01, rd / 2, rx, rz, lot.rot, h), { color: ROOF }, { x: rx, z: rz });
      continue;
    }
    // Glazed ground floor set back under a cantilevered upper storey.
    const gh = 3.6;
    const back = 1.8;
    b.mass(R(lot, uw - 1.2, ud - back, lx, lz - (lot.face * back) / 2), gh, { color, seed, win: WIN.lobby }, { occlude: false, shadow: false });
    const shed = kind > 0.84;
    b.mass(R(lot, uw, ud, lx, lz), h - gh, { color, seed, win: kind < 0.6 ? WIN.ribbon : WIN.punched }, { base: gh, bottom: true, occlude: false, slope: shed ? { dir: towardRoad, amount: 0.22 } : undefined });
    if (!shed) plate(b, R(lot, uw + 0.8, ud + 0.8, lx, lz), h, 0.35);
    else b.mass(R(lot, 0.3, ud, lx + uw / 2 - 0.15, lz), 0.6, { color: SLAB }, { base: h - 1, edges: false, occlude: false });
    b.occluder(R(lot, uw, ud, lx, lz), 0, h);
    b.footprint(R(lot, uw - 1.2, ud - back, lx, lz - (lot.face * back) / 2));
  }
  return null;
}

export function slab(b: CityBuilder, lot: Lot, height: number): Built {
  const { r } = lot;
  const d = Math.min(lot.d, 13 + r() * 3);
  const lz = lot.face * (lot.d / 2 - d / 2);
  const color = pick(r, WHITE);
  const win = pick(r, [WIN.ribbon, WIN.punched]);
  b.mass(R(lot, lot.w, d, 0, lz), height, { color, seed: r(), win }, {});
  parapet(b, lot, lot.w, d, 0, lz, height, color);
  // Terraced top, stepping away from the road (as in the reference model).
  b.mass(R(lot, lot.w * 0.9, d * 0.62, 0, lz - lot.face * d * 0.19), 3.2, { color, seed: r(), win }, { base: height });
  b.mass(R(lot, lot.w * 0.72, d * 0.3, 0, lz - lot.face * d * 0.35), 3, { color: SECOND }, { base: height + 3.2 });
  return { lx: 0, lz, w: lot.w, d, top: height };
}

export function tower(b: CityBuilder, lot: Lot, height: number): Built {
  const { r } = lot;
  const near = lot.row <= 1;
  const size = Math.min(lot.w, lot.d) * (0.7 + r() * 0.2);
  const c = 1.5 + r() * 2.5;
  const [x, z] = W(lot, 0, 0);
  const color = pick(r, WHITE);
  const win = pick(r, [WIN.curtain, WIN.pilasters, WIN.curtain, WIN.glass]);
  const seed = r();
  // Podium with a projecting slab.
  if (r() > 0.35) {
    b.mass(R(lot, lot.w, lot.d), 7, { color: SECOND, seed: r(), win: WIN.ribbon }, {});
    plate(b, R(lot, lot.w + 0.6, lot.d + 0.6), 7, 0.5, near);
  }
  const split = height * (0.62 + r() * 0.15);
  const upper = size * 0.82;
  b.mass(chamfered(size, size, c, x, z, lot.rot), split, { color, seed, win }, {});
  // Setback terrace slab, then the upper shaft and a thin crown plate.
  plate(b, chamfered(size + 0.8, size + 0.8, c + 0.3, x, z, lot.rot), split, 0.6, near);
  b.mass(chamfered(upper, upper, c * 0.8, x, z, lot.rot), height - split - 0.6, { color, seed, win }, { base: split + 0.6 });
  plate(b, chamfered(upper + 1.4, upper + 1.4, c * 0.8 + 0.4, x, z, lot.rot), height, 0.8, near);
  b.mass(chamfered(size * 0.5, size * 0.5, c * 0.5, x, z, lot.rot), 4, { color: SECOND }, { base: height + 0.8, occlude: false, edges: near });
  return { lx: 0, lz: 0, w: size, d: size, top: split };
}

/**
 * Glazed skybridge between two points (world x/z) at height `base`: floor
 * plate, a glass body and a roof plate, ends buried in the buildings.
 */
export function skybridge(b: CityBuilder, a: P2, c: P2, width: number, base: number) {
  const dx = c[0] - a[0];
  const dz = c[1] - a[1];
  const len = Math.hypot(dx, dz) || 1;
  const nx = (-dz / len) * (width / 2);
  const nz = (dx / len) * (width / 2);
  const quad = (k: number): P2[] => [
    [a[0] - nx * k, a[1] - nz * k],
    [c[0] - nx * k, c[1] - nz * k],
    [c[0] + nx * k, c[1] + nz * k],
    [a[0] + nx * k, a[1] + nz * k],
  ];
  plate(b, quad(1), base, 0.45);
  b.mass(quad(0.9), 2.9, { color: SLAB, win: WIN.glass, lit: 0.1 }, { base: base + 0.45, cap: false, occlude: false, shadow: false, edges: false });
  plate(b, quad(1.06), base + 3.35, 0.5);
  b.occluder(quad(1), base, 3.85);
}
