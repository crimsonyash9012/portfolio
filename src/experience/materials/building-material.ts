/**
 * Architectural model material: matte ivory MeshStandardMaterial (keeps PBR
 * lighting, shadows, fog and image-based light) extended with GLSL for:
 *   - glazing in eight facade types computed from world position and the
 *     face's horizontal tangent (no UVs, no textures): punched windows,
 *     ribbon bands, pilasters, curtain wall, glass cores between real floor
 *     slabs, louvres and lobby glass. Panes are dark, slightly glossy glass
 *     with a night-sky reflection that rises towards grazing angles,
 *     occasional blinds and, at night, a lively share of lit rooms (warm,
 *     neutral or cool per building, varying by floor), glowing lobbies and
 *     shopfronts; far away, lit floors in coarse blocks keep the skyline alive.
 *   - streetlight washing warmly up the lower storeys
 *   - recess reveals (lintel + jamb), slab lines and warm ground occlusion
 *   - distance fade of fine detail (no moiré)
 *   - a construction reveal (uBuild)
 *
 * Glass also lowers roughness locally so the environment adds a soft sheen.
 */

import * as THREE from "three";
import { hashGLSL } from "../shaders/chunks";
import type { WorldUniforms } from "../core/uniforms";

type Variant = "merged" | "instanced";

export function createBuildingMaterial(u: WorldUniforms, variant: Variant, opts: { roughness?: number } = {}) {
  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: variant === "merged",
    roughness: opts.roughness ?? 0.86,
    metalness: 0,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = u.uTime;
    shader.uniforms.uBuild = u.uBuild;
    shader.uniforms.uLightDir = u.uLightDir;

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
        attribute float aSeed;
        attribute float aWin;
        varying vec3 vBWorld;
        varying vec3 vBNormal;
        varying float vBSeed;
        varying float vBWin;`,
      )
      .replace(
        "#include <worldpos_vertex>",
        /* glsl */ `#include <worldpos_vertex>
        vec4 bwp = vec4(transformed, 1.0);
        mat3 bnm = mat3(modelMatrix);
        #ifdef USE_INSTANCING
          bwp = instanceMatrix * bwp;
          bnm = bnm * mat3(instanceMatrix);
        #endif
        bwp = modelMatrix * bwp;
        vBWorld = bwp.xyz;
        vBNormal = normalize(bnm * objectNormal);
        vBSeed = aSeed;
        vBWin = aWin;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
        uniform float uTime;
        uniform float uBuild;
        uniform vec3 uLightDir;
        varying vec3 vBWorld;
        varying vec3 vBNormal;
        varying float vBSeed;
        varying float vBWin;
        ${hashGLSL}
        // Dark glass with a sky reflection gradient, per-pane variation and blinds.
        // One continuous reflective surface per facade: a slow sky/cloud
        // reflection across the wall, a gentle gradient within each pane,
        // very little per-pane variation and only occasional blinds.
        vec3 bGlassCol(vec2 cell, vec2 f, float seed, float fres) {
          float h = bHash(cell + seed * 17.13);
          vec3 deep = vec3(0.03, 0.038, 0.055);
          vec3 sky = vec3(0.12, 0.15, 0.22);
          float sweep = bNoise(vBWorld.xz * 0.018 + vec2(vBWorld.y * 0.012, seed * 9.0));
          float refl = 0.08 + 0.18 * smoothstep(0.1, 1.0, f.y) + 0.2 * sweep + 0.04 * h;
          vec3 g = mix(deep, sky, clamp(refl + fres * 0.75, 0.0, 1.0));
          float drop = 0.2 + 0.5 * fract(h * 7.31);
          float blind = step(0.9, h) * smoothstep(1.0 - drop - 0.015, 1.0 - drop + 0.015, f.y);
          return mix(g, vec3(0.2, 0.2, 0.21), blind * 0.5);
        }`,
      )
      .replace(
        "#include <clipping_planes_fragment>",
        /* glsl */ `#include <clipping_planes_fragment>
        if (vBWorld.y > uBuild) discard;`,
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `float bGlass = 0.0;
        float bGlow = 0.0;
        vec3 bLight = vec3(1.0, 0.75, 0.45);
        vec3 bWash = vec3(0.0);
        #include <color_fragment>
        {
          vec3 n = normalize(vBNormal);
          float hgt = vBWorld.y;
          vec3 base = diffuseColor.rgb;
          // Cast-concrete variation, very subtle (scale model, not grunge).
          base *= 0.988 + 0.024 * bNoise(vBWorld.xz * 0.35 + vBWorld.y * 0.2);
          float wall = 1.0 - smoothstep(0.3, 0.55, abs(n.y));
          float style = floor(vBWin + 0.001);
          float litRatio = fract(vBWin);
          float camDist = length(cameraPosition - vBWorld);
          float detail = 1.0 - smoothstep(160.0, 360.0, camDist);
          // Room light per building: mostly warm, some neutral, a few cool offices.
          float tone = fract(vBSeed * 7.131);
          vec3 roomCol = tone < 0.55 ? vec3(1.0, 0.5, 0.17) : (tone < 0.85 ? vec3(1.0, 0.72, 0.38) : vec3(0.55, 0.72, 1.0));
          float share = 0.2 + 0.3 * litRatio;
          vec3 viewDir = normalize(cameraPosition - vBWorld);
          float fres = pow(1.0 - clamp(abs(dot(viewDir, n)), 0.0, 1.0), 3.0);
          if (style > 0.5 && wall > 0.01) {
            vec2 tng = normalize(vec2(-n.z, n.x) + 1e-5);
            float u = dot(vBWorld.xz, tng) + vBSeed * 7.0;
            // Facade types: cell size (bay, floor), pane rectangle, ground storey.
            vec2 cellSize; vec4 win; float ground = 4.2; float frameTone = 0.94;
            if (style < 1.5)      { cellSize = vec2(3.2, 3.2); win = vec4(0.27, 0.73, 0.24, 0.84); ground = 3.4; frameTone = 1.0; } // punched
            else if (style < 2.5) { cellSize = vec2(1.5, 3.6); win = vec4(0.035, 0.965, 0.36, 0.93); }                              // ribbon
            else if (style < 3.5) { cellSize = vec2(1.9, 3.6); win = vec4(0.24, 0.76, 0.1, 0.93); frameTone = 1.0; }                // pilasters
            else if (style < 4.5) { cellSize = vec2(1.5, 3.6); win = vec4(0.04, 0.96, 0.07, 0.97); frameTone = 0.9; }               // curtain wall
            else if (style < 5.5) { cellSize = vec2(1.5, 3.6); win = vec4(0.03, 0.97, -0.1, 1.1); ground = -1.0; frameTone = 0.9; } // glass core
            else if (style < 6.5) { cellSize = vec2(1.2, 0.45); win = vec4(-0.1, 1.1, 0.0, 0.62); ground = 4.2; frameTone = 1.0; }  // louvres
            else                  { cellSize = vec2(2.4, 4.4); win = vec4(0.03, 0.97, 0.07, 0.94); ground = -1.0; frameTone = 0.86; } // lobby
            vec2 q = vec2(u, hgt - max(ground, 0.0)) / cellSize;
            vec2 f = fract(q);
            vec2 cell = floor(q);
            vec2 aa = fwidth(q) * 1.1 + 0.008;
            float wx = bBand(f.x, win.x, win.y, aa.x);
            float wy = bBand(f.y, win.z, win.w, aa.y);
            float above = step(ground, hgt);
            float mask = wx * wy * wall * above;
            // Recess reveal: shadowed lintel and the jamb away from the sun.
            float lintel = smoothstep(win.w - 0.14, win.w, f.y);
            float sunSide = dot(vec3(tng.x, 0.0, tng.y), uLightDir) > 0.0 ? 1.0 : 0.0;
            float jamb = sunSide > 0.5 ? smoothstep(win.x + 0.12, win.x, f.x) : smoothstep(win.y - 0.12, win.y, f.x);
            float reveal = max(lintel, jamb * 0.8) * step(style, 3.5);
            // Louvres read as horizontal blades over the glass: use a vertical cell for the pane variation.
            vec2 paneCell = style > 5.5 && style < 6.5 ? floor(vec2(u / 3.0, (hgt - ground) / 3.6)) : cell;
            vec2 paneF = style > 5.5 && style < 6.5 ? fract(vec2(u / 3.0, (hgt - ground) / 3.6)) : f;
            vec3 glass = bGlassCol(paneCell, paneF, vBSeed, fres);
            glass *= 1.0 - 0.32 * reveal;
            // Night: lit rooms by floor and by window, lobbies aglow.
            float floorVar = bHash(vec2(paneCell.y * 1.37, vBSeed * 11.3));
            float isLit = step(bHash(paneCell + vBSeed * 3.7 + 0.31), share * (0.45 + 1.1 * floorVar));
            float lobby = style > 6.5 ? step(bHash(paneCell + 1.7), 0.8) : 0.0;
            // Brighter towards the ceiling, as a room lit from above.
            float level = (0.55 + 0.45 * bHash(paneCell + 2.3)) * (0.72 + 0.4 * smoothstep(0.0, 1.0, paneF.y));
            bLight = mix(roomCol, vec3(1.0, 0.46, 0.14), step(0.86, bHash(paneCell + 7.7)));
            bGlow = mask * max(isLit * level, lobby * 0.9) * detail;
            glass = mix(glass, bLight * 0.08, clamp(bGlow, 0.0, 1.0));
            vec3 frame = base * frameTone;
            vec3 detailed = mix(frame, glass, mask);
            // Floor slab line: a lit edge with a fine shadow beneath it.
            float slabTop = 1.0 - smoothstep(0.0, aa.y * 1.4 + 0.012, abs(f.y - 0.012));
            float slabShadow = 1.0 - smoothstep(0.0, aa.y * 1.4 + 0.02, abs(f.y - 0.035));
            float slabs = step(style, 4.5) * wall * above * (1.0 - mask);
            detailed *= 1.0 + slabTop * 0.05 * slabs;
            detailed *= 1.0 - slabShadow * 0.08 * slabs;
            // Recessed ground storey (shader-only facades): darker band.
            float groundBand = (1.0 - above) * wall * step(0.25, hgt) * step(hgt, ground - 0.35) * step(style, 4.5);
            vec3 lobbyGlass = bGlassCol(vec2(floor(u / 2.4), 0.0), vec2(fract(u / 2.4), hgt / ground), vBSeed, fres);
            float shopPane = groundBand * bBand(fract(u / 2.4), 0.04, 0.96, aa.x);
            detailed = mix(detailed, lobbyGlass * 0.9, shopPane);
            // Shopfronts lit along the street.
            float shopLit = step(bHash(vec2(floor(u / 2.4), vBSeed * 3.1)), 0.65) * shopPane * detail;
            if (shopLit > 0.0) bLight = vec3(1.0, 0.6, 0.26);
            bGlow = max(bGlow, shopLit * 0.85);
            // Far away: average tone instead of aliasing stripes.
            float avg = clamp((win.y - win.x) * (win.w - win.z), 0.0, 1.0);
            vec3 far = mix(base, mix(vec3(0.03, 0.038, 0.055), vec3(0.12, 0.15, 0.22), 0.3 + fres * 0.5), avg * 0.6 * wall * above);
            base = mix(far, detailed, detail);
            bGlass = mask * detail + avg * wall * above * (1.0 - detail) * 0.6;
            // Far away: lit floors in coarse blocks instead of single panes.
            vec2 block = floor(vec2(u / 7.0, (hgt - max(ground, 0.0)) / 3.6));
            float blockLit = step(bHash(block + vBSeed * 5.1), share * 0.85) * (0.45 + 0.55 * bHash(block + 9.1));
            if (detail < 1.0 && blockLit > 0.0) bLight = roomCol;
            bGlow += avg * wall * above * (1.0 - detail) * blockLit * 0.8;
          } else if (wall > 0.01) {
            // Plain walls: faint precast panel joints near the camera.
            vec2 tng = normalize(vec2(-n.z, n.x) + 1e-5);
            vec2 p = vec2(dot(vBWorld.xz, tng), hgt);
            vec2 g = abs(fract(p / vec2(4.5, 3.6) - 0.5) - 0.5) * vec2(4.5, 3.6);
            vec2 fw = fwidth(p) + 0.002;
            float joint = max(1.0 - smoothstep(0.012, 0.012 + fw.x, g.x), 1.0 - smoothstep(0.012, 0.012 + fw.y, g.y));
            base *= 1.0 - joint * 0.05 * (1.0 - smoothstep(25.0, 80.0, camDist));
          }
          // Streetlight washing warmly up the lower storeys.
          bWash = vec3(1.0, 0.6, 0.3) * 0.06 * wall * (1.0 - smoothstep(0.5, 9.0, hgt)) * (1.0 - smoothstep(60.0, 160.0, camDist));
          // Warm ground occlusion (contact) rising over the first storey.
          base *= mix(vec3(0.80, 0.785, 0.76), vec3(1.0), smoothstep(0.0, 3.2, hgt));
          // Roofs read as a separate, slightly cooler gravel board; soffits warmer.
          float roof = smoothstep(0.75, 0.95, n.y);
          base = mix(base, base * vec3(0.955, 0.955, 0.95) * (0.97 + 0.06 * bNoise(vBWorld.xz * 2.3)), roof);
          float soffit = smoothstep(0.75, 0.95, -n.y);
          base = mix(base, base * vec3(0.97, 0.95, 0.92), soffit);
          diffuseColor.rgb = base;
        }`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        /* glsl */ `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.2, clamp(bGlass, 0.0, 1.0));`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        /* glsl */ `#include <emissivemap_fragment>
        totalEmissiveRadiance += bGlow * bLight * 1.15 + bWash * diffuseColor.rgb;`,
      );
  };

  material.customProgramCacheKey = () => `arch-night-v1-${variant}`;
  return material;
}
