/**
 * Device tiering and adaptive resolution.
 *
 * The tier decides how much world is built (filler density, shadows, grain,
 * vehicles). At runtime AdaptiveQuality watches frame times and steps the
 * pixel ratio down (and back up) to hold the frame budget.
 */

export type Tier = "high" | "medium" | "low";

export type TierSettings = {
  tier: Tier;
  maxDpr: number;
  minDpr: number;
  shadows: boolean;
  shadowMapSize: number;
  grain: boolean;
  fillerDensity: number;
  skylineCount: number;
  trees: number;
  vehicles: number;
  pedestrians: number;
  antialias: boolean;
};

export function detectTier(): TierSettings {
  const w = window.innerWidth;
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const cores = navigator.hardwareConcurrency || 4;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  const small = w < 768;
  const weak = cores <= 4 || memory <= 4;

  if (small || (coarse && weak)) {
    return {
      tier: "low",
      maxDpr: 1.5,
      minDpr: 0.75,
      shadows: false,
      shadowMapSize: 0,
      grain: false,
      fillerDensity: 0.5,
      skylineCount: 90,
      trees: 90,
      vehicles: 8,
      pedestrians: 0,
      antialias: false,
    };
  }
  if (coarse || weak || w < 1200) {
    return {
      tier: "medium",
      maxDpr: 1.5,
      minDpr: 0.8,
      shadows: true,
      shadowMapSize: 1024,
      grain: true,
      fillerDensity: 0.75,
      skylineCount: 160,
      trees: 180,
      vehicles: 16,
      pedestrians: 40,
      antialias: true,
    };
  }
  return {
    tier: "high",
    maxDpr: 2,
    minDpr: 0.9,
    shadows: true,
    shadowMapSize: 2048,
    grain: true,
    fillerDensity: 1,
    skylineCount: 240,
    trees: 280,
    vehicles: 26,
    pedestrians: 70,
    antialias: true,
  };
}

export class AdaptiveQuality {
  dpr: number;
  private samples: number[] = [];
  private cooldown = 0;

  constructor(
    private settings: TierSettings,
    private apply: (dpr: number) => void,
  ) {
    this.dpr = Math.min(window.devicePixelRatio || 1, settings.maxDpr);
    apply(this.dpr);
  }

  /** Feed one frame time (seconds). */
  sample(dt: number) {
    if (dt <= 0 || dt > 0.25) return; // ignore tab switches and hitches
    this.samples.push(dt);
    if (this.cooldown > 0) this.cooldown -= dt;
    if (this.samples.length < 90) return;
    const avg = this.samples.reduce((a, b) => a + b, 0) / this.samples.length;
    this.samples.length = 0;
    if (this.cooldown > 0) return;
    const target = this.settings.tier === "low" ? 1 / 30 : 1 / 55;
    const device = Math.min(window.devicePixelRatio || 1, this.settings.maxDpr);
    if (avg > target * 1.18 && this.dpr > this.settings.minDpr) {
      this.set(Math.max(this.settings.minDpr, this.dpr - 0.25));
    } else if (avg < target * 0.7 && this.dpr < device) {
      this.set(Math.min(device, this.dpr + 0.25));
    }
  }

  private set(dpr: number) {
    this.dpr = Math.round(dpr * 100) / 100;
    this.cooldown = 2.5;
    this.apply(this.dpr);
  }
}
