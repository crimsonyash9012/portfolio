/**
 * SceneManager — owns the renderer, scene, camera, the procedural city and
 * the spatial content layer.
 *
 *  - Receives a freshly created <canvas> per mount (never reuses a canvas
 *    whose context was released — the root cause of the v1 dev-mode failure).
 *  - Builds the city in stages reported through a THREE.LoadingManager.
 *  - Is driven by the shared GSAP ticker: one loop for smooth scroll,
 *    ScrollTrigger, WebGL and the CSS3D content layer.
 *  - Reads per-frame state from the journey store; no React state per frame.
 */

import * as THREE from "three";
import { stops, type FlatStop } from "@/data/chapters";
import { journey } from "@/motion/journey-store";
import { CameraController } from "./CameraController";
import { WorldLighting } from "./WorldLighting";
import { Road } from "./layout";
import { CityBuilder } from "./city/CityBuilder";
import { planCity } from "./city/CityPlanner";
import { buildLandmarks, type Animated } from "./city/Landmarks";
import { buildGround, buildStreets } from "./city/Streets";
import { buildBanners, buildBenches, buildLighting, buildTrees } from "./city/Props";
import { buildTraffic } from "./city/Traffic";
import { buildBeacons } from "./city/Beacons";
import { createBuildingMaterial } from "./materials/building-material";
import { createEdgeMaterial } from "./materials/world-materials";
import { createSkyEnvironment } from "./environment";
import { ATMOSPHERE, applyCloudShadows, createCloudMap, createSky } from "./atmosphere";
import { AdaptiveQuality, detectTier, type TierSettings } from "./core/quality";
import { createWorldUniforms, type WorldUniforms } from "./core/uniforms";
import { boardFrame, readingDirection } from "./spatial/frames";
import { SpatialLayer } from "./spatial/SpatialLayer";

export type WorldCallbacks = {
  onProgress?(loaded: number, total: number, label: string): void;
  onReady?(): void;
  onCut?(): void;
  onContextLost?(): void;
};

type Stage = { id: string; label: string; run: () => void | Promise<unknown> };

export class SceneManager {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly u: WorldUniforms = createWorldUniforms();
  readonly tier: TierSettings;
  readonly road = new Road();
  spatial: SpatialLayer | null = null;
  private quality: AdaptiveQuality;
  private lighting: WorldLighting;
  private cameraCtl: CameraController;
  private city = new CityBuilder(this.road);
  private animated: Animated[] = [];
  private manager = new THREE.LoadingManager();
  private disposed = false;
  private ready = false;
  private time = 0;
  private arch: THREE.MeshStandardMaterial;
  private edges: THREE.ShaderMaterial;
  private focus = new THREE.Vector3();
  private envTarget: THREE.WebGLRenderTarget | null = null;
  private cloudTarget: THREE.WebGLRenderTarget;

  constructor(
    private canvas: HTMLCanvasElement,
    private layerContainer: HTMLElement,
    private callbacks: WorldCallbacks = {},
  ) {
    this.tier = detectTier();
    // Alpha: the canvas paints above the HTML boards and opens a depth-tested
    // window where each board is visible (see SpatialLayer), so objects in
    // front of a board correctly hide it.
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: this.tier.antialias, powerPreference: "high-performance", stencil: false });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    // Neutral (Khronos PBR) tone mapping keeps colours true while rolling off
    // highlights, so lamps, lit windows and the boards' light never clip.
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1;
    this.renderer.shadowMap.enabled = this.tier.shadows;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.setClearColor(ATMOSPHERE.haze, 1);

    this.camera = new THREE.PerspectiveCamera(42, 1, 0.5, 3000);
    this.quality = new AdaptiveQuality(this.tier, (dpr) => {
      this.renderer.setPixelRatio(dpr);
      this.resize();
    });
    this.arch = createBuildingMaterial(this.u, "merged");
    // Night: faint dark outlines, so edges read without glowing.
    this.edges = createEdgeMaterial(this.u, { color: 0x0b0f18, opacity: 0.32, far: 230 });
    this.lighting = new WorldLighting(this.tier, this.u.uLightDir.value);
    this.scene.add(this.lighting.group);
    // Night haze: distant blocks dissolve into the dark horizon glow.
    this.scene.fog = new THREE.FogExp2(ATMOSPHERE.haze, 0.0029);
    // One small GPU-rendered cloud field feeds the sky, the environment and cloud shadows.
    this.cloudTarget = createCloudMap(this.renderer);
    this.scene.add(createSky(this.u, this.cloudTarget.texture));
    if (this.tier.tier !== "low") {
      this.envTarget = createSkyEnvironment(this.renderer, this.u, this.cloudTarget.texture);
      this.scene.environment = this.envTarget.texture;
      this.scene.environmentIntensity = 0.6;
    }
    this.cameraCtl = new CameraController(this.camera);
    this.cameraCtl.onCut = () => this.callbacks.onCut?.();

    this.manager.onProgress = (url, loaded, total) => {
      const label = url.startsWith("stage:") ? url.split(":")[1] : "Preparing environment";
      this.callbacks.onProgress?.(loaded, total, label);
    };
    canvas.addEventListener("webglcontextlost", this.onContextLost, false);
    this.resize();
  }

  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextLost?.();
  };

  private stages(): Stage[] {
    const road = this.road;
    const city = this.city;
    return [
      { id: "streets", label: "Initializing world", run: () => buildStreets(this.scene, road) },
      {
        id: "landmarks",
        label: "Loading architecture",
        run: () => {
          // Installation zones first: boards and their reading space stay clear.
          for (const s of stops) {
            const f = boardFrame(s, road);
            city.zones.push({ x: f.ground.x, z: f.ground.z, r: 14 });
            const far = f.ground.clone().addScaledVector(f.facing, 42);
            city.zones.push({ ax: f.ground.x, az: f.ground.z, bx: far.x, bz: far.z, r: 9 });
          }
          const { animated, trees } = buildLandmarks(city, road, this.scene);
          this.animated.push(...animated);
          this.landmarkTrees = trees;
        },
      },
      { id: "city", label: "Loading architecture", run: () => planCity(city, road, this.tier.fillerDensity) },
      {
        id: "merge",
        label: "Loading architecture",
        run: () => {
          this.scene.add(city.build(this.arch, this.edges, this.tier.shadows));
        },
      },
      { id: "ground", label: "Preparing environment", run: () => buildGround(this.scene, this.u, city.footprints, this.tier.tier === "low") },
      {
        id: "props",
        label: "Preparing environment",
        run: async () => {
          // Sight lines: no tree, mast or lantern between a board and its
          // reading camera. Added after the city is planned, so they move
          // street furniture only, never buildings.
          for (const s of stops) {
            const f = boardFrame(s, road);
            const halfWidth = (s.width * (s.scale ?? 0.0105)) / 2;
            const far = f.ground.clone().addScaledVector(readingDirection(s, f, road), 32);
            city.zones.push({ ax: f.ground.x, az: f.ground.z, bx: far.x, bz: far.z, r: halfWidth + 2.5 });
          }
          // Banners first: they reserve their spots before trees and lanterns.
          await buildBanners(this.scene, road, city);
          const planters = buildTrees(this.scene, road, city, this.landmarkTrees, this.tier.trees, this.tier.shadows);
          buildLighting(this.scene, road, city, this.tier.shadows);
          buildBenches(this.scene, planters);
          // Night life: traffic on the road and beacons on the tallest roofs.
          for (const a of [buildTraffic(this.scene, road, this.tier.vehicles, this.tier.shadows), buildBeacons(this.scene, city.tops)]) {
            if (a) this.animated.push(a);
          }
        },
      },
      // Compile every shader up front so the first frames of the journey never hitch.
      {
        id: "warmup",
        label: "Entering the world",
        run: () => {
          applyCloudShadows(this.scene, this.u, this.cloudTarget.texture);
          return this.renderer.compileAsync(this.scene, this.camera).catch(() => undefined);
        },
      },
    ];
  }

  private landmarkTrees: THREE.Vector3[] = [];

  /** Build the world. Content elements are registered before the first frame. */
  async build(content: Map<string, HTMLElement>) {
    const stages = this.stages();
    stages.forEach((s) => this.manager.itemStart(`stage:${s.label}:${s.id}`));
    for (const s of stages) {
      if (this.disposed) return;
      try {
        await s.run();
      } finally {
        this.manager.itemEnd(`stage:${s.label}:${s.id}`);
      }
      await new Promise((r) => setTimeout(r, 0));
    }
    if (this.disposed) return;
    this.spatial = new SpatialLayer(this.layerContainer, this.scene, this.road, this.city.occluders);
    for (const s of stops) {
      const el = content.get(s.id);
      if (el) this.spatial.register(s, el);
    }
    // Board structures arrive after the warm-up: give them the same cloud shadows.
    applyCloudShadows(this.scene, this.u, this.cloudTarget.texture);
    this.resize();
    // Attach the HTML so it can be measured, then lay out boards + camera.
    this.spatial.renderer.render(this.spatial.scene, this.camera);
    this.relayout();
    this.frame(1 / 60, true);
    this.ready = true;
    this.callbacks.onReady?.();
  }

  /** Re-measure content and rebuild the camera route (resize, font load). */
  relayout() {
    if (!this.spatial) return;
    this.cameraCtl.setStops(this.spatial.layout(this.camera));
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.u.uResolution.value.set(w, h);
    this.spatial?.setSize(w, h);
  }

  frame(dt: number, force = false) {
    if (this.disposed || (!this.ready && !force)) return;
    const animate = journey.motion === "on";
    if (animate) this.time += dt;
    this.u.uTime.value = this.time;
    this.quality.sample(dt);
    this.cameraCtl.update(dt, {
      stopFloat: journey.stopFloat,
      holdEnds: journey.holdEnds,
      activeStop: journey.activeStop,
      reduced: !animate,
      pointer: animate ? journey.pointer : { x: 0, y: 0 },
    });
    const t = this.cameraCtl.target;
    journey.heading = Math.atan2(t.x - this.camera.position.x, this.camera.position.z - t.z);
    const active: FlatStop = stops[journey.activeStop] ?? stops[0];
    const f = boardFrame(active, this.road);
    this.focus.copy(f.ground);
    this.u.uFocus.value.lerp(this.focus, animate ? 1 - Math.exp(-3 * dt) : 1);
    this.u.uFocusStrength.value = 1;
    for (const a of this.animated) a.update(this.time, animate ? dt : 0, active.id);
    this.lighting.follow(this.camera.position, this.cameraCtl.target, force ? 10 : dt);
    this.spatial?.update(this.camera, dt);
    this.renderer.render(this.scene, this.camera);
    this.spatial?.render(this.camera);
  }

  /** Programmatic verification hooks (camera, anchors, projections). */
  inspect() {
    return {
      camera: this.camera.position.toArray().map((v) => +v.toFixed(2)),
      target: this.cameraCtl.target.toArray().map((v) => +v.toFixed(2)),
      anchor: (id: string) => this.spatial?.inspect(id) ?? null,
      /** Screen position (CSS px) of a world point in the current view. */
      project: (x: number, y: number, z: number) => {
        const p = new THREE.Vector3(x, y, z).project(this.camera);
        const r = this.canvas.getBoundingClientRect();
        return { x: Math.round(((p.x + 1) / 2) * r.width), y: Math.round(((1 - p.y) / 2) * r.height), behind: p.z > 1 };
      },
      drawCalls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
    };
  }

  dispose() {
    this.disposed = true;
    this.canvas.removeEventListener("webglcontextlost", this.onContextLost);
    this.spatial?.dispose();
    const seen = new Set<object>();
    this.scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.geometry && !seen.has(mesh.geometry)) {
        seen.add(mesh.geometry);
        mesh.geometry.dispose();
      }
      const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
      for (const m of mats) {
        if (!seen.has(m)) {
          seen.add(m);
          (m as THREE.MeshStandardMaterial).map?.dispose();
          m.dispose();
        }
      }
    });
    this.u.uAO.value?.dispose();
    this.envTarget?.dispose();
    this.cloudTarget.dispose();
    this.scene.environment = null;
    this.renderer.dispose();
    // The canvas is discarded by the caller; releasing the context is safe here.
    this.renderer.forceContextLoss();
  }
}
