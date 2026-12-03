/**
 * Pure camera-timeline math (no DOM, no Three.js) so it can be unit tested.
 *
 * The journey is a list of stops. Scroll position is converted to a
 * `stopFloat` (stop index + local progress 0..1). Each stop contributes an
 * `arrive` keyframe, a `hold` keyframe and optional `via` keyframes. A
 * CatmullRom spline passes through every keyframe at uniform parameter
 * spacing (k / (N - 1)), so mapping stopFloat -> spline parameter is a
 * piecewise function: linear drift while a stop is held, eased travel
 * between stops.
 */

import type { CameraPose } from "../data/chapters.ts";

export type TimelineStop = {
  arrive: CameraPose;
  hold: CameraPose;
  via?: CameraPose[];
};

export type Keyframe = CameraPose & { stop: number; kind: "arrive" | "hold" | "via" };

export function buildKeyframes(stops: TimelineStop[]): Keyframe[] {
  const frames: Keyframe[] = [];
  stops.forEach((stop, index) => {
    frames.push({ ...stop.arrive, stop: index, kind: "arrive" });
    frames.push({ ...stop.hold, stop: index, kind: "hold" });
    if (index < stops.length - 1) {
      for (const via of stop.via ?? []) frames.push({ ...via, stop: index, kind: "via" });
    }
  });
  return frames;
}

/** Index of each stop's arrive keyframe within the flattened list. */
export function arriveIndices(stops: TimelineStop[]): number[] {
  const out: number[] = [];
  let k = 0;
  stops.forEach((stop, index) => {
    out.push(k);
    k += 2 + (index < stops.length - 1 ? stop.via?.length ?? 0 : 0);
  });
  return out;
}

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Symmetric ease with gentle (non-zero) start/end velocity. */
export function travelEase(t: number) {
  const s = clamp01(t);
  const smooth = s * s * (3 - 2 * s);
  return smooth * 0.82 + s * 0.18;
}

/**
 * Convert stopFloat to a spline parameter in [0, 1].
 * @param holdEnds per-stop local progress at which the hold ends (0..1).
 */
export function stopFloatToParam(
  stopFloat: number,
  stops: TimelineStop[],
  holdEnds: number[],
  totalKeyframes: number,
): number {
  if (totalKeyframes < 2 || stops.length === 0) return 0;
  const last = stops.length - 1;
  const arrive = arriveIndices(stops);
  const clamped = Math.min(Math.max(stopFloat, 0), last + 1);
  const j = Math.min(Math.floor(clamped), last);
  const local = clamped - j;
  const kA = arrive[j];
  const kH = kA + 1;

  let index: number;
  if (j === last) {
    index = kA + clamp01(local); // final stop: drift through to the end
  } else {
    const h = Math.min(Math.max(holdEnds[j] ?? 0.5, 0.05), 0.95);
    const kNext = arrive[j + 1];
    if (local <= h) {
      index = kA + local / h;
    } else {
      const s = (local - h) / (1 - h);
      index = kH + travelEase(s) * (kNext - kH);
    }
  }
  return Math.min(Math.max(index / (totalKeyframes - 1), 0), 1);
}

export type StopMetric = { start: number; end: number };

/**
 * Convert a scroll offset into stopFloat. `metrics` are document offsets of
 * each stop element; the last stop ends at the maximum scroll.
 */
export function scrollToStopFloat(scroll: number, metrics: StopMetric[], maxScroll: number): number {
  if (metrics.length === 0) return 0;
  let j = 0;
  for (let i = 0; i < metrics.length; i++) {
    if (scroll >= metrics[i].start - 0.5) j = i;
  }
  const isLast = j === metrics.length - 1;
  const start = metrics[j].start;
  const end = isLast ? Math.max(maxScroll, start + 1) : metrics[j].end;
  return j + clamp01((scroll - start) / Math.max(end - start, 1));
}

/** Stop whose content is predominantly visible for a given stopFloat. */
export function activeStopFor(stopFloat: number, holdEnds: number[], stopCount: number): number {
  const j = Math.min(Math.floor(stopFloat), stopCount - 1);
  const local = stopFloat - j;
  const h = holdEnds[j] ?? 0.5;
  const switchAt = h + (1 - h) * 0.55;
  return local > switchAt && j < stopCount - 1 ? j + 1 : j;
}

/** Frame-rate independent exponential damping factor. */
export function dampFactor(lambda: number, dt: number) {
  return 1 - Math.exp(-lambda * dt);
}
