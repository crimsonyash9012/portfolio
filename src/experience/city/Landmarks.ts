/**
 * Landmark architecture for each destination. Every landmark is positioned
 * relative to its installation on the road (a local frame with +x along the
 * road and +z to its right), registers exclusion zones so the procedural city
 * leaves room around it, and has a stronger silhouette and more detail than
 * the surrounding fabric: colonnades, floating roofs, cantilevers, bridges,
 * courtyards, stacked plates and an elevated observation terrace.
 */

import * as THREE from "three";
import { WIN, chamfered, prism, rect, regular, rng, roof, type P2 } from "../buildings/geometry";
import type { Road } from "../layout";
import type { CityBuilder } from "./CityBuilder";
import { R, W, bands, parapet, skybridge, type Lot } from "./archetypes";
import { Parts, barChart, createSculptureMaterials, knowledgeGraph, terraceFinish } from "./sculptures";

const WHITE = 0xf4f4f0;
const IVORY = 0xf0efea;
const SECOND = 0xe5e6e3;
const RECESS = 0xd4d7d6;

export type Animated = { update(time: number, dt: number, focus: string): void };

/** Local frame at road distance s and lateral offset (a pseudo-lot). */
function at(road: Road, s: number, lateral: number, seed = 1): Lot {
  const f = road.frame(s);
  const p = f.point.clone().addScaledVector(f.right, lateral);
  return { x: p.x, z: p.z, rot: Math.atan2(f.tangent.z, f.tangent.x), w: 0, d: 0, face: lateral > 0 ? -1 : 1, row: 0, r: rng(seed) };
}

function cylinder(b: CityBuilder, x: number, z: number, radius: number, height: number, base: number, color: number, sides = 20) {
  b.mass(regular(sides, radius, x, z), height, { color }, { base, edges: sides < 10 });
}

export function buildLandmarks(b: CityBuilder, road: Road, scene: THREE.Scene) {
  const animated: Animated[] = [];
  const zone = (lot: Lot, lx: number, lz: number, r: number) => {
    const [x, z] = W(lot, lx, lz);
    b.zones.push({ x, z, r });
  };
  const trees: THREE.Vector3[] = [];
  const treeAt = (lot: Lot, lx: number, lz: number, y = 0) => {
    const [x, z] = W(lot, lx, lz);
    trees.push(new THREE.Vector3(x, y, z));
  };
  // Sculptures and details in bronze, metal and warm light (merged at the end).
  const parts = new Parts();
  const smats = createSculptureMaterials();
  const plaza = (lot: Lot, w: number, d: number, lx: number, lz: number) =>
    b.mass(R(lot, w, d, lx, lz), 0.14, { color: 0xe9ebe9 }, { edges: true, occlude: false, shadow: false });

  // ---------------------------------------------------------------- 01 Gate
  {
    // Nothing spans the road: the opening view runs straight down the street,
    // under the skybridge and into the city.
    const g = at(road, 228, 0, 11);
    plaza(g, 80, 62, -48, 0);
    zone(g, -40, 0, 34);
    zone(g, 10, 0, 30);
    for (let i = 0; i < 6; i++) {
      treeAt(g, -70 + i * 9, -24);
      treeAt(g, -70 + i * 9, 24);
    }
    // Framing buildings beside the plaza.
    const left = at(road, 200, -46, 3);
    left.w = 30;
    left.d = 26;
    b.mass(R(left, 30, 26), 24, { color: IVORY, win: WIN.curtain }, {});
    b.mass(R(left, 22, 18, 3, 2), 9, { color: WHITE, win: WIN.curtain }, { base: 24 });
    const right = at(road, 205, 48, 4);
    b.mass(chamfered(26, 24, 4, right.x, right.z, right.rot), 31, { color: WHITE, win: WIN.pilasters }, {});
    b.mass(chamfered(18, 16, 3, right.x, right.z, right.rot), 6, { color: SECOND }, { base: 31 });
  }

  // ------------------------------------------- Skybridge beyond the plaza
  {
    // Two banded towers linked by a glazed bridge over the road (underside
    // 15.6 m; the camera travels beneath at about 7 m).
    for (const side of [-1, 1]) {
      const t = at(road, 244, side * 28, 15 + side);
      t.w = 20;
      t.d = 18;
      bands(b, t, 24);
      zone(t, 0, 0, 15);
    }
    const a = road.at(244, -22.5);
    const c = road.at(244, 22.5);
    skybridge(b, [a.x, a.z], [c.x, c.z], 5, 15.6);
  }

  // ------------------------------------------------------ 02 Knowledge campus
  {
    const c = at(road, 336, -54, 21);
    // Library: long bar under a floating roof, colonnade facing the road.
    b.mass(R(c, 58, 16, 0, 0), 12, { color: IVORY, win: WIN.ribbon }, {});
    b.add(prism(R(c, 64, 22, 0, 1.5), 0.9, { base: 13.2, bottom: true }), { color: WHITE }, { x: c.x, z: c.z });
    for (let i = 0; i < 16; i++) {
      const [x, z] = W(c, -28.5 + i * 3.8, 10.8);
      cylinder(b, x, z, 0.42, 13.2, 0, WHITE, 12);
    }
    // Rotunda reading room.
    const [rx, rz] = W(c, 44, -4);
    cylinder(b, rx, rz, 12, 13, 0, WHITE, 40);
    cylinder(b, rx, rz, 13, 0.8, 13, SECOND, 40);
    const dome = new THREE.SphereGeometry(10.5, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    dome.scale(1, 0.45, 1).translate(rx, 13.8, rz);
    b.add(dome, { color: IVORY }, { x: rx, z: rz }, false);
    // Lecture halls with pitched roofs.
    const [hx, hz] = W(c, -10, -28);
    b.mass(rect(36, 14, hx, hz, c.rot), 9, { color: WHITE, win: WIN.punched }, {});
    b.add(roof(36, 14, 4, 2.5, 7, hx, hz, c.rot, 9), { color: SECOND }, { x: hx, z: hz });
    plaza(c, 90, 26, 6, 27);
    zone(c, 0, 26, 34);
    zone(c, 44, -4, 18);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) treeAt(c, -34 + i * 15, 22 + j * 9);
  }

  // ----------------------------------------------------------- 03 HQ (Oasis)
  {
    const h = at(road, 458, 54, 31);
    b.mass(R(h, 48, 40), 10, { color: SECOND, win: WIN.curtain }, {});
    parapet(b, h, 48, 40, 0, 0, 10, SECOND);
    // Colonnade along the plaza edge.
    for (let i = 0; i < 12; i++) {
      const [x, z] = W(h, -22 + i * 4, -22.5);
      cylinder(b, x, z, 0.45, 10, 0, WHITE, 12);
    }
    b.add(prism(R(h, 50, 6, 0, -22.5), 0.7, { base: 10, bottom: true }), { color: WHITE }, { x: h.x, z: h.z });
    const [tx, tz] = W(h, 4, 4);
    b.mass(chamfered(26, 26, 5, tx, tz, h.rot), 54, { color: WHITE, win: WIN.pilasters, seed: 0.2 }, { base: 10 });
    b.mass(chamfered(21, 21, 4, tx, tz, h.rot), 24, { color: WHITE, win: WIN.pilasters, seed: 0.2 }, { base: 64 });
    b.mass(chamfered(14, 14, 3, tx, tz, h.rot), 6, { color: SECOND }, { base: 88 });
    b.mass(chamfered(23, 23, 4.4, tx, tz, h.rot), 1.2, { color: IVORY }, { base: 64, occlude: false });
    plaza(h, 54, 26, -6, -36);
    zone(h, 0, 0, 30);
    zone(h, -6, -36, 18);
    for (let i = 0; i < 4; i++) treeAt(h, -24 + i * 14, -40);
  }

  // ---------------------------------------------- 04 Engineering campus labs
  for (const [s, lat, seed] of [
    [548, -50, 41],
    [602, 50, 42],
  ] as const) {
    const l = at(road, s, lat, seed);
    b.mass(R(l, 46, 22), 8, { color: IVORY, win: WIN.ribbon }, {});
    // Sawtooth north-light roof.
    for (let i = 0; i < 6; i++) {
      const [x, z] = W(l, -19 + i * 7.6, 0);
      b.mass(rect(7.2, 22, x, z, l.rot), 3, { color: WHITE }, { base: 8, slope: { dir: [Math.cos(l.rot), Math.sin(l.rot)], amount: 0.42 }, occlude: false });
    }
    b.mass(R(l, 16, 16, 30, 0), 18, { color: WHITE, win: WIN.punched }, {});
    parapet(b, l, 16, 16, 30, 0, 18, WHITE);
    zone(l, 0, 0, 26);
  }

  // Diagram plaza: measured series as bar-chart monoliths in front of the labs
  // (test modules 8 → 44; LLM calls per run down 17%).
  for (const [s, lat, heights] of [
    [548, -30, [8, 12, 17, 23, 29, 36, 44].map((v) => v * 0.12)],
    [602, 30, [100, 96, 92, 89, 86, 84, 83].map((v) => (v - 60) * 0.15)],
  ] as const) {
    const f = road.frame(s);
    const p = f.point.clone().addScaledVector(f.right, lat);
    const toward: [number, number] = [-Math.sign(lat) * f.right.x, -Math.sign(lat) * f.right.z];
    barChart(parts, smats, p.x, p.z, Math.atan2(f.tangent.z, f.tangent.x), toward, heights, 1);
    b.zones.push({ x: p.x, z: p.z, r: 9 });
  }

  // ---------------------------------------- Infrastructure facility (reliability)
  {
    const f = at(road, 718, 56, 51);
    b.mass(R(f, 72, 30), 10, { color: IVORY, win: WIN.pilasters }, {});
    parapet(b, f, 72, 30, 0, 0, 10, IVORY);
    b.mass(R(f, 30, 20, -14, 2), 8, { color: WHITE, win: WIN.ribbon }, { base: 10 });
    for (let i = 0; i < 3; i++) {
      const [x, z] = W(f, 20 + i * 9, 6);
      const profile = [0, 0.25, 0.5, 0.75, 1].map((t) => new THREE.Vector2(4 - Math.sin(t * Math.PI) * 1.3 + t * 0.4, t * 14));
      const lathe = new THREE.LatheGeometry(profile, 28).translate(x, 10, z);
      b.add(lathe, { color: WHITE }, { x, z }, false);
    }
    for (let i = 0; i < 8; i++) {
      const [x, z] = W(f, -32 + i * 4, -17);
      b.mass(rect(2.4, 2.4, x, z, f.rot), 2.2, { color: RECESS }, { occlude: false });
    }
    zone(f, 0, 0, 38);
    zone(f, -30, -24, 16);
  }

  // ----------------------------------------- Earlier roles: heritage street
  {
    const e = at(road, 782, -42, 61);
    for (let i = 0; i < 4; i++) {
      const lx = -24 + i * 14;
      const h = 10 + (i % 2) * 3;
      const [x, z] = W(e, lx, 0);
      b.mass(rect(13, 14, x, z, e.rot), h, { color: i % 2 ? IVORY : WHITE, win: WIN.punched, seed: i * 0.13 }, {});
      b.add(roof(13, 14, 4.5, 6.49, 2.5, x, z, e.rot, h), { color: SECOND }, { x, z });
    }
    zone(e, 0, 14, 22);
  }

  // ------------------------------------------- 05 Human Atlas research facility
  {
    const a = at(road, 884, 58, 71);
    // Two wings around a courtyard, linked by a bridge.
    b.mass(R(a, 50, 13, 0, -16), 16, { color: WHITE, win: WIN.ribbon }, {});
    b.mass(R(a, 13, 40, 26, 4), 22, { color: IVORY, win: WIN.ribbon }, {});
    parapet(b, a, 50, 13, 0, -16, 16, WHITE);
    b.add(prism(R(a, 6, 22, -14, 4), 4, { base: 9, bottom: true }), { color: WHITE, win: WIN.curtain }, { x: a.x, z: a.z });
    // Ring laboratory under the knowledge graph, close beside the board so
    // the sculpture is part of the destination view.
    const ringCentre = road.at(888, 33);
    const cx = ringCentre.x;
    const cz = ringCentre.z;
    const ring = (outer: number, inner: number, base: number, h: number, color: number) => {
      const shape = new THREE.Shape();
      shape.absarc(0, 0, outer, 0, Math.PI * 2, false);
      const hole = new THREE.Path();
      hole.absarc(0, 0, inner, 0, Math.PI * 2, true);
      shape.holes.push(hole);
      const geo = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 36 });
      geo.rotateX(-Math.PI / 2).translate(cx, base, cz);
      b.add(geo, { color, win: WIN.curtain }, { x: cx, z: cz });
    };
    // One storey with a parapet, so the sculpture above it stays within the
    // destination view beside the board.
    ring(11, 7.5, 0, 5, WHITE);
    ring(11, 10.4, 5, 0.7, SECOND);
    b.zones.push({ x: cx, z: cz, r: 14 });
    zone(a, 0, -16, 28);

    // Knowledge-graph space frame standing on the ring laboratory's roof; its
    // bronze evidence trail warms while the Human Atlas board is in view.
    knowledgeGraph(parts, smats, cx, cz, 5, 8.6);
    animated.push({
      update(_t, dt, focus) {
        const target = focus === "human-atlas" ? 0.38 : 0;
        smats.trail.emissiveIntensity += (target - smats.trail.emissiveIntensity) * Math.min(1, dt * 3);
      },
    });
  }

  // ------------------------------------------------ 06 Research archive
  {
    const a = at(road, 990, -54, 81);
    b.mass(R(a, 10, 10), 30, { color: SECOND, win: WIN.pilasters }, {});
    for (let i = 0; i < 9; i++) {
      const plate = R(a, 32 - i * 0.6, 20 - i * 0.3, 0, 0, i * 0.05);
      b.add(prism(plate, 1.1, { base: 3 + i * 3.1, bottom: true }), { color: i % 2 ? WHITE : IVORY, win: WIN.ribbon }, { x: a.x, z: a.z });
    }
    b.occluders.push(boxOf(R(a, 32, 20), 3, 30));
    // Repeated fins: the indexed stacks.
    for (let i = 0; i < 14; i++) {
      const [x, z] = W(a, -15 + i * 2.3, 11.5);
      b.mass(rect(0.5, 1.6, x, z, a.rot), 3, { color: WHITE }, { occlude: false });
    }
    zone(a, 0, 0, 28);
    zone(a, 0, 24, 14);
  }

  // ------------------------------------------- 07 Technology pavilions
  {
    const ct = at(road, 1074, 34, 91);
    for (let i = 0; i < 5; i++) b.mass(R(ct, 18 - i * 2.8, 16 - i * 2.4, 0, 0), 3.4, { color: i % 2 ? IVORY : WHITE, win: WIN.ribbon }, { base: i * 3.4 });
    zone(ct, 0, 0, 16);
    const ss = at(road, 1124, -34, 92);
    [6, 9, 7.5, 12, 10.5, 15].forEach((hh, i) => b.mass(R(ss, 2.6, 12, -8 + i * 3.2, 0), hh, { color: i === 5 ? IVORY : WHITE, win: WIN.pilasters }, {}));
    zone(ss, 0, 0, 16);
    const tp = at(road, 1174, 34, 93);
    b.mass(R(tp, 12, 20), 9, { color: WHITE, win: WIN.punched }, {});
    const vault = new THREE.CylinderGeometry(6, 6, 20, 24, 1, false, 0, Math.PI);
    vault.rotateZ(Math.PI / 2);
    vault.applyMatrix4(new THREE.Matrix4().makeRotationY(-tp.rot + Math.PI / 2));
    const [vx, vz] = W(tp, 0, 0);
    vault.translate(vx, 9, vz);
    b.add(vault, { color: IVORY }, { x: vx, z: vz }, false);
    zone(tp, 0, 0, 16);
  }

  // ------------------------------------------- 08 Computing centre
  {
    const c = at(road, 1268, 56, 101);
    cylinder(b, c.x, c.z, 10, 28, 0, WHITE, 40);
    cylinder(b, c.x, c.z, 11, 1, 28, SECOND, 40);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const px = c.x + Math.cos(ang) * 26;
      const pz = c.z + Math.sin(ang) * 26;
      const pod: P2[] = rect(14, 11, px, pz, ang);
      b.mass(pod, 9 + (i % 2) * 3, { color: IVORY, win: WIN.ribbon, seed: i * 0.1 }, {});
      // Bridge to the core.
      const mx = c.x + Math.cos(ang) * 15.5;
      const mz = c.z + Math.sin(ang) * 15.5;
      b.add(prism(rect(9, 3, mx, mz, ang), 2.6, { base: 6, bottom: true }), { color: WHITE }, { x: mx, z: mz });
    }
    zone(c, 0, 0, 40);
  }

  // ------------------------------------------- 09 Observation terrace
  {
    const t = at(road, 1360, 0, 111);
    const deckW = 72;
    const deckD = 54;
    b.add(prism(R(t, deckW, deckD), 1.3, { base: 12.1, bottom: true }), { color: WHITE }, { x: t.x, z: t.z });
    b.occluders.push(boxOf(R(t, deckW, deckD), 12.1, 1.3));
    for (let i = 0; i < 7; i++) {
      for (let j = 0; j < 4; j++) {
        if (j === 1 || j === 2) {
          if (i % 2) continue; // keep the road lanes open below
        }
        const [x, z] = W(t, -33 + i * 11, -24 + j * 16);
        if (Math.abs(-24 + j * 16) < 9) continue;
        cylinder(b, x, z, 0.75, 12.1, 0, WHITE, 16);
      }
    }
    // Railing: posts + top rail around three sides.
    const railH = 1.1;
    const top = 13.4;
    const sides: [number, number, number, number][] = [
      [deckW, 0.15, 0, -deckD / 2 + 0.3],
      [deckW, 0.15, 0, deckD / 2 - 0.3],
      [0.15, deckD, deckW / 2 - 0.3, 0],
    ];
    for (const [w, d, lx, lz] of sides) b.mass(R(t, w, d, lx, lz), 0.12, { color: WHITE }, { base: top + railH, occlude: false, shadow: false });
    for (let i = 0; i < 29; i++) {
      for (const lz of [-deckD / 2 + 0.3, deckD / 2 - 0.3]) {
        const [x, z] = W(t, -deckW / 2 + i * 2.5, lz);
        b.mass(rect(0.1, 0.1, x, z, t.rot), railH, { color: WHITE }, { base: top, edges: false, occlude: false, shadow: false });
      }
    }
    // Stair ramp up from the road on the left.
    b.add(prism(R(t, 34, 6, -48, -22), 1, { base: 0, slope: { dir: [Math.cos(t.rot), Math.sin(t.rot)], amount: 0.36 } }), { color: SECOND }, { x: t.x, z: t.z });
    b.mass(R(t, 8, 8, deckW / 2 - 6, 18), 3.2, { color: IVORY, win: WIN.curtain }, { base: top });
    // Blossom trees in planters and benches on the deck: they frame the
    // closing view back over the city.
    for (let i = 0; i < 5; i++) {
      for (const lz of [-19, 19]) {
        treeAt(t, -26 + i * 12, lz, top);
        b.mass(R(t, 4, 0.8, -20 + i * 12, lz * 0.8), 0.5, { color: WHITE }, { base: top, occlude: false, shadow: false });
      }
    }
    // Stone paving, bronze promenade inlays and lanterns on the railing.
    const lanterns: [number, number][] = [];
    for (const lx of [-31, -16, -1, 14, 29]) for (const lz of [-deckD / 2 + 0.3, deckD / 2 - 0.3]) lanterns.push([lx, lz]);
    terraceFinish(scene, parts, smats, (lx, lz) => W(t, lx, lz), t.rot, top, deckW, deckD, lanterns);
    zone(t, 0, 0, 52);
  }

  parts.build(scene, "sculptures", {
    cast: (m) => m !== smats.glow && m !== smats.pool,
    renderOrder: (m) => (m === smats.pool ? 2 : 0),
  });
  return { animated, trees };
}

function minMax(pts: P2[]) {
  let minX = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxZ = -Infinity;
  for (const [x, z] of pts) {
    minX = Math.min(minX, x);
    minZ = Math.min(minZ, z);
    maxX = Math.max(maxX, x);
    maxZ = Math.max(maxZ, z);
  }
  return { min: [minX, minZ] as [number, number], max: [maxX, maxZ] as [number, number] };
}

function boxOf(pts: P2[], base: number, height: number) {
  const { min, max } = minMax(pts);
  return { min: new THREE.Vector3(min[0], base, min[1]), max: new THREE.Vector3(max[0], base + height, max[1]) };
}
