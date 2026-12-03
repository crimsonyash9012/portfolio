/**
 * Optional GLB/GLTF models.
 *
 * OPTIONAL. The world is fully procedural and needs no model files. This
 * manifest is an extension point: to add a modelled structure, export a GLB,
 * place it in /public/models and add an entry below. Draco and Meshopt compressed
 * files are supported (decoders load only when needed).
 *
 * If a model fails to load, the procedural landmark stays in place and the
 * loader continues — the site never hangs on a missing asset.
 *
 * Example:
 *   {
 *     id: "hq-tower",
 *     url: "/models/hq-tower.glb",
 *     position: [24, 0, -80],
 *     rotationY: 0,
 *     scale: 1,
 *     replaces: "hq",
 *   }
 */

import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";

export type ModelEntry = {
  id: string;
  url: string;
  position: [number, number, number];
  rotationY?: number;
  scale?: number;
  /** Name of a scene object to hide once the model has loaded. */
  replaces?: string;
};

export const modelManifest: ModelEntry[] = [];

export async function loadModels(
  manager: THREE.LoadingManager,
  scene: THREE.Scene,
  hide: (name: string) => void = () => {},
  entries: ModelEntry[] = modelManifest,
) {
  if (entries.length === 0) return;
  const [{ GLTFLoader }, { DRACOLoader }, { MeshoptDecoder }] = await Promise.all([
    import("three/examples/jsm/loaders/GLTFLoader.js"),
    import("three/examples/jsm/loaders/DRACOLoader.js"),
    import("three/examples/jsm/libs/meshopt_decoder.module.js"),
  ]);
  const draco = new DRACOLoader(manager).setDecoderPath("/draco/");
  const loader = new GLTFLoader(manager).setDRACOLoader(draco).setMeshoptDecoder(MeshoptDecoder);

  await Promise.all(
    entries.map(
      (entry) =>
        new Promise<void>((resolve) => {
          loader.load(
            entry.url,
            (gltf: GLTF) => {
              const root = gltf.scene;
              root.position.set(...entry.position);
              root.rotation.y = entry.rotationY ?? 0;
              root.scale.setScalar(entry.scale ?? 1);
              root.traverse((o) => {
                if ((o as THREE.Mesh).isMesh) {
                  o.castShadow = true;
                  o.receiveShadow = true;
                }
              });
              root.name = `model:${entry.id}`;
              scene.add(root);
              if (entry.replaces) hide(entry.replaces);
              resolve();
            },
            undefined,
            (err) => {
              console.warn(`[world] model "${entry.id}" failed to load; keeping procedural fallback.`, err);
              resolve();
            },
          );
        }),
    ),
  );
  draco.dispose();
}
