/**
 * Background music: one looping lo-fi track with gentle fades.
 *
 *  - The file is served from /audio/lofi.mp3, or from object storage (for
 *    example a Cloudflare R2 public bucket) when NEXT_PUBLIC_MUSIC_URL is set.
 *    Nothing is downloaded until the music first plays.
 *  - Music is on by default. Playback is attempted as soon as the page loads;
 *    browsers that block autoplay let it start at the visitor's first click,
 *    tap or key press instead. Turning it off is remembered.
 *  - It pauses while the tab is hidden and resumes when it comes back.
 *  - The masthead button shows the visitor's choice (`music`): "on" until they
 *    turn it off, even while the browser is still waiting for a first gesture.
 */

import { journey, persistPrefs, savedMusicPref, setJourney } from "@/motion/journey-store";

const SRC = process.env.NEXT_PUBLIC_MUSIC_URL || "/audio/lofi.mp3";
const VOLUME = 0.32;
const FADE_IN = 1.8;
const FADE_OUT = 0.6;
/** Elements carrying this attribute toggle the music themselves. */
export const MUSIC_TOGGLE_ATTR = "data-music-toggle";

let audio: HTMLAudioElement | null = null;
let fadeFrame = 0;
let hiddenPause = false;
let started = false;

function element() {
  if (!audio) {
    audio = new Audio();
    audio.src = SRC;
    audio.loop = true;
    audio.preload = "auto";
    // No crossOrigin: plain playback from another origin (R2) needs no CORS.
    audio.volume = 0;
  }
  return audio;
}

function fadeTo(target: number, seconds: number, done?: () => void) {
  const a = element();
  cancelAnimationFrame(fadeFrame);
  const from = a.volume;
  const start = performance.now();
  const step = (now: number) => {
    const t = Math.min((now - start) / (seconds * 1000), 1);
    a.volume = from + (target - from) * (t * t * (3 - 2 * t));
    if (t < 1) fadeFrame = requestAnimationFrame(step);
    else done?.();
  };
  fadeFrame = requestAnimationFrame(step);
}

async function play() {
  const a = element();
  try {
    await a.play();
    started = true;
    setJourney({ musicPlaying: true });
    fadeTo(VOLUME, FADE_IN);
    return true;
  } catch {
    // Blocked until the visitor interacts (or the file failed): stay silent.
    setJourney({ musicPlaying: false });
    return false;
  }
}

function pause() {
  if (!audio) return;
  setJourney({ musicPlaying: false });
  fadeTo(0, FADE_OUT, () => audio?.pause());
}

/** The masthead button: on ⇄ off, remembered for the next visit. */
export function toggleMusic() {
  if (journey.music === "on") {
    setJourney({ music: "off" });
    pause();
  } else {
    setJourney({ music: "on" });
    void play();
  }
  persistPrefs();
}

/** Wire up the music for this page; returns a cleanup function. */
export function initMusic() {
  setJourney({ music: savedMusicPref(), musicPlaying: false });

  const onGesture = (e: Event) => {
    if (started || journey.music !== "on") return;
    // The music button handles its own click.
    if ((e.target as Element | null)?.closest?.(`[${MUSIC_TOGGLE_ATTR}]`)) return;
    void play();
  };
  const gestures = ["pointerdown", "keydown", "touchend"] as const;
  gestures.forEach((g) => window.addEventListener(g, onGesture, { capture: true, passive: true }));

  const onVisibility = () => {
    if (!audio) return;
    if (document.hidden && journey.musicPlaying) {
      hiddenPause = true;
      audio.pause();
    } else if (!document.hidden && hiddenPause) {
      hiddenPause = false;
      if (journey.music === "on") void audio.play().catch(() => setJourney({ musicPlaying: false }));
    }
  };
  document.addEventListener("visibilitychange", onVisibility);

  // On by default: try right away. If the browser blocks autoplay this fails
  // quietly and the first gesture above starts it.
  if (journey.music === "on" && !document.hidden) void play();

  return () => {
    gestures.forEach((g) => window.removeEventListener(g, onGesture, { capture: true }));
    document.removeEventListener("visibilitychange", onVisibility);
    cancelAnimationFrame(fadeFrame);
    audio?.pause();
    audio = null;
    started = false;
    hiddenPause = false;
  };
}
