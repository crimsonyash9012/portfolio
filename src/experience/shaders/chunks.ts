/** Shared GLSL helpers. */

export const hashGLSL = /* glsl */ `
float bHash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float bNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(bHash(i), bHash(i + vec2(1.0, 0.0)), u.x),
             mix(bHash(i + vec2(0.0, 1.0)), bHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
// Anti-aliased 1D band: 1 inside [a, b] of a repeating cell coordinate.
float bBand(float f, float a, float b, float aa) {
  return smoothstep(a - aa, a + aa, f) * (1.0 - smoothstep(b - aa, b + aa, f));
}
`;
