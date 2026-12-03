/**
 * Sky, clouds and cloud shadows — all procedural, no image files.
 *
 *  - A tileable cloud field (512², two channels) is rendered on the GPU once
 *    at start-up: R holds the broad cloud bodies, G a billowy "puff" layer.
 *  - The sky dome samples it on a flat cloud deck high above the city, so the
 *    clouds have real perspective (large overhead, flattened towards the
 *    horizon), drift with the wind and slowly change shape (the two layers
 *    drift at slightly different speeds). They are lit by the sun: denser
 *    cloud towards the sun puts the far side in shade, thin edges glow.
 *  - Every lit (MeshStandardMaterial) surface samples the same field, projected
 *    along the sun direction, to dim the sunlight under a cloud: soft cloud
 *    shadows sweep slowly across the city. Two texture reads per pixel.
 *
 * The dome renders after the opaque city, so only visible sky pixels are
 * shaded. Clouds freeze with the rest of the world when motion is off.
 */

import * as THREE from "three";
import type { WorldUniforms } from "./core/uniforms";

/** sRGB display colours of the sky (the dome is shaded in display space). */
export const ATMOSPHERE = {
  /** Horizon haze. Also the fog and clear colour, so the city melts into it. */
  haze: 0xe4eaef,
  zenith: 0x8fb5dc,
  sunTint: 0xffe2b8,
  cloudLit: 0xfffdf8,
  cloudShade: 0xa4b2c3,
} as const;

/** Cloud deck shared by the sky, the environment light and the cloud shadows. */
const CLOUD = {
  /** Height of the cloud deck above the ground (m). */
  height: 1150,
  /** World size of one tile of the broad layer (m). */
  tile: 11000,
  /** World size of one tile of the puff layer (m). */
  puffTile: 4300,
  /** Wind for the broad and the puff layer (m/s, world x/z). */
  wind: [5.2, -1.7],
  puffWind: [6.4, -1.1],
  /** Coverage threshold of the combined field and its softness. */
  cover: 0.57,
  soft: 0.075,
  /** How much of the direct sunlight a cloud blocks. */
  shadow: 0.5,
  /** Pattern scale of the cloud shadows relative to the sky's clouds. */
  shadowScale: 0.28,
};

const f = (v: number) => v.toFixed(5);

/** GLSL shared by every shader that reads the cloud field. */
const CLOUD_GLSL = /* glsl */ `
  #define CLOUD_HEIGHT ${f(CLOUD.height)}
  #define CLOUD_COVER ${f(CLOUD.cover)}
  #define CLOUD_SOFT ${f(CLOUD.soft)}
  #define CLOUD_SHADOW ${f(CLOUD.shadow)}
  // Combined cloud field (0..1) at a point of the cloud deck (world x/z, metres);
  // 'scale' shrinks the pattern (the shadows use a smaller one than the sky).
  float cloudField(sampler2D map, vec2 p, float time, float scale) {
    vec2 a = (p + vec2(${f(CLOUD.wind[0])}, ${f(CLOUD.wind[1])}) * time) / (${f(CLOUD.tile)} * scale);
    // Rotated against the broad layer so the two tiles never repeat together.
    vec2 b = mat2(0.8, 0.6, -0.6, 0.8) * (p + vec2(${f(CLOUD.puffWind[0])}, ${f(CLOUD.puffWind[1])}) * time) / (${f(CLOUD.puffTile)} * scale);
    return texture2D(map, a).r * 0.68 + texture2D(map, b).g * 0.32;
  }
  float cloudCover(float field, float soft) {
    return smoothstep(CLOUD_COVER, CLOUD_COVER + soft, field);
  }
`;

// ---------------------------------------------------------------------------
// The cloud field: periodic gradient noise, rendered once into a 512² target.
// ---------------------------------------------------------------------------
export function createCloudMap(renderer: THREE.WebGLRenderer) {
  const size = 512;
  const target = new THREE.WebGLRenderTarget(size, size, {
    type: THREE.UnsignedByteType,
    format: THREE.RGBAFormat,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
    generateMipmaps: true,
    depthBuffer: false,
  });
  const material = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      float h21(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * 0.1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
      }
      vec2 grad(vec2 i, float period) {
        float a = h21(mod(i, period)) * 6.2831853;
        return vec2(cos(a), sin(a));
      }
      // Gradient noise that repeats every 'period' lattice cells (≈ -0.7..0.7).
      float pnoise(vec2 p, float period) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
        float a = dot(grad(i, period), f);
        float b = dot(grad(i + vec2(1.0, 0.0), period), f - vec2(1.0, 0.0));
        float c = dot(grad(i + vec2(0.0, 1.0), period), f - vec2(0.0, 1.0));
        float d = dot(grad(i + vec2(1.0, 1.0), period), f - vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }
      void main() {
        // Broad bodies: 5 octaves from 5 cells per tile.
        float body = 0.0;
        float amp = 0.5;
        for (int k = 0; k < 5; k++) {
          float freq = 5.0 * exp2(float(k));
          body += amp * pnoise(vUv * freq + vec2(17.0, 31.0) * float(k), freq);
          amp *= 0.5;
        }
        // Puffs: billowy (absolute) noise, round lumps for cumulus edges.
        float puff = 0.0;
        amp = 0.5;
        for (int k = 0; k < 4; k++) {
          float freq = 6.0 * exp2(float(k));
          puff += amp * (1.0 - abs(pnoise(vUv * freq + vec2(5.0, 11.0) * float(k), freq)) * 1.6);
          amp *= 0.5;
        }
        gl_FragColor = vec4(clamp(body * 1.05 + 0.5, 0.0, 1.0), clamp(puff, 0.0, 1.0), 0.0, 1.0);
      }
    `,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(quad);
  const previous = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  renderer.render(scene, new THREE.Camera());
  renderer.setRenderTarget(previous);
  quad.geometry.dispose();
  material.dispose();
  return target;
}

const srgb = (hex: number) => new THREE.Vector3(((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255);

/**
 * Sky colour (display space, 0..1) seen along `dir` from `eye`, with clouds.
 * `sunVis` returns how much of the sun disc is left uncovered.
 */
const SKY_GLSL = /* glsl */ `
  uniform vec3 uZenith;
  uniform vec3 uHorizon;
  uniform vec3 uSunTint;
  uniform vec3 uCloudLit;
  uniform vec3 uCloudShade;
  uniform vec3 uSunDir;
  uniform sampler2D uCloudMap;
  ${CLOUD_GLSL}
  vec3 skyColor(vec3 dir, vec3 eye, float time, out float sunVis) {
    vec3 sun = normalize(uSunDir);
    float h = dir.y;
    float mu = max(dot(dir, sun), 0.0);
    // Blue deepens quickly above the haze line.
    vec3 col = mix(uHorizon, uZenith, 1.0 - exp(-max(h, 0.0) * 3.2));
    // Warm forward-scattered glow around the sun.
    col += uSunTint * (pow(mu, 5.0) * 0.14 + pow(mu, 40.0) * 0.22);
    // Cloud deck above the city, gently curved (like the earth's) so clouds
    // near the horizon stay rounded instead of flattening into streaks.
    float dist = (CLOUD_HEIGHT - eye.y) / (max(h, 0.0) + 0.14);
    vec2 p = eye.xz + dir.xz * dist;
    float field = cloudField(uCloudMap, p, time, 1.0);
    float cover = cloudCover(field, CLOUD_SOFT);
    // Self-shadowing: denser cloud towards the sun puts this side in shade,
    // and thick cores let less light through than thin edges.
    float towards = cloudField(uCloudMap, p + normalize(sun.xz) * 420.0, time, 1.0);
    float thick = smoothstep(CLOUD_COVER, CLOUD_COVER + 0.2, field);
    float light = clamp(0.8 + (field - towards) * 6.0 - thick * 0.45, 0.0, 1.0);
    vec3 cloud = mix(uCloudShade, uCloudLit, light);
    // Thin edges glow when seen against the sun (silver lining).
    cloud += uSunTint * pow(mu, 4.0) * (1.0 - cover) * 0.45;
    // Aerial perspective: distant clouds melt into the haze.
    cloud = mix(cloud, uHorizon, (1.0 - exp(-dist * 0.00012)) * 0.85);
    float a = cover * smoothstep(0.0, 0.07, h);
    col = mix(col, cloud, a);
    sunVis = 1.0 - a;
    // Below the horizon and in the haze band, meet the fog colour exactly.
    col = mix(col, uHorizon, smoothstep(0.025, -0.01, h));
    return col;
  }
`;

function skyUniforms(u: WorldUniforms, cloudMap: THREE.Texture) {
  return {
    uZenith: { value: srgb(ATMOSPHERE.zenith) },
    uHorizon: { value: srgb(ATMOSPHERE.haze) },
    uSunTint: { value: srgb(ATMOSPHERE.sunTint) },
    uCloudLit: { value: srgb(ATMOSPHERE.cloudLit) },
    uCloudShade: { value: srgb(ATMOSPHERE.cloudShade) },
    uSunDir: u.uSunDir,
    uCloudMap: { value: cloudMap },
  };
}

/** The visible sky dome, centred on the camera (rotation-only view). */
export function createSky(u: WorldUniforms, cloudMap: THREE.Texture) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { ...skyUniforms(u, cloudMap), uTime: u.uTime },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        // Ignore the camera's translation: the sky is infinitely far away.
        vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
        gl_Position = p.xyww;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vDir;
      ${SKY_GLSL}
      void main() {
        vec3 dir = normalize(vDir);
        float sunVis;
        vec3 col = skyColor(dir, cameraPosition, uTime, sunVis);
        float mu = max(dot(dir, normalize(uSunDir)), 0.0);
        col += uSunTint * smoothstep(0.99962, 0.9998, mu) * sunVis * 1.5;
        gl_FragColor = vec4(min(col, vec3(1.0)), 1.0);
      }
    `,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1000, 48, 24), material);
  // After the opaque city: pixels hidden behind buildings are never shaded.
  sky.renderOrder = 10;
  sky.frustumCulled = false;
  sky.name = "sky";
  return sky;
}

/**
 * Image-based light from the same sky (linear radiance for the PMREM): the
 * display-space sky decoded to linear, a soft HDR sun for highlights on glass
 * and bronze, and a warm stone ground bounce below the horizon.
 */
export function createEnvironmentScene(u: WorldUniforms, cloudMap: THREE.Texture) {
  const scene = new THREE.Scene();
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: skyUniforms(u, cloudMap),
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      ${SKY_GLSL}
      void main() {
        vec3 d = normalize(vDir);
        float sunVis;
        vec3 sky = pow(skyColor(d, vec3(0.0), 0.0, sunVis), vec3(2.2)) * 1.15;
        sky = mix(vec3(dot(sky, vec3(0.2126, 0.7152, 0.0722))), sky, 0.55);
        vec3 ground = vec3(0.54, 0.51, 0.47);
        vec3 col = d.y > 0.0 ? sky : mix(sky * 0.85, ground, pow(clamp(-d.y * 4.0, 0.0, 1.0), 0.6));
        float s = max(dot(d, normalize(uSunDir)), 0.0);
        col += vec3(1.0, 0.9, 0.76) * (pow(s, 200.0) * 18.0 + pow(s, 12.0) * 0.45);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 64, 32), material));
  return scene;
}

// ---------------------------------------------------------------------------
// Cloud shadows on every lit surface.
// ---------------------------------------------------------------------------
const SHADOW_PARS = /* glsl */ `
  uniform sampler2D uCloudMap;
  uniform float uCloudTime;
  uniform vec3 uCloudSun;
  ${CLOUD_GLSL}
  // Share of direct sunlight that reaches a world point past the cloud deck.
  float cloudSunlight(vec3 wp) {
    vec3 s = normalize(uCloudSun);
    vec2 p = wp.xz + s.xz * ((CLOUD_HEIGHT - wp.y) / max(s.y, 0.05));
    // Smaller than the sky's clouds so their soft edges sweep through the
    // frame; a slightly higher threshold lets only denser cores cast shadow.
    float c = smoothstep(CLOUD_COVER + 0.015, CLOUD_COVER + 0.14, cloudField(uCloudMap, p, uCloudTime, ${f(CLOUD.shadowScale)}));
    return 1.0 - CLOUD_SHADOW * c;
  }
`;

const SHADOWED_LIGHTS = THREE.ShaderChunk.lights_fragment_begin.replace(
  "getDirectionalLightInfo( directionalLight, directLight );",
  `getDirectionalLightInfo( directionalLight, directLight );
		#if ( UNROLLED_LOOP_INDEX == 0 )
		directLight.color *= cloudSun;
		#endif`,
);

const patched = new WeakSet<THREE.Material>();

/**
 * Patch every MeshStandardMaterial under `root` so the sun (always the first
 * directional light: it is the one that casts shadows, and it is added first)
 * is dimmed under clouds. Runs before shaders compile; safe to call again for
 * objects added later (already patched materials are skipped).
 */
export function applyCloudShadows(root: THREE.Object3D, u: WorldUniforms, cloudMap: THREE.Texture) {
  if (!SHADOWED_LIGHTS.includes("cloudSun")) return; // three changed its light chunk: skip quietly
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      const std = m as THREE.MeshStandardMaterial;
      if (!std?.isMeshStandardMaterial || patched.has(std)) continue;
      patched.add(std);
      const original = std.onBeforeCompile;
      const key = std.customProgramCacheKey();
      std.onBeforeCompile = (shader, renderer) => {
        original.call(std, shader, renderer);
        shader.uniforms.uCloudMap = { value: cloudMap };
        shader.uniforms.uCloudTime = u.uTime;
        shader.uniforms.uCloudSun = u.uSunDir;
        shader.fragmentShader = shader.fragmentShader
          .replace("#include <lights_pars_begin>", `#include <lights_pars_begin>\n${SHADOW_PARS}`)
          .replace(
            "#include <lights_fragment_begin>",
            // World position from the view-space position every lit material has.
            `float cloudSun = cloudSunlight(cameraPosition + (-vViewPosition) * mat3(viewMatrix));\n${SHADOWED_LIGHTS}`,
          );
      };
      std.customProgramCacheKey = () => `${key}|clouds1`;
      std.needsUpdate = true;
    }
  });
}
