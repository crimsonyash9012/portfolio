/**
 * Materials for the white architectural world. Each stays cheap: no
 * full-screen passes and no texture fetches except the baked ground AO.
 * Surface detail (asphalt grain, paving joints, markings) is procedural and
 * fades with distance so it never shimmers.
 */

import * as THREE from "three";
import { hashGLSL } from "../shaders/chunks";
import type { WorldUniforms } from "../core/uniforms";

/** The exhibition palette (sRGB hex; three converts to linear). */
export const PALETTE = {
  ivory: 0xf5f3ee,
  concrete: 0xe5e2da,
  recess: 0xc7c9c5,
  outline: 0x9da3a3,
  asphalt: 0x777d80,
  ink: 0x182126,
  ink2: 0x626a70,
  bronze: 0xa67836,
  warm: 0xffe1af,
  atmosphere: 0xe9edf0,
} as const;

export const WORLD_COLORS = {
  surface: PALETTE.ivory,
  surface2: 0xefece6,
  surface3: PALETTE.concrete,
  recess: PALETTE.recess,
  outline: PALETTE.outline,
  road: PALETTE.asphalt,
  pavement: 0xe6e3dc,
  curb: 0xeeebe5,
  ground: 0xe0ddd5,
  sky: PALETTE.atmosphere,
  accent: PALETTE.bronze,
  charcoal: 0x30363a,
};

/**
 * Blending for light added to the frame (pools, halos, glows): colour adds,
 * alpha is left as it is. The canvas is transparent wherever an HTML board
 * shows through (see SpatialLayer), so a glow that wrote alpha would turn
 * that part of the board opaque and dark; this way it lights it instead.
 */
export const ADD_LIGHT = {
  blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneFactor,
  blendSrcAlpha: THREE.ZeroFactor,
  blendDstAlpha: THREE.OneFactor,
} as const;

// ---------------------------------------------------------------------------
// Selective structural outlines: thin warm-grey lines that fade with distance.
// ---------------------------------------------------------------------------
export function createEdgeMaterial(
  u: WorldUniforms,
  opts: { color?: THREE.ColorRepresentation; opacity?: number; far?: number } = {},
) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: true,
    uniforms: {
      ...THREE.UniformsLib.fog,
      uColor: { value: new THREE.Color(opts.color ?? WORLD_COLORS.outline) },
      uOpacity: { value: opts.opacity ?? 0.5 },
      uFar: { value: opts.far ?? 240 },
      uBuild: u.uBuild,
    },
    vertexShader: /* glsl */ `
      #include <common>
      #include <fog_pars_vertex>
      varying vec3 vWorld;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <fog_pars_fragment>
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uFar;
      uniform float uBuild;
      varying vec3 vWorld;
      void main() {
        if (vWorld.y > uBuild + 2.0) discard;
        float d = length(cameraPosition - vWorld);
        float fade = 1.0 - smoothstep(uFar * 0.25, uFar, d);
        gl_FragColor = vec4(uColor, uOpacity * fade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  });
}

// ---------------------------------------------------------------------------
// Ground: pale stone model-board with baked contact shadows (uAO), large
// paving plates near the camera and a warm wash around the active destination.
// ---------------------------------------------------------------------------
export function createGroundMaterial(u: WorldUniforms, color: THREE.ColorRepresentation = WORLD_COLORS.ground) {
  const material = new THREE.MeshStandardMaterial({ color, roughness: 0.96, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uAO = u.uAO;
    shader.uniforms.uAOBounds = u.uAOBounds;
    shader.uniforms.uFocus = u.uFocus;
    shader.uniforms.uFocusStrength = u.uFocusStrength;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vGWorld;")
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvGWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform sampler2D uAO;
        uniform vec4 uAOBounds;
        uniform vec3 uFocus;
        uniform float uFocusStrength;
        varying vec3 vGWorld;
        ${hashGLSL}
        float gridLine(vec2 p, float size, float width) {
          vec2 g = abs(fract(p / size - 0.5) - 0.5) * size;
          vec2 fw = fwidth(p);
          vec2 l = 1.0 - smoothstep(vec2(width) - fw, vec2(width) + fw, g);
          return max(l.x, l.y);
        }`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        {
          vec2 p = vGWorld.xz;
          vec2 auv = (p - uAOBounds.xy) / uAOBounds.zw;
          float ao = 0.0;
          if (auv.x > 0.0 && auv.x < 1.0 && auv.y > 0.0 && auv.y < 1.0) ao = texture2D(uAO, auv).r;
          // Warm-tinted occlusion: never a flat grey.
          diffuseColor.rgb *= mix(vec3(1.0), vec3(0.62, 0.60, 0.57), ao);
          float camD = length(cameraPosition.xz - p);
          float near = 1.0 - smoothstep(30.0, 90.0, camD);
          // Large stone plates (3 m) with a hairline joint, plus slight per-plate tone.
          vec2 plate = floor(p / 3.0);
          diffuseColor.rgb *= 1.0 - gridLine(p, 3.0, 0.025) * 0.07 * near;
          diffuseColor.rgb *= 1.0 + (bHash(plate) - 0.5) * 0.035 * near;
          diffuseColor.rgb *= 0.985 + bNoise(p * 0.05) * 0.03;
          float d = distance(p, uFocus.xz);
          diffuseColor.rgb *= mix(vec3(1.0), vec3(1.03, 1.005, 0.96), smoothstep(30.0, 6.0, d) * uFocusStrength * 0.7);
        }`,
      );
  };
  material.customProgramCacheKey = () => "ground-stone";
  return material;
}

// ---------------------------------------------------------------------------
// Road: mid-grey asphalt with aggregate grain, soft wear patches, concrete
// gutters with drainage grates and crisp painted markings. `aUV` = (lateral
// metres from the centreline, metres along). along ≥ 9e4 skips the centre dashes.
// ---------------------------------------------------------------------------
export function createRoadMaterial(halfWidth: number) {
  const material = new THREE.MeshStandardMaterial({ color: WORLD_COLORS.road, roughness: 0.93, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uHalf = { value: halfWidth };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 aUV;\nvarying vec2 vRUV;\nvarying vec3 vRWorld;")
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvRUV = aUV;\nvRWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nuniform float uHalf;\nvarying vec2 vRUV;\nvarying vec3 vRWorld;\n${hashGLSL}`)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        {
          float lat = vRUV.x;
          float along = vRUV.y;
          vec2 wp = vRWorld.xz;
          float camD = length(cameraPosition - vRWorld);
          float near = 1.0 - smoothstep(10.0, 55.0, camD);
          vec3 col = diffuseColor.rgb;
          // Soft patches (resurfacing) and fine aggregate grain.
          col *= 0.95 + 0.08 * (bNoise(wp * 0.09) * 0.6 + bNoise(wp * 0.31) * 0.4);
          float grain = bNoise(wp * 9.0) * 0.55 + bNoise(wp * 27.0) * 0.45;
          col *= mix(1.0, 0.93 + grain * 0.14, near);
          // Wheel paths, very slightly polished.
          float wheel = abs(abs(lat) - uHalf * 0.5);
          col *= 1.0 + 0.03 * (1.0 - smoothstep(0.35, 1.1, wheel));
          // Concrete gutter beside each curb with a drainage grate every 14 m.
          float aaL = fwidth(lat) * 1.2;
          float gutter = smoothstep(uHalf - 0.42 - aaL, uHalf - 0.42 + aaL, abs(lat));
          col = mix(col, vec3(0.43, 0.43, 0.42), gutter);
          float aaA = fwidth(along) * 1.2;
          float grateZone = bBand(fract(along / 14.0), 0.0, 0.05, aaA / 14.0) * gutter * step(along, 9e4);
          float slots = bBand(fract(along / 0.12), 0.0, 0.45, aaA / 0.12 + 0.02);
          col = mix(col, col * 0.32, grateZone * mix(0.35, 1.0, slots * near));
          // Markings: solid edge lines and a dashed centre line (3.2 m dash, 5.8 m gap).
          float edgeLine = bBand(abs(lat), uHalf - 0.78, uHalf - 0.63, aaL);
          float dash = bBand(fract(along / 9.0), 0.0, 0.355, aaA / 9.0 + 0.002) * step(along, 9e4);
          float centre = bBand(lat, -0.075, 0.075, aaL) * dash;
          float paint = max(edgeLine, centre);
          col = mix(col, vec3(0.86, 0.85, 0.82), paint * 0.94);
          diffuseColor.rgb = col;
        }`,
      );
  };
  material.customProgramCacheKey = () => "road-asphalt";
  return material;
}

// ---------------------------------------------------------------------------
// Pavement: pale stone in a running bond (0.6 × 1.2 m), hairline joints and a
// faint per-tile tone, fading with distance. `aUV` as for the road.
// ---------------------------------------------------------------------------
export function createPavementMaterial(color: THREE.ColorRepresentation = WORLD_COLORS.pavement) {
  const material = new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 aUV;\nvarying vec2 vPUV;\nvarying vec3 vPWorld;")
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvPUV = aUV;\nvPWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec2 vPUV;\nvarying vec3 vPWorld;\n${hashGLSL}`)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        {
          float camD = length(cameraPosition - vPWorld);
          float near = 1.0 - smoothstep(16.0, 70.0, camD);
          vec2 t = vec2(abs(vPUV.x) / 0.6, vPUV.y / 1.2);
          t.y += mod(floor(t.x), 2.0) * 0.5;
          vec2 f = fract(t);
          vec2 id = floor(t);
          vec2 aa = fwidth(t) * 1.2;
          float tile = bBand(f.x, 0.035, 0.965, aa.x) * bBand(f.y, 0.018, 0.982, aa.y);
          vec3 col = diffuseColor.rgb * (0.978 + bHash(id) * 0.044 * near);
          col *= 1.0 - (1.0 - tile) * 0.11 * near;
          col *= 0.99 + bNoise(vPWorld.xz * 0.2) * 0.02;
          diffuseColor.rgb = col;
        }`,
      );
  };
  material.customProgramCacheKey = () => "pavement-stone";
  return material;
}

// ---------------------------------------------------------------------------
// Accent materials shared by props, installations and landmarks.
// ---------------------------------------------------------------------------
export function createBronzeMaterial() {
  return new THREE.MeshStandardMaterial({ color: 0xb48c4e, metalness: 0.55, roughness: 0.38, envMapIntensity: 1.2 });
}

export function createCharcoalMetalMaterial() {
  return new THREE.MeshStandardMaterial({ color: WORLD_COLORS.charcoal, metalness: 0.55, roughness: 0.42 });
}

/** Warm light source surface (lamp heads, light strips, lit glazing). */
export function createGlowMaterial(intensity = 2.2) {
  const color = new THREE.Color(PALETTE.warm).multiplyScalar(intensity);
  return new THREE.MeshBasicMaterial({ color, fog: true });
}

/**
 * Soft additive light pool: a radial (or elongated) warm gradient laid on a
 * surface beneath a lamp or an installation. No real light, no shader cost
 * beyond one transparent quad.
 */
export function createLightPoolMaterial(strength = 0.5, color: THREE.ColorRepresentation = PALETTE.warm) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    ...ADD_LIGHT,
    fog: true,
    uniforms: { ...THREE.UniformsLib.fog, uColor: { value: new THREE.Color(color) }, uStrength: { value: strength } },
    vertexShader: /* glsl */ `
      #include <common>
      #include <fog_pars_vertex>
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 p = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          p = instanceMatrix * p;
        #endif
        vec4 mvPosition = viewMatrix * modelMatrix * p;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <fog_pars_fragment>
      uniform vec3 uColor;
      uniform float uStrength;
      varying vec2 vUv;
      void main() {
        vec2 q = vUv * 2.0 - 1.0;
        float r = length(q);
        float a = pow(max(1.0 - r, 0.0), 2.2) * uStrength;
        gl_FragColor = vec4(uColor * a, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        // Additive light must fade into the haze, not tint towards it.
        #ifdef USE_FOG
          #ifdef FOG_EXP2
            float ff = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
          #else
            float ff = smoothstep(fogNear, fogFar, vFogDepth);
          #endif
          gl_FragColor.rgb *= 1.0 - ff;
        #endif
      }
    `,
  });
}

/**
 * Glow halo around a light source: a camera-facing quad (instanced or not)
 * with a soft radial falloff, added to the frame. It stands in for bloom
 * without a post-processing pass, and fades into the night haze.
 * `size` is the quad's world half-width (times an instance's scale).
 */
export function createHaloMaterial(size = 1, strength = 0.6, color: THREE.ColorRepresentation = PALETTE.warm) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    ...ADD_LIGHT,
    fog: true,
    uniforms: { ...THREE.UniformsLib.fog, uColor: { value: new THREE.Color(color) }, uStrength: { value: strength }, uSize: { value: size } },
    vertexShader: /* glsl */ `
      #include <common>
      #include <fog_pars_vertex>
      uniform float uSize;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 centre = vec4(0.0, 0.0, 0.0, 1.0);
        float scale = 1.0;
        #ifdef USE_INSTANCING
          centre = instanceMatrix * centre;
          scale = length(instanceMatrix[0].xyz);
        #endif
        vec4 mvPosition = viewMatrix * modelMatrix * centre;
        mvPosition.xy += position.xy * 2.0 * uSize * scale;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <fog_pars_fragment>
      uniform vec3 uColor;
      uniform float uStrength;
      varying vec2 vUv;
      void main() {
        float r = length(vUv * 2.0 - 1.0);
        // Bright core and a long soft tail.
        float a = (exp(-r * r * 26.0) * 0.9 + pow(max(1.0 - r, 0.0), 2.6) * 0.32) * uStrength;
        gl_FragColor = vec4(uColor * a, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #ifdef USE_FOG
          #ifdef FOG_EXP2
            float ff = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
          #else
            float ff = smoothstep(fogNear, fogFar, vFogDepth);
          #endif
          gl_FragColor.rgb *= 1.0 - ff;
        #endif
      }
    `,
  });
}

/**
 * Contact shadow decal: a soft dark ellipse laid just above the ground under
 * an object (multiplicative look via normal blending of a dark colour).
 */
export function createContactShadowMaterial(opacity = 0.32) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uOpacity: { value: opacity }, uColor: { value: new THREE.Color(0x4a4338) } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 p = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          p = instanceMatrix * p;
        #endif
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * p;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        vec2 q = abs(vUv * 2.0 - 1.0);
        // Rounded-rectangle falloff: hard-ish core, soft rim.
        vec2 d = max(q - 0.55, 0.0) / 0.45;
        float r = length(d);
        float a = (1.0 - smoothstep(0.0, 1.0, r)) * uOpacity;
        gl_FragColor = vec4(uColor, a);
        #include <colorspace_fragment>
      }
    `,
  });
}
