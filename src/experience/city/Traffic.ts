/**
 * Night traffic on the main road: cars in both directions (left-hand traffic),
 * read mostly as light — warm headlights with a glow and a pool on the road
 * ahead, red tail lights — over dark, glossy bodies. Everything is instanced
 * (body, lamps, two halo sets, headlight pools); one CPU pass per frame moves
 * the cars along the road spline. With motion off they stand still.
 */

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { rng } from "../buildings/geometry";
import type { Road } from "../layout";
import { createHaloMaterial, createLightPoolMaterial } from "../materials/world-materials";
import type { Animated } from "./Landmarks";

/** Lane centres (m from the centreline): negative = left of travel. */
const LANES = [-1.5, -3.9];
const PAINTS = [0x1c2027, 0x262b33, 0x3a1f24, 0x1f2b3d, 0x8a8f96, 0x2e3a33, 0x5b5f66];
const HEAD = new THREE.Color(1.0, 0.86, 0.66);
const TAIL = new THREE.Color(1.0, 0.08, 0.05);

type Car = { s: number; lateral: number; dir: 1 | -1; speed: number };

function colored(g: THREE.BufferGeometry, c: THREE.Color) {
  const n = g.getAttribute("position").count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(arr, i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  g.deleteAttribute("uv");
  return g;
}

export function buildTraffic(scene: THREE.Scene, road: Road, count: number, shadows: boolean): Animated | null {
  if (count <= 0) return null;
  const r = rng(4242);
  const margin = 12;
  const span = road.length - margin * 2;
  const cars: Car[] = Array.from({ length: count }, (_, i) => {
    const dir = i % 2 ? 1 : -1;
    const lane = LANES[Math.floor(r() * LANES.length)];
    // Left-hand traffic: cars keep to the left of their direction of travel.
    return { s: margin + r() * span, lateral: lane * dir, dir, speed: 7 + r() * 5 };
  });

  // Body: a low chassis and a cabin, flat-shaded.
  const body = mergeGeometries([
    new THREE.BoxGeometry(1.8, 0.62, 4.3).translate(0, 0.55, 0),
    new THREE.BoxGeometry(1.6, 0.52, 2.2).translate(0, 1.12, -0.2),
  ])!;
  const bodyMesh = new THREE.InstancedMesh(body, new THREE.MeshStandardMaterial({ roughness: 0.32, metalness: 0.5, envMapIntensity: 1.4 }), count);
  cars.forEach((_, i) => bodyMesh.setColorAt(i, new THREE.Color(PAINTS[Math.floor(r() * PAINTS.length)])));
  bodyMesh.castShadow = shadows;
  bodyMesh.receiveShadow = true;
  bodyMesh.frustumCulled = false;
  bodyMesh.name = "traffic";

  // Lamps: headlights at the front (+z), tail lights at the back.
  const lamps = mergeGeometries(
    [-0.62, 0.62].flatMap((x) => [
      colored(new THREE.BoxGeometry(0.34, 0.12, 0.04).translate(x, 0.66, 2.16), HEAD),
      colored(new THREE.BoxGeometry(0.36, 0.1, 0.04).translate(x, 0.72, -2.16), TAIL),
    ]),
  )!;
  const lampMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: true });
  lampMat.color.setScalar(2.4);
  const lampMesh = new THREE.InstancedMesh(lamps, lampMat, count);
  lampMesh.frustumCulled = false;

  const quad = new THREE.PlaneGeometry(1, 1);
  const headHalo = new THREE.InstancedMesh(quad, createHaloMaterial(1, 0.7, HEAD), count * 2);
  const tailHalo = new THREE.InstancedMesh(quad, createHaloMaterial(1, 0.55, 0xff2a1a), count * 2);
  const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), createLightPoolMaterial(0.32, 0xffe0b0), count);
  for (const m of [headHalo, tailHalo, pools]) {
    m.frustumCulled = false;
    m.renderOrder = 3;
  }
  pools.renderOrder = 2;
  scene.add(bodyMesh, lampMesh, headHalo, tailHalo, pools);

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  const p = new THREE.Vector3();
  const fwd = new THREE.Vector3();
  const side = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const place = () => {
    cars.forEach((car, i) => {
      const f = road.frame(car.s);
      fwd.copy(f.tangent).multiplyScalar(car.dir);
      side.set(fwd.z, 0, -fwd.x); // left of travel, for lamp offsets
      p.copy(f.point).addScaledVector(f.right, car.lateral).setY(0.03);
      q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, Math.atan2(fwd.x, fwd.z));
      m.compose(p, q, one);
      bodyMesh.setMatrixAt(i, m);
      lampMesh.setMatrixAt(i, m);
      [-0.62, 0.62].forEach((x, k) => {
        tmp.copy(p).addScaledVector(side, x).addScaledVector(fwd, 2.3).setY(0.69);
        headHalo.setMatrixAt(i * 2 + k, m.compose(tmp, q, new THREE.Vector3(0.75, 0.75, 0.75)));
        tmp.copy(p).addScaledVector(side, x).addScaledVector(fwd, -2.3).setY(0.74);
        tailHalo.setMatrixAt(i * 2 + k, m.compose(tmp, q, new THREE.Vector3(0.4, 0.4, 0.4)));
      });
      // The headlights' pool on the road ahead, stretched along travel.
      tmp.copy(p).addScaledVector(fwd, 6.5).setY(0.05);
      pools.setMatrixAt(i, m.compose(tmp, q, new THREE.Vector3(1.6, 1, 4.2)));
    });
    for (const mesh of [bodyMesh, lampMesh, headHalo, tailHalo, pools]) mesh.instanceMatrix.needsUpdate = true;
  };
  place();

  return {
    update(_time, dt) {
      if (dt <= 0) return;
      for (const car of cars) {
        car.s += car.dir * car.speed * dt;
        // Leave at one end of the road, come back at the other.
        if (car.s > margin + span) car.s -= span;
        else if (car.s < margin) car.s += span;
      }
      place();
    },
  };
}
