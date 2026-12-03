/**
 * Road-following camera.
 *
 * Two centripetal CatmullRom splines (position and look-at target) pass
 * through every keyframe: each installation's reading poses plus road
 * waypoints between them. Scroll → stopFloat → spline parameter is pure math
 * (motion/camera-timeline.ts). This class samples the splines and applies
 * frame-rate independent damping and limited pointer parallax. The camera
 * only moves when the visitor scrolls — no autonomous travel.
 *
 * With reduced motion it cuts between reading poses instead of flying.
 */

import * as THREE from "three";
import { buildKeyframes, dampFactor, stopFloatToParam, type Keyframe, type TimelineStop } from "@/motion/camera-timeline";

export type CameraInput = {
  stopFloat: number;
  holdEnds: number[];
  activeStop: number;
  reduced: boolean;
  pointer: { x: number; y: number };
};

export class CameraController {
  readonly position = new THREE.Vector3();
  readonly target = new THREE.Vector3();
  private fov = 42;
  private stops: TimelineStop[] = [];
  private keyframes: Keyframe[] = [];
  private posCurve: THREE.CatmullRomCurve3 | null = null;
  private targetCurve: THREE.CatmullRomCurve3 | null = null;
  private desiredPos = new THREE.Vector3();
  private desiredTarget = new THREE.Vector3();
  private pointer = new THREE.Vector2();
  private pointerGoal = new THREE.Vector2();
  private right = new THREE.Vector3();
  private initialised = false;
  private lastCut = -1;
  onCut?: () => void;

  constructor(private camera: THREE.PerspectiveCamera) {}

  setStops(stops: TimelineStop[]) {
    this.stops = stops;
    this.keyframes = buildKeyframes(stops);
    if (this.keyframes.length < 2) return;
    this.posCurve = new THREE.CatmullRomCurve3(this.keyframes.map((k) => new THREE.Vector3(...k.position)), false, "centripetal");
    this.targetCurve = new THREE.CatmullRomCurve3(this.keyframes.map((k) => new THREE.Vector3(...k.target)), false, "centripetal");
  }

  get ready() {
    return !!this.posCurve;
  }

  update(dt: number, input: CameraInput) {
    if (!this.posCurve || !this.targetCurve) return;
    let fov: number;
    if (input.reduced) {
      const stop = this.stops[input.activeStop] ?? this.stops[0];
      this.desiredPos.set(...stop.arrive.position);
      this.desiredTarget.set(...stop.arrive.target);
      fov = stop.arrive.fov ?? 42;
      if (input.activeStop !== this.lastCut) {
        if (this.lastCut !== -1) this.onCut?.();
        this.lastCut = input.activeStop;
      }
    } else {
      this.lastCut = -1;
      const t = stopFloatToParam(input.stopFloat, this.stops, input.holdEnds, this.keyframes.length);
      this.posCurve.getPoint(t, this.desiredPos);
      this.targetCurve.getPoint(t, this.desiredTarget);
      const idx = t * (this.keyframes.length - 1);
      const a = this.keyframes[Math.floor(idx)];
      const b = this.keyframes[Math.min(Math.ceil(idx), this.keyframes.length - 1)];
      fov = THREE.MathUtils.lerp(a.fov ?? 42, b.fov ?? 42, idx - Math.floor(idx));
    }

    if (!this.initialised || input.reduced) {
      this.position.copy(this.desiredPos);
      this.target.copy(this.desiredTarget);
      this.fov = fov;
      this.initialised = true;
    } else {
      this.position.lerp(this.desiredPos, dampFactor(6, dt));
      this.target.lerp(this.desiredTarget, dampFactor(6.5, dt));
      this.fov += (fov - this.fov) * dampFactor(4, dt);
    }

    this.pointerGoal.set(input.pointer.x, input.pointer.y);
    this.pointer.lerp(this.pointerGoal, dampFactor(input.reduced ? 100 : 2.2, dt));
    const strength = input.reduced ? 0 : 0.35;
    this.right.subVectors(this.target, this.position).cross(this.camera.up).normalize();
    this.camera.position.copy(this.position).addScaledVector(this.right, this.pointer.x * strength);
    this.camera.position.y -= this.pointer.y * strength * 0.5;
    this.camera.lookAt(this.target);
    if (Math.abs(this.camera.fov - this.fov) > 0.01) {
      this.camera.fov = this.fov;
      this.camera.updateProjectionMatrix();
    }
  }

  /** Jump without damping (after resize or navigation jumps). */
  snap() {
    this.initialised = false;
  }
}
