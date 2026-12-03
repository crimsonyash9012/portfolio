/**
 * The journey store: one mutable object read every frame by the 3D world and
 * HUD (no React state per frame), plus a tiny pub/sub for the few discrete
 * values React needs (active chapter, motion preference, view mode).
 *
 * The browser's native scroll position (driven by Locomotive/Lenis when
 * smooth scrolling is on) is the single authoritative source of progress.
 */

export type MotionPref = "on" | "off";
/** explore: spatial 3D city · quick: conventional accessible layout. */
export type ViewMode = "explore" | "quick";

export type JourneyState = {
  scroll: number;
  limit: number;
  progress: number;
  velocity: number;
  stopFloat: number;
  activeStop: number;
  chapterIndex: number;
  motion: MotionPref;
  view: ViewMode;
  webgl: boolean;
  worldReady: boolean;
  hoveredModule: string | null;
  /** Camera bearing (radians, clockwise from world north, −Z); read by the HUD compass. */
  heading: number;
  pointer: { x: number; y: number };
  holdEnds: number[];
  loading: { loaded: number; total: number; label: string; done: boolean };
  /** Visible explanation when the 3D city cannot be shown. */
  notice: string | null;
};

type Listener = () => void;

const listeners = new Set<Listener>();

export const journey: JourneyState = {
  scroll: 0,
  limit: 1,
  progress: 0,
  velocity: 0,
  stopFloat: 0,
  activeStop: 0,
  chapterIndex: 0,
  motion: "on",
  view: "explore",
  webgl: true,
  worldReady: false,
  hoveredModule: null,
  heading: 0,
  pointer: { x: 0, y: 0 },
  holdEnds: [],
  loading: { loaded: 0, total: 1, label: "Initializing world", done: false },
  notice: null,
};

let version = 0;

/** Notify React subscribers that a discrete value changed. */
export function emit() {
  version++;
  listeners.forEach((l) => l());
}

export function subscribe(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getVersion() {
  return version;
}

export function setJourney(patch: Partial<JourneyState>) {
  Object.assign(journey, patch);
  emit();
}

export const STORAGE_KEY = "ykg:prefs:v2";

export function persistPrefs() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ motion: journey.motion, view: journey.view }));
  } catch {
    /* storage unavailable */
  }
}

/** Inline script (runs before paint) that applies saved/system preferences. */
export const prefsBootScript = `(function(){var d=document.documentElement;try{var p=JSON.parse(localStorage.getItem("${STORAGE_KEY}")||"{}");var r=window.matchMedia("(prefers-reduced-motion: reduce)").matches;d.dataset.motion=p.motion||(r?"off":"on");var gl=!!window.WebGL2RenderingContext;d.dataset.view=gl?(p.view==="quick"?"quick":"explore"):"quick";}catch(e){d.dataset.view="quick";}})();`;

/** Per-frame value read by the 3D core; no React re-render needed. */
export function setHoveredModule(id: string | null) {
  journey.hoveredModule = id;
}
