/**
 * Procedural daylight environment for image-based lighting: a cool zenith, a
 * bright pale horizon, a warm stone-coloured ground bounce and a soft sun.
 * It is rendered once into a PMREM, so glass and bronze pick up believable
 * reflections and shaded faces receive directional sky light. No HDR files.
 */

import * as THREE from "three";

export function createSkyEnvironment(renderer: THREE.WebGLRenderer, sunDir: THREE.Vector3) {
  const scene = new THREE.Scene();
  const geometry = new THREE.SphereGeometry(10, 64, 32);
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { uSun: { value: sunDir.clone().normalize() } },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    // Linear radiance (PMREM renders into a float target; no tone mapping).
    fragmentShader: /* glsl */ `
      uniform vec3 uSun;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 zenith = vec3(0.58, 0.67, 0.78);
        vec3 horizon = vec3(0.93, 0.93, 0.92);
        vec3 ground = vec3(0.54, 0.52, 0.49);
        vec3 col = h > 0.0
          ? mix(horizon, zenith, pow(clamp(h, 0.0, 1.0), 0.55))
          : mix(horizon * 0.82, ground, pow(clamp(-h, 0.0, 1.0), 0.45));
        // Soft city silhouette band just above the horizon (reflections in glass).
        float band = smoothstep(0.0, 0.03, h) * (1.0 - smoothstep(0.06, 0.16, h));
        col = mix(col, col * vec3(0.78, 0.80, 0.82), band * 0.6);
        float s = max(dot(d, uSun), 0.0);
        col += vec3(1.0, 0.92, 0.80) * (pow(s, 200.0) * 18.0 + pow(s, 12.0) * 0.45);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  scene.add(new THREE.Mesh(geometry, material));
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(scene, 0.015, 0.1, 100);
  pmrem.dispose();
  geometry.dispose();
  material.dispose();
  return target;
}
