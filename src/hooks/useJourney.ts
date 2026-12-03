"use client";

import { useSyncExternalStore } from "react";
import { journey, subscribe, type JourneyState } from "@/motion/journey-store";

/**
 * Subscribe to a *discrete* journey value (chapter, motion, view...).
 * The selector must return a primitive so React can compare snapshots.
 * Per-frame values (scroll, progress) should be read directly from
 * `journey` inside a ticker instead.
 */
export function useJourney<T extends string | number | boolean | null>(selector: (s: JourneyState) => T, server: T): T {
  return useSyncExternalStore(
    subscribe,
    () => selector(journey),
    () => server,
  );
}
