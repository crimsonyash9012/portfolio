/**
 * The journey store: one mutable object read every frame by the 3D world and
 * HUD (no React state per frame), plus a tiny pub/sub for the few discrete
 * values React needs (active chapter, motion, music, view mode).
 *
 * The browser's native scroll position (driven by Locomotive/Lenis when
 * smooth scrolling is on) is the single authoritative source of progress.
 */

/** Follows the system "reduce motion" setting. */
export type MotionPref = "on" | "off";
export type MusicPref = "on" | "off";
/**
 * explore: the spatial 3D city. fallback: the plain server-rendered page,
 * shown only when the city cannot run (no WebGL, lost context, failed load).
 */
export type ViewMode = "explore" | "fallback";

export type JourneyState = {
  scroll: number;
  limit: number;
  progress: number;
  velocity: number;
  stopFloat: number;
  activeStop: number;
  chapterIndex: number;
  motion: MotionPref;
  /** Whether the visitor wants the background music (persisted). */
  music: MusicPref;
  /** Whether the music is actually audible right now. */
  musicPlaying: boolean;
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
  music: "on",
  musicPlaying: false,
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

export const STORAGE_KEY = "ykg:prefs:v3";

export function persistPrefs() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ music: journey.music }));
  } catch {
    /* storage unavailable */
  }
}

/** The saved music choice (default on: it starts at the first click or key press). */
export function savedMusicPref(): MusicPref {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}").music === "off" ? "off" : "on";
  } catch {
    return "on";
  }
}

/**
 * Inline script (runs before paint): motion follows the system setting; the
 * 3D city runs wherever WebGL 2 does, otherwise the plain page is shown.
 */
export const prefsBootScript = `(function(){var d=document.documentElement;try{d.dataset.motion=window.matchMedia("(prefers-reduced-motion: reduce)").matches?"off":"on";d.dataset.view=window.WebGL2RenderingContext?"explore":"fallback";}catch(e){d.dataset.view="fallback";}})();`;

/** Per-frame value read by the 3D core; no React re-render needed. */
export function setHoveredModule(id: string | null) {
  journey.hoveredModule = id;
}
