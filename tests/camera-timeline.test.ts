import { test } from "node:test";
import assert from "node:assert/strict";
import {
  activeStopFor,
  arriveIndices,
  buildKeyframes,
  scrollToStopFloat,
  stopFloatToParam,
  travelEase,
  type TimelineStop,
} from "../src/motion/camera-timeline.ts";
import { chapters, stops, travelLength } from "../src/data/chapters.ts";

// Synthetic timeline mirroring what the spatial layer produces: reading poses
// per installation plus road waypoints between them.
const timeline: TimelineStop[] = stops.map((s, i) => ({
  arrive: { position: [0, 6, -s.s], target: [s.side * 10, 6, -s.s - 10] },
  hold: { position: [0.5, 6, -s.s], target: [s.side * 10, 6, -s.s - 10] },
  via: i < stops.length - 1 ? [{ position: [0, 8, -s.s - 30], target: [0, 5, -s.s - 60] }] : [],
}));
const keyframes = buildKeyframes(timeline);
const holdEnds = timeline.map(() => 0.5);

test("keyframes: arrive + hold per stop, vias only between stops", () => {
  const vias = timeline.slice(0, -1).reduce((n, s) => n + (s.via?.length ?? 0), 0);
  assert.equal(keyframes.length, timeline.length * 2 + vias);
  arriveIndices(timeline).forEach((k, i) => {
    assert.equal(keyframes[k].kind, "arrive");
    assert.equal(keyframes[k].stop, i);
  });
});

test("param mapping starts at 0, ends at 1 and is monotonic (reverse = forward)", () => {
  const n = keyframes.length;
  assert.equal(stopFloatToParam(0, timeline, holdEnds, n), 0);
  assert.equal(stopFloatToParam(timeline.length, timeline, holdEnds, n), 1);
  let prev = -1;
  for (let f = 0; f <= timeline.length; f += 0.001) {
    const t = stopFloatToParam(f, timeline, holdEnds, n);
    assert.ok(t >= prev - 1e-9, `non-monotonic at ${f}`);
    prev = t;
  }
});

test("each installation's reading pose is reached exactly at its stop start", () => {
  const n = keyframes.length;
  arriveIndices(timeline).forEach((k, i) => {
    assert.ok(Math.abs(stopFloatToParam(i, timeline, holdEnds, n) - k / (n - 1)) < 1e-9);
  });
});

test("travel ease is continuous and bounded", () => {
  assert.equal(travelEase(0), 0);
  assert.equal(travelEase(1), 1);
  assert.ok(travelEase(0.5) > 0.49 && travelEase(0.5) < 0.51);
});

test("scroll → stopFloat handles contiguous stops and the final stop", () => {
  const metrics = [
    { start: 0, end: 1000 },
    { start: 1000, end: 2000 },
    { start: 2000, end: 3000 },
  ];
  assert.equal(scrollToStopFloat(500, metrics, 2500), 0.5);
  assert.equal(scrollToStopFloat(1000, metrics, 2500), 1);
  assert.equal(scrollToStopFloat(2500, metrics, 2500), 3);
});

test("active stop switches during travel, not at the boundary", () => {
  assert.equal(activeStopFor(0.4, [0.5, 0.5], 2), 0);
  assert.equal(activeStopFor(0.9, [0.5, 0.5], 2), 1);
});

test("spatial map: installations ordered along one road, unique ids, nine districts", () => {
  assert.equal(chapters.length, 9);
  const ids = stops.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length);
  for (let i = 1; i < stops.length; i++) assert.ok(stops[i].s > stops[i - 1].s, `${stops[i].id} must come after ${stops[i - 1].id}`);
  for (let i = 0; i < stops.length - 1; i++) assert.ok(travelLength(stops[i], stops[i + 1]) >= 60);
});

test("every portfolio section has a world anchor", () => {
  const kinds = new Set(stops.map((s) => s.kind));
  for (const k of ["hero", "about", "oasis", "metrics", "reliability", "earlier", "project", "supporting", "skills", "contact"]) {
    assert.ok(kinds.has(k as never), `missing installation for ${k}`);
  }
});
