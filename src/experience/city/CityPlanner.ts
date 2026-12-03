/**
 * City planner: lays parcels along both sides of the road in rows, skips
 * side streets and every exclusion zone (installations, camera corridor,
 * landmark plazas), and assigns an archetype and height per district and row.
 * Background rows form the skyline; fog dissolves the farthest towers.
 *
 * Parcel positions come from one seeded sequence; the archetype mix only
 * changes what stands on a parcel, never where parcels are.
 */

import { rng } from "../buildings/geometry";
import { ROAD, SIDE_STREETS, type Road } from "../layout";
import type { CityBuilder } from "./CityBuilder";
import { W, bands, cantilever, frame, lowrise, office, perimeter, skybridge, slab, stepped, tower, type Built, type Lot } from "./archetypes";

type District = { from: number; to: number; heights: [number, number]; mix: Record<string, number> };

const DISTRICTS: District[] = [
  // Entrance plaza: crisp horizontal slabs and framed offices.
  { from: -999, to: 260, heights: [12, 26], mix: { bands: 4, office: 3, frame: 2, perimeter: 1, stepped: 1 } },
  // Knowledge campus: low academic buildings, colonnaded slabs, a few pitched halls.
  { from: 260, to: 400, heights: [8, 15], mix: { lowrise: 4, bands: 3, perimeterPitched: 2, frame: 1 } },
  // Corporate district: towers and framed headquarters.
  { from: 400, to: 490, heights: [20, 48], mix: { office: 3, tower: 3, frame: 2, cantilever: 1, bands: 1 } },
  // Engineering campus.
  { from: 490, to: 800, heights: [12, 28], mix: { bands: 3, stepped: 2, frame: 2, cantilever: 2, office: 1, perimeter: 1 } },
  // Research quarter (Human Atlas, archive).
  { from: 800, to: 1020, heights: [14, 34], mix: { stepped: 2, bands: 2, frame: 2, perimeter: 1, office: 1, tower: 1, cantilever: 1 } },
  // Technology district (supporting projects).
  { from: 1020, to: 1200, heights: [18, 42], mix: { office: 2, tower: 2, frame: 2, bands: 2, cantilever: 1 } },
  // Approach to the observation terrace.
  { from: 1200, to: 9999, heights: [8, 18], mix: { lowrise: 3, bands: 2, perimeterPitched: 2, slab: 1 } },
];

const ROWS = [
  { lateral: 32, depth: 24, keep: 0.96 },
  { lateral: 64, depth: 28, keep: 0.92 },
  { lateral: 100, depth: 30, keep: 0.85 },
  { lateral: 140, depth: 32, keep: 0.72 },
  { lateral: 184, depth: 34, keep: 0.55 },
];

type Placed = { s: number; side: number; lateral: number; lot: Lot; built: Built };

function choose(mix: Record<string, number>, r: () => number) {
  const total = Object.values(mix).reduce((a, b) => a + b, 0);
  let x = r() * total;
  for (const [k, v] of Object.entries(mix)) {
    x -= v;
    if (x <= 0) return k;
  }
  return Object.keys(mix)[0];
}

export function planCity(b: CityBuilder, road: Road, density = 1) {
  const r = rng(20261202);
  let count = 0;
  const step = 35;
  const front: Placed[] = [];
  for (let s = 8; s < road.length + 60; s += step) {
    if (SIDE_STREETS.some((st) => Math.abs(st - s) < 15)) continue;
    const district = DISTRICTS.find((d) => s >= d.from && s < d.to)!;
    for (const side of [-1, 1] as const) {
      ROWS.forEach((row, ri) => {
        const roll = r();
        const jitterS = (r() - 0.5) * 5;
        const jitterL = (r() - 0.5) * 6;
        if (roll > row.keep * density) return;
        const ss = s + jitterS;
        const f = road.frame(Math.min(ss, road.length));
        // Past the road's end, continue straight.
        const extra = Math.max(0, ss - road.length);
        const lateral = side * (row.lateral + jitterL);
        const x = f.point.x + f.right.x * lateral + f.tangent.x * extra;
        const z = f.point.z + f.right.z * lateral + f.tangent.z * extra;
        const w = 25 + r() * 6;
        const d = row.depth * (0.85 + r() * 0.25);
        const radius = Math.hypot(w, d) / 2;
        if (Math.abs(lateral) - d / 2 < ROAD.corridor) return;
        if (b.blocked(x, z, radius * 0.8)) return;
        const lot: Lot = {
          x,
          z,
          rot: Math.atan2(f.tangent.z, f.tangent.x),
          w,
          d,
          face: side > 0 ? -1 : 1,
          row: ri,
          r: rng(Math.floor(r() * 1e9)),
        };
        const [lo, hi] = district.heights;
        const rowBoost = 1 + ri * 0.22;
        const h = (lo + Math.pow(r(), 1.4) * (hi - lo)) * rowBoost;
        const kind = choose(district.mix, r);
        let built: Built | null;
        if (kind === "office") built = office(b, lot, Math.max(14, h));
        else if (kind === "tower") built = tower(b, lot, Math.max(40, h * 1.9));
        else if (kind === "stepped") built = stepped(b, lot, Math.max(14, h * 1.15));
        else if (kind === "slab") built = slab(b, lot, Math.max(10, h * 0.8));
        else if (kind === "lowrise") built = lowrise(b, lot, Math.min(12, Math.max(7, h * 0.7)));
        else if (kind === "bands") built = bands(b, lot, Math.max(9, h));
        else if (kind === "frame") built = frame(b, lot, Math.max(12, h * 1.1));
        else if (kind === "cantilever") built = cantilever(b, lot, Math.max(12, h));
        else built = perimeter(b, lot, Math.max(10, Math.min(24, h)), kind === "perimeterPitched");
        if (ri === 0 && built && extra === 0) front.push({ s: ss, side, lateral, lot, built });
        count++;
      });
    }
  }
  bridges(b, front);

  // Skyline: sparse distant towers so the city extends to the horizon.
  for (let s = -80; s < road.length + 200; s += 55) {
    for (const side of [-1, 1] as const) {
      if (r() > 0.75) continue;
      const f = road.frame(Math.max(0, Math.min(s, road.length)));
      const extra = s < 0 ? s : Math.max(0, s - road.length);
      const lateral = side * (240 + r() * 200);
      const x = f.point.x + f.right.x * lateral + f.tangent.x * extra;
      const z = f.point.z + f.right.z * lateral + f.tangent.z * extra;
      const lot: Lot = { x, z, rot: Math.atan2(f.tangent.z, f.tangent.x), w: 30, d: 30, face: side > 0 ? -1 : 1, row: 5, r: rng(Math.floor(r() * 1e9)) };
      if (r() > 0.45) tower(b, lot, 50 + r() * 70);
      else stepped(b, lot, 30 + r() * 30);
      count++;
    }
  }
  return count;
}

/**
 * Glazed skybridges between some neighbouring front-row buildings on the
 * same side of the road (never across it, so the camera corridor stays open).
 */
function bridges(b: CityBuilder, front: Placed[]) {
  const r = rng(4242);
  for (const side of [-1, 1]) {
    const row = front.filter((p) => p.side === side).sort((p, q) => p.s - q.s);
    for (let i = 0; i + 1 < row.length; i++) {
      const A = row[i];
      const B = row[i + 1];
      if (r() > 0.45 || B.s - A.s > 42) continue;
      const top = Math.min(A.built.top, B.built.top);
      if (top < 14) continue;
      // Lateral band shared by both main volumes.
      const a0 = A.lateral + A.built.lz - A.built.d / 2;
      const a1 = A.lateral + A.built.lz + A.built.d / 2;
      const b0 = B.lateral + B.built.lz - B.built.d / 2;
      const b1 = B.lateral + B.built.lz + B.built.d / 2;
      const lo = Math.max(a0, b0) + 2.5;
      const hi = Math.min(a1, b1) - 2.5;
      if (hi - lo < 1) continue;
      const lat = (lo + hi) / 2;
      const pa = W(A.lot, A.built.lx + A.built.w / 2 - 0.6, lat - A.lateral);
      const pb = W(B.lot, B.built.lx - B.built.w / 2 + 0.6, lat - B.lateral);
      const gap = Math.hypot(pb[0] - pa[0], pb[1] - pa[1]);
      if (gap < 4 || gap > 18) continue;
      if (b.blocked((pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2, 3)) continue;
      const base = top > 22 && r() > 0.5 ? 12.2 : 8.6;
      if (base + 5 > top) continue;
      skybridge(b, pa, pb, 3.6, base);
    }
  }
}
