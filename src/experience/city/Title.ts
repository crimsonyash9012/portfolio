/**
 * The spatial title: "YASH KUMAR GOLA" as extruded architectural letters
 * standing on the entrance gate's deck, facing the approaching visitor. The
 * camera starts in front of it and passes underneath as the journey begins.
 * Glyphs come from Satoshi Bold (the site's one family), converted by
 * scripts/build-title-font.mjs.
 */

import * as THREE from "three";
import { FontLoader } from "three/examples/jsm/loaders/FontLoader.js";
import { TextGeometry } from "three/examples/jsm/geometries/TextGeometry.js";
import { paint, WIN } from "../buildings/geometry";
import type { Road } from "../layout";

export const GATE_S = 228;
export const DECK_TOP = 12.5;

export function buildTitle(scene: THREE.Scene, road: Road, manager: THREE.LoadingManager, material: THREE.Material, edgeMaterial: THREE.Material) {
  return new Promise<THREE.Group | null>((resolve) => {
    new FontLoader(manager).load(
      "/fonts/satoshi-title.json",
      (font) => {
        const geo = new TextGeometry("YASH KUMAR GOLA", { font, size: 4.4, depth: 1.2, curveSegments: 5, bevelEnabled: false });
        geo.computeBoundingBox();
        const bb = geo.boundingBox!;
        geo.translate(-(bb.max.x + bb.min.x) / 2, 0, -0.6);
        const flat = geo.index ? geo.toNonIndexed() : geo;
        flat.deleteAttribute("uv");
        flat.computeVertexNormals();
        paint(flat, { color: 0xf7f7f3, win: WIN.none, seed: 0.5 });
        const mesh = new THREE.Mesh(flat, material);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        const edges = new THREE.LineSegments(new THREE.EdgesGeometry(flat, 30), edgeMaterial);
        const group = new THREE.Group();
        group.name = "title";
        group.add(mesh, edges);
        const f = road.frame(GATE_S);
        group.position.copy(f.point).setY(DECK_TOP);
        // Face back along the road, towards the approaching camera.
        group.rotation.y = Math.atan2(-f.tangent.x, -f.tangent.z);
        scene.add(group);
        resolve(group);
      },
      undefined,
      () => resolve(null), // non-essential: the gate still stands without letters
    );
  });
}
