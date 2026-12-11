/**
 * Night sky, clouds and cloud shadows — all procedural, no image files.
 *
 *  - A tileable cloud field (512², two channels) is rendered on the GPU once
 *    at start-up: R holds the broad cloud bodies, G a billowy "puff" layer.
 *  - The sky dome is a clear, deep-navy night: a full moon with a soft halo,
 *    twinkling stars and a warm band of city light along the horizon. It
 *    samples the cloud field on a flat deck high above the city, so clouds
 *    have real perspective, drift with the wind and slowly change shape. They
 *    are lit by the moon (silver edges near it, denser cores in shade) and
 *    from below by the city's lights.
 *  - Every lit (MeshStandardMaterial) surface samples the same field,
 *    projected along the moonlight, to dim the moonlight under a cloud.
 *
 * The dome renders after the opaque city, so only visible sky pixels are
 * shaded. Clouds and stars freeze with the rest of the world when motion is off.
 */

import * as THREE from "three";
import type { WorldUniforms } from "./core/uniforms";
import { hashGLSL } from "./shaders/chunks";

/** sRGB display colours of the night sky (the dome is shaded in display space). */
export const ATMOSPHERE = {
  /** Horizon haze. Also the fog and clear colour, so the city melts into it. */
  haze: 0x1a2131,
  zenith: 0x040812,
  /** Moon disc, its halo and the silver edges of clouds near it. */
  moonTint: 0xc7d4ff,
  /** Warm city light in the haze and on the undersides of low clouds. */
  cityGlow: 0x9a6440,
  cloudLit: 0x66728c,
  cloudShade: 0x161c2a,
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
  /** How much of the direct moonlight a cloud blocks. */
  shadow: 0.4,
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
 * Night sky colour (display space, 0..1) seen along `dir` from `eye`, with
 * clouds. `clear` returns how much of the sky behind is left uncovered.
 */
const SKY_GLSL = /* glsl */ `
  uniform vec3 uZenith;
  uniform vec3 uHorizon;
  uniform vec3 uMoonTint;
  uniform vec3 uCityGlow;
  uniform vec3 uCloudLit;
  uniform vec3 uCloudShade;
  uniform vec3 uMoonDir;
  uniform sampler2D uCloudMap;
  ${CLOUD_GLSL}
  vec3 skyColor(vec3 dir, vec3 eye, float time, out float clear) {
    vec3 moon = normalize(uMoonDir);
    float h = dir.y;
    float mu = max(dot(dir, moon), 0.0);
    // Deep navy overhead, lifting to a hazy blue-grey at the horizon.
    vec3 col = mix(uHorizon, uZenith, 1.0 - exp(-max(h, 0.0) * 4.5));
    // City light scattered in the haze just above the skyline.
    col += uCityGlow * exp(-max(h, 0.0) * 14.0) * 0.3;
    // Moonlit air around the moon.
    col += uMoonTint * (pow(mu, 6.0) * 0.05 + pow(mu, 60.0) * 0.1);
    // Cloud deck above the city, gently curved (like the earth's) so clouds
    // near the horizon stay rounded instead of flattening into streaks.
    float dist = (CLOUD_HEIGHT - eye.y) / (max(h, 0.0) + 0.14);
    vec2 p = eye.xz + dir.xz * dist;
    float field = cloudField(uCloudMap, p, time, 1.0);
    float cover = cloudCover(field, CLOUD_SOFT);
    // Self-shadowing: denser cloud towards the moon puts this side in shade,
    // and thick cores let less light through than thin edges.
    float towards = cloudField(uCloudMap, p + normalize(moon.xz + 1e-4) * 420.0, time, 1.0);
    float thick = smoothstep(CLOUD_COVER, CLOUD_COVER + 0.2, field);
    float light = clamp(0.75 + (field - towards) * 6.0 - thick * 0.5, 0.0, 1.0);
    vec3 cloud = mix(uCloudShade, uCloudLit, light);
    // Silver lining: thin cloud near the moon glows.
    cloud += uMoonTint * (pow(mu, 8.0) * 0.3 + pow(mu, 90.0) * 0.6) * (1.0 - thick * 0.6);
    // The city lights the undersides of low clouds towards the horizon.
    cloud += uCityGlow * 0.4 * (1.0 - smoothstep(0.0, 0.4, h)) * (0.45 + 0.55 * thick);
    // Aerial perspective: distant clouds melt into the haze.
    cloud = mix(cloud, uHorizon + uCityGlow * 0.15, (1.0 - exp(-dist * 0.00012)) * 0.85);
    float a = cover * smoothstep(0.0, 0.07, h);
    col = mix(col, cloud, a);
    clear = 1.0 - a;
    // Below the horizon and in the haze band, meet the fog colour exactly.
    col = mix(col, uHorizon, smoothstep(0.025, -0.01, h));
    return col;
  }
`;

function skyUniforms(u: WorldUniforms, cloudMap: THREE.Texture) {
  return {
    uZenith: { value: srgb(ATMOSPHERE.zenith) },
    uHorizon: { value: srgb(ATMOSPHERE.haze) },
    uMoonTint: { value: srgb(ATMOSPHERE.moonTint) },
    uCityGlow: { value: srgb(ATMOSPHERE.cityGlow) },
    uCloudLit: { value: srgb(ATMOSPHERE.cloudLit) },
    uCloudShade: { value: srgb(ATMOSPHERE.cloudShade) },
    uMoonDir: u.uMoonDir,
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
      ${hashGLSL}
      float sHash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }
      // One layer of stars: at most one jittered point per cell of a grid in
      // direction space, a share 'density' of cells lit, gently twinkling.
      vec3 stars(vec3 dir, float scale, float density, float size) {
        vec3 q = dir * scale;
        vec3 cell = floor(q);
        float h = sHash(cell);
        if (h > density) return vec3(0.0);
        vec3 r = fract(q) - (0.25 + 0.5 * vec3(sHash(cell + 17.31), sHash(cell + 41.7), sHash(cell + 73.1)));
        r -= dir * dot(r, dir);
        float k = h / density;
        float tw = 0.7 + 0.3 * sin(uTime * (1.1 + k * 2.6) + k * 61.0);
        float b = smoothstep(size, size * 0.15, length(r)) * tw * (0.35 + 0.65 * fract(k * 7.31));
        vec3 tint = mix(vec3(0.78, 0.86, 1.0), vec3(1.0, 0.9, 0.78), step(0.72, fract(k * 3.17)));
        return tint * b;
      }
      void main() {
        vec3 dir = normalize(vDir);
        float clear;
        vec3 col = skyColor(dir, cameraPosition, uTime, clear);
        vec3 moon = normalize(uMoonDir);
        float md = dot(dir, moon);
        // Stars: two layers (many faint, a few bright), hidden by cloud, washed
        // out near the moon and in the haze above the skyline.
        float starMask = clear * smoothstep(0.03, 0.22, dir.y) * (1.0 - pow(max(md, 0.0), 30.0));
        col += (stars(dir, 300.0, 0.075, 0.3) * 0.75 + stars(dir.zxy, 120.0, 0.03, 0.22) * 1.1) * starMask;
        // The moon: a crisp disc with soft maria and limb darkening.
        float ang = sqrt(max(2.0 * (1.0 - md), 0.0));
        const float R = 0.021;
        float aa = fwidth(ang) * 1.5 + 1e-5;
        float disc = (1.0 - smoothstep(R - aa, R + aa, ang)) * step(0.0, md);
        if (disc > 0.0) {
          vec3 t1 = normalize(cross(moon, vec3(0.0, 1.0, 0.0)));
          vec3 t2 = cross(t1, moon);
          vec2 uv = vec2(dot(dir, t1), dot(dir, t2)) / R;
          float rr = clamp(dot(uv, uv), 0.0, 1.0);
          float maria = bNoise(uv * 2.1 + 3.7) * 0.65 + bNoise(uv * 5.3 + 1.3) * 0.35;
          vec3 mc = vec3(0.96, 0.95, 0.91) * (0.74 + 0.26 * smoothstep(0.66, 0.4, maria));
          mc *= 0.84 + 0.16 * sqrt(1.0 - rr);
          col = mix(col, mc, disc * (0.2 + 0.8 * clear));
        }
        // Bloom round the disc: a tight glow and a wide halo, through thin cloud too.
        float m = max(md, 0.0);
        col += uMoonTint * (pow(m, 2400.0) * 0.32 + pow(m, 320.0) * 0.1) * (1.0 - disc);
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
 * Image-based light from the same night sky (linear radiance for the PMREM):
 * the display-space sky decoded to linear, a soft HDR moon for glints on glass
 * and bronze, and a dark, warm ground lit by the streetlights below the horizon.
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
        float clear;
        vec3 sky = pow(skyColor(d, vec3(0.0), 0.0, clear), vec3(2.2)) * 2.4;
        vec3 ground = vec3(0.07, 0.055, 0.045);
        vec3 col = d.y > 0.0 ? sky : mix(sky * 0.85, ground, pow(clamp(-d.y * 4.0, 0.0, 1.0), 0.6));
        float s = max(dot(d, normalize(uMoonDir)), 0.0);
        col += vec3(0.75, 0.82, 1.0) * (pow(s, 400.0) * 7.0 + pow(s, 12.0) * 0.06);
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
  uniform vec3 uCloudLight;
  ${CLOUD_GLSL}
  // Share of direct moonlight that reaches a world point past the cloud deck.
  float cloudSunlight(vec3 wp) {
    vec3 s = normalize(uCloudLight);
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
 * Patch every MeshStandardMaterial under `root` so the moonlight (always the first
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
        shader.uniforms.uCloudLight = u.uLightDir;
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
