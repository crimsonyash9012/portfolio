import { journey, persistPrefs, setJourney } from "@/motion/journey-store";

export function toggleMotion() {
  setJourney({ motion: journey.motion === "on" ? "off" : "on" });
  persistPrefs();
}

/** Switch between Explore City (3D) and Quick View (conventional layout). */
export function toggleView() {
  if (!journey.webgl && journey.view === "quick") return;
  setJourney({ view: journey.view === "explore" ? "quick" : "explore", notice: null });
  persistPrefs();
  window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
}
