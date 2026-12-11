/**
 * SpatialLayer — portfolio content installed in the city.
 *
 * Each installation is real, interactive HTML (rendered by React into a
 * container element) wrapped in a CSS3DObject with a fixed world transform.
 * The CSS3DRenderer uses the same camera as WebGL, so the content gets true
 * perspective: it appears in the distance, grows as the camera approaches,
 * is read square-on, then slides past and behind the visitor.
 *
 * Behind every board stands a physical WebGL structure (bevelled frame,
 * supports, pedestal, warm light; see structures.ts) that casts shadows.
 *
 * Occlusion is real: the HTML layer sits *below* the WebGL canvas, and each
 * board has a matching "window" mesh in the 3D scene. The window is depth
 * tested like any object and clears the canvas to transparent where it is
 * visible, so the HTML shows through exactly there. A lamp post, tree or
 * building corner in front of a board is drawn over it; anything behind it
 * is hidden. Fading a board fades its window (the canvas shows through).
 * Sight lines are still tested against building AABBs, only to stop a
 * hidden board from catching clicks.
 */

import * as THREE from "three";
import { CSS3DObject, CSS3DRenderer } from "three/examples/jsm/renderers/CSS3DRenderer.js";
import type { FlatStop, CameraPose } from "@/data/chapters";
import type { TimelineStop } from "@/motion/camera-timeline";
import type { Road } from "../layout";
import type { Occluder } from "../city/CityBuilder";
import { boardFrame, readingPoses, travelVias, type BoardFrame } from "./frames";
import { BOARD_RADIUS_PX, buildStructure, createStructureMaterials, disposeStructureMaterials, roundedRect, type BoardRect } from "./structures";

const DEFAULT_SCALE = 0.0105;
const NARROW = 760;

type Item = {
  stop: FlatStop;
  el: HTMLElement;
  obj: CSS3DObject;
  frame: BoardFrame;
  scale: number;
  width: number;
  height: number;
  board: THREE.Group;
  /** Depth-tested window through the canvas onto the HTML. */
  window: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  opacity: number;
  centre: THREE.Vector3;
  /** Last real CSS size (a hidden board, display: none, measures 0). */
  cssW: number;
  cssH: number;
  /** Layout the current structure was built for (rebuild only on change). */
  builtKey: string;
};

class OccluderGrid {
  private cells = new Map<string, number[]>();
  constructor(
    private boxes: Occluder[],
    private size = 40,
  ) {
    boxes.forEach((b, i) => {
      for (let x = Math.floor(b.min.x / size); x <= Math.floor(b.max.x / size); x++) {
        for (let z = Math.floor(b.min.z / size); z <= Math.floor(b.max.z / size); z++) {
          const k = `${x},${z}`;
          const list = this.cells.get(k);
          if (list) list.push(i);
          else this.cells.set(k, [i]);
        }
      }
    });
  }

  /** Fraction of the segment a→b that is unobstructed (0 or 1). */
  clear(a: THREE.Vector3, b: THREE.Vector3) {
    const dir = b.clone().sub(a);
    const len = dir.length();
    dir.divideScalar(len);
    const seen = new Set<number>();
    const steps = Math.ceil(len / (this.size * 0.5));
    for (let i = 0; i <= steps; i++) {
      const p = a.clone().addScaledVector(dir, (len * i) / steps);
      const k = `${Math.floor(p.x / this.size)},${Math.floor(p.z / this.size)}`;
      for (const idx of this.cells.get(k) ?? []) {
        if (seen.has(idx)) continue;
        seen.add(idx);
        const t = rayBox(a, dir, this.boxes[idx]);
        if (t !== null && t > 0.5 && t < len - 1.2) return false;
      }
    }
    return true;
  }
}

/**
 * Clears the canvas where the board is visible: colour and alpha are scaled
 * by (1 − opacity), so at full opacity the canvas is transparent there and
 * the HTML beneath shows through; in between, the city shows through the
 * board as it fades. Writes depth, so objects behind the board stay hidden.
 */
function createWindowMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uOpacity: { value: 0 } },
    vertexShader: /* glsl */ `
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      void main() {
        gl_FragColor = vec4(0.0, 0.0, 0.0, uOpacity);
      }
    `,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.ZeroFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });
}

function rayBox(o: THREE.Vector3, d: THREE.Vector3, b: Occluder): number | null {
  let tmin = -Infinity;
  let tmax = Infinity;
  for (const axis of ["x", "y", "z"] as const) {
    const inv = 1 / d[axis];
    let t1 = (b.min[axis] - o[axis]) * inv;
    let t2 = (b.max[axis] - o[axis]) * inv;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmax < tmin) return null;
  }
  return tmin >= 0 ? tmin : tmax >= 0 ? 0 : null;
}

export class SpatialLayer {
  readonly renderer = new CSS3DRenderer();
  readonly scene = new THREE.Scene();
  private items: Item[] = [];
  private grid: OccluderGrid;
  private mats = createStructureMaterials();
  private frameCount = 0;
  private tmp = new THREE.Vector3();
  private forward = new THREE.Vector3();

  constructor(
    container: HTMLElement,
    private world: THREE.Scene,
    private road: Road,
    occluders: Occluder[],
  ) {
    this.grid = new OccluderGrid(occluders);
    const dom = this.renderer.domElement;
    dom.className = "spatial-layer";
    // `clip` (not `hidden`) so focus can never scroll the 3D layer.
    dom.style.overflow = "clip";
    dom.style.position = "absolute";
    dom.style.inset = "0";
    dom.style.pointerEvents = "none";
    container.appendChild(dom);
  }

  register(stop: FlatStop, el: HTMLElement) {
    const obj = new CSS3DObject(el);
    const frame = boardFrame(stop, this.road);
    obj.quaternion.copy(frame.quaternion);
    this.scene.add(obj);
    const board = new THREE.Group();
    board.name = `board-${stop.id}`;
    this.world.add(board);
    const win = new THREE.Mesh(new THREE.BufferGeometry(), createWindowMaterial());
    win.name = `board-window-${stop.id}`;
    // After every opaque surface (and the sky), before transparent ones.
    win.renderOrder = 20;
    win.visible = false;
    win.quaternion.copy(frame.quaternion);
    this.world.add(win);
    this.items.push({ stop, el, obj, frame, scale: stop.scale ?? DEFAULT_SCALE, width: 0, height: 0, board, window: win, opacity: 0, centre: new THREE.Vector3(), cssW: 0, cssH: 0, builtKey: "" });
  }

  setSize(w: number, h: number) {
    this.renderer.setSize(w, h);
  }

  /** CSS width for a board on this viewport. */
  static cssWidth(stop: FlatStop) {
    return window.innerWidth < NARROW ? Math.min(stop.mobileWidth ?? stop.width, window.innerWidth * 1.2 + 120) : stop.width;
  }

  /** Measure rendered HTML, size the boards and return the camera timeline. */
  layout(camera: THREE.PerspectiveCamera): TimelineStop[] {
    for (const it of this.items) {
      // Hidden boards (display: none) measure 0: keep their last real size
      // rather than guessing, so plans stay stable while they are out of view.
      const shown = it.el.offsetHeight > 0;
      const cssW = SpatialLayer.cssWidth(it.stop);
      if (shown) {
        it.cssW = it.el.offsetWidth;
        it.cssH = it.el.offsetHeight;
      } else if (it.cssW && it.cssW !== cssW) {
        // Width changed while hidden (viewport resize): estimate the reflow.
        it.cssH = (it.cssH * it.cssW) / cssW;
        it.cssW = cssW;
      }
      const w = it.cssW || cssW;
      const h = it.cssH || w * 0.6;
      it.width = w * it.scale;
      it.height = h * it.scale;
      it.centre = it.frame.ground.clone().setY(it.frame.base + it.height / 2);
      it.obj.position.copy(it.centre);
      it.obj.scale.setScalar(it.scale);
      it.window.position.copy(it.centre);
      if (shown || !it.builtKey) this.buildBoard(it, w, h);
    }
    const vp = { aspect: camera.aspect, fov: camera.fov };
    const out: TimelineStop[] = this.items.map((it, i) => {
      const { arrive, hold } = readingPoses(it.stop, it.frame, it.width, it.height, vp, this.road);
      const next = this.items[i + 1];
      const via: CameraPose[] = next ? travelVias(it.stop, next.stop, this.road, vp.fov) : [];
      return { arrive, hold, via };
    });
    return out;
  }

  /** Physical structure behind the HTML (rebuilt only when its layout changes). */
  private buildBoard(it: Item, cssW: number, cssH: number) {
    const rects: BoardRect[] = [];
    const cards = it.el.querySelectorAll<HTMLElement>("[data-board]");
    if (cards.length) {
      cards.forEach((c) => rects.push({ x: c.offsetLeft, y: c.offsetTop, w: c.offsetWidth, h: c.offsetHeight }));
    } else {
      rects.push({ x: 0, y: 0, w: cssW, h: cssH });
    }
    const key = `${cssW}x${cssH}@${it.scale}:${rects.map((r) => `${r.x},${r.y},${r.w},${r.h}`).join(";")}`;
    if (key === it.builtKey) return;
    it.builtKey = key;
    it.board.traverse((o) => {
      (o as THREE.Mesh).geometry?.dispose();
      if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
    });
    it.board.clear();
    // Window: the board's face, inset 1 CSS px so the HTML always covers its
    // anti-aliased edge, with concentric rounded corners.
    const inset = 1;
    const shape = roundedRect((cssW - inset * 2) * it.scale, (cssH - inset * 2) * it.scale, (BOARD_RADIUS_PX - inset) * it.scale, new THREE.Shape());
    it.window.geometry.dispose();
    it.window.geometry = new THREE.ShapeGeometry(shape, 6);
    buildStructure(it.board, it.stop, it.frame, it.centre, it.scale, it.width, { w: cssW, h: cssH }, rects, this.mats, this.road);
  }

  /** Per-frame visibility; call before the WebGL render (it drives the windows). */
  update(camera: THREE.PerspectiveCamera, dt: number) {
    this.frameCount++;
    const testOcclusion = this.frameCount % 3 === 0;
    camera.getWorldDirection(this.forward);
    const k = 1 - Math.exp(-8 * dt);
    for (const it of this.items) {
      this.tmp.copy(it.centre).sub(camera.position);
      const dist = this.tmp.length();
      const ahead = this.tmp.dot(this.forward);
      const facing = -it.frame.normal.dot(this.tmp.normalize()); // > 0: we see the front
      let target = 1;
      if (ahead < -2 || dist > 270 || facing < 0.08) target = 0;
      else {
        target *= 1 - THREE.MathUtils.smoothstep(dist, 150, 260);
        if (testOcclusion) it.el.dataset.occluded = this.occluded(it, camera.position) ? "1" : "0";
      }
      it.opacity += (target - it.opacity) * k;
      const visible = it.opacity > 0.01;
      it.obj.visible = visible;
      it.window.visible = visible;
      it.window.material.uniforms.uOpacity.value = it.opacity;
      if (visible) {
        // The HTML stays opaque; the window carries the fade.
        if (it.el.style.opacity !== "1") it.el.style.opacity = "1";
        const blocked = it.el.dataset.occluded === "1";
        it.el.style.pointerEvents = !blocked && it.opacity > 0.6 && dist < 90 ? "auto" : "none";
      }
    }
  }

  render(camera: THREE.PerspectiveCamera) {
    this.renderer.render(this.scene, camera);
  }

  private occluded(it: Item, eye: THREE.Vector3) {
    // Visible if the centre or any inset corner has a clear sight line.
    const samples = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(-0.4, 0.35, 0), new THREE.Vector3(0.4, 0.35, 0), new THREE.Vector3(-0.4, -0.35, 0), new THREE.Vector3(0.4, -0.35, 0)];
    for (const s of samples) {
      const p = new THREE.Vector3(s.x * it.width, s.y * it.height, 0.1).applyQuaternion(it.frame.quaternion).add(it.centre);
      if (this.grid.clear(eye, p)) return false;
    }
    return true;
  }

  /** World transform + on-screen rect of an installation (verification). */
  inspect(id: string) {
    const it = this.items.find((i) => i.stop.id === id);
    if (!it) return null;
    const r = it.el.getBoundingClientRect();
    return {
      world: it.centre.toArray().map((v) => +v.toFixed(3)),
      size: [+it.width.toFixed(2), +it.height.toFixed(2)],
      screen: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
      opacity: +it.opacity.toFixed(2),
      visible: it.obj.visible,
    };
  }

  dispose() {
    for (const it of this.items) {
      this.scene.remove(it.obj);
      it.el.remove();
      it.el.style.cssText = "";
      it.board.traverse((o) => {
      (o as THREE.Mesh).geometry?.dispose();
      if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
    });
      this.world.remove(it.board, it.window);
      it.window.geometry.dispose();
      it.window.material.dispose();
    }
    this.items = [];
    disposeStructureMaterials(this.mats);
    this.renderer.domElement.remove();
  }
}
