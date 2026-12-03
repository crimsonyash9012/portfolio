/**
 * World-space frames for installations: where each board stands, which way
 * it faces, and the reading pose the camera uses to view it. Pure geometry
 * from the chapter table + the road, shared by the city planner (to keep
 * installation zones clear) and the spatial content layer.
 */

import * as THREE from "three";
import type { CameraPose, FlatStop, RoadPose } from "@/data/chapters";
import type { Road } from "../layout";

export type BoardFrame = {
  /** Ground position under the board centre. */
  ground: THREE.Vector3;
  /** Unit normal the board faces (including pitch). */
  normal: THREE.Vector3;
  /** Horizontal facing (no pitch). */
  facing: THREE.Vector3;
  right: THREE.Vector3;
  up: THREE.Vector3;
  quaternion: THREE.Quaternion;
  base: number;
};

const Y = new THREE.Vector3(0, 1, 0);

/** Convert a road-relative pose to a world camera pose. */
export function roadPose(p: RoadPose, road: Road): CameraPose {
  const a = road.at(p.s, p.lateral, p.y);
  const t = road.at(p.look.s, p.look.lateral, p.look.y);
  return { position: [a.x, a.y, a.z], target: [t.x, t.y, t.z], fov: p.fov };
}

export function boardFrame(stop: FlatStop, road: Road): BoardFrame {
  const f = road.frame(stop.s);
  const ground = f.point.clone().addScaledVector(f.right, stop.side * stop.lateral);
  let facing: THREE.Vector3;
  let pitch = stop.pitch ?? 0;
  if (stop.faceCamera && stop.shots) {
    // Turn to face the establishing camera, tilting back to meet its gaze.
    const cam = road.at(stop.shots.arrive.s, stop.shots.arrive.lateral, stop.shots.arrive.y);
    const flat = cam.clone().sub(ground).setY(0);
    facing = flat.clone().normalize();
    pitch = -Math.atan2(cam.y - ((stop.base ?? 1.3) + 3.5), flat.length()) * 0.85;
  } else {
    const along = stop.facing === "forward" ? f.tangent.clone() : f.tangent.clone().negate();
    const towardRoad = f.right.clone().multiplyScalar(-stop.side);
    const a = stop.angle ?? 0.45;
    facing = along.multiplyScalar(Math.cos(a)).addScaledVector(towardRoad, Math.sin(a)).normalize();
  }
  const yaw = Math.atan2(facing.x, facing.z);
  // Rotate local +Z to `facing`, then tilt back by pitch (negative = faces up).
  const quaternion = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, "YXZ"));
  const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(quaternion);
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(quaternion);
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(quaternion);
  return { ground, normal, facing, right, up, quaternion, base: stop.base ?? 1.3 };
}

export type Viewport = { aspect: number; fov: number };

/**
 * Horizontal direction from a board towards its reading camera on wide
 * screens: slightly oblique, from further back along the road, so the board
 * reads as an object standing in the street rather than a flat screen.
 */
export function readingDirection(stop: FlatStop, frame: BoardFrame, road: Road) {
  if (stop.pitch || stop.faceCamera) return frame.facing.clone();
  const f = road.frame(stop.s);
  const back = stop.facing === "forward" ? f.tangent.clone() : f.tangent.clone().negate();
  const towardRoad = f.right.clone().multiplyScalar(-stop.side);
  const a = Math.max(0, (stop.angle ?? 0.45) - 0.22);
  return back.multiplyScalar(Math.cos(a)).addScaledVector(towardRoad, Math.sin(a)).normalize();
}

/**
 * Reading poses for a board of world size (width × height). The camera sits
 * square-on at the distance that makes the board fill `fill` of the view;
 * very tall boards (narrow screens) are read by tracking down their face.
 */
export function readingPoses(stop: FlatStop, frame: BoardFrame, width: number, height: number, vp: Viewport, road?: Road) {
  if (stop.shots && road && vp.aspect >= 1) {
    const centre = frame.ground.clone().setY(frame.base + height / 2);
    return { arrive: roadPose(stop.shots.arrive, road), hold: roadPose(stop.shots.hold, road), distance: 0, centre };
  }
  const vfov = THREE.MathUtils.degToRad(vp.fov);
  const hfov = 2 * Math.atan(Math.tan(vfov / 2) * vp.aspect);
  const narrow = vp.aspect < 1;
  // Leave the city visible around the board while reading.
  const fill = stop.fill ?? (narrow ? 0.9 : 0.62);
  const dW = width / (2 * Math.tan(hfov / 2) * fill);
  const dH = height / (2 * Math.tan(vfov / 2) * Math.min(0.86, fill + 0.04));
  const centre = frame.ground.clone().addScaledVector(Y, frame.base + height / 2);

  let d = Math.max(dW, dH);
  let topTarget = centre.clone();
  let bottomTarget = centre.clone();
  if (dH > dW * 1.45) {
    // Scan the board: read the top first, then track down to the bottom.
    d = dW * 1.04;
    const visible = 2 * d * Math.tan(vfov / 2) * 0.82;
    const travel = Math.max(0, height / 2 - visible / 2);
    topTarget = centre.clone().addScaledVector(frame.up, travel);
    bottomTarget = centre.clone().addScaledVector(frame.up, -travel);
  }
  d = THREE.MathUtils.clamp(d, 5, 70);
  const elevate = stop.elevate ?? 0.6;
  const offset = (stop.offset ?? 0) * width;
  // View slightly obliquely (see readingDirection).
  const viewDir = road && !narrow && !stop.pitch ? readingDirection(stop, frame, road) : frame.normal.clone();
  const pose = (target: THREE.Vector3, drift: number): CameraPose => {
    const p = target
      .clone()
      .addScaledVector(viewDir, d)
      .addScaledVector(frame.right, offset)
      .addScaledVector(Y, elevate)
      .addScaledVector(frame.facing, 0)
      .addScaledVector(frame.right, drift);
    p.y = Math.max(1.7, p.y);
    return { position: [p.x, p.y, p.z], target: [target.x, target.y, target.z], fov: vp.fov };
  };
  // A slight lateral drift while reading keeps the image alive (≈ 0.6 m).
  const drift = narrow ? 0 : 0.6;
  return { arrive: pose(topTarget, -drift / 2), hold: pose(bottomTarget, drift / 2), distance: d, centre };
}

/** Road waypoints for travelling between two installations. */
export function travelVias(from: FlatStop, to: FlatStop, road: Road, fov: number): CameraPose[] {
  if (from.route) return from.route.map((p) => ({ ...roadPose(p, road), fov }));
  const startS = from.s + 14;
  const endS = to.s - 26;
  const vias: CameraPose[] = [];
  const h0 = from.travelHeight ?? 7;
  const h1 = to.travelHeight ?? 7;
  if (to.facing === "forward") {
    // Finale: climb onto the terrace beside the board, then turn to look back.
    // Gaze pans left over the city while climbing, so the board's back never
    // fills the view, then completes the turn to look back along the road.
    const pre = road.at(to.s - 34, -13, 16.5);
    const preT = road.at(to.s - 4, -70, 13);
    const side = road.at(to.s + 9, -16, 19.5);
    const sideT = road.at(to.s - 45, -42, 15);
    vias.push({ position: [pre.x, pre.y, pre.z], target: [preT.x, preT.y, preT.z], fov });
    vias.push({ position: [side.x, side.y, side.z], target: [sideT.x, sideT.y, sideT.z], fov });
    return vias;
  }
  const span = endS - startS;
  if (span < 20) return vias;
  const count = Math.max(1, Math.round(span / 55));
  for (let i = 1; i <= count; i++) {
    const t = i / (count + 1);
    const s = startS + span * t;
    const h = THREE.MathUtils.lerp(h0, h1, t) + Math.sin(t * Math.PI) * 2.2;
    const p = road.at(s, 0, h);
    const look = road.at(s + 34, 0, h * 0.55 + 2.2);
    vias.push({ position: [p.x, p.y, p.z], target: [look.x, look.y, look.z], fov });
  }
  return vias;
}
