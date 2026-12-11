/**
 * Navigation to chapter anchors (#about, #experience…).
 * In the 3D city it scrolls the journey track so the camera travels to the
 * installation; on the plain fallback page it scrolls the section into view.
 */

import { chapters, stops } from "@/data/chapters";
import { journey } from "./journey-store";
import { getScrollController } from "./scroll-controller";

/** Fallback-page section that represents each chapter (for rail/nav jumps). */
const FALLBACK_TARGET: Record<string, string> = {
  entrance: "arrival",
  campus: "about",
  corporate: "experience",
  engineering: "experience",
  innovation: "projects",
  archive: "projects",
  technology: "projects",
  computing: "skills",
  observation: "contact",
};

/** Navigate to a chapter anchor (#about…) in whichever mode is active. */
export function goToAnchor(id: string) {
  const controller = getScrollController();
  if (!controller) return false;
  if (journey.view === "explore") {
    if (id === "main" || id === "arrival") {
      controller.scrollTo(0);
      document.querySelector<HTMLElement>('[data-installation="hero"]')?.focus({ preventScroll: true });
      return true;
    }
    const chapter = chapters.find((c) => c.anchor === id) ?? chapters.find((c) => c.id === id);
    const stopId = chapter?.installations[0].id ?? (stops.some((s) => s.id === id) ? id : null);
    const y = stopId ? controller.stopOffset(stopId) : null;
    if (y == null) return false;
    controller.scrollTo(y);
    document.querySelector<HTMLElement>(`[data-installation="${stopId}"]`)?.focus({ preventScroll: true });
    return true;
  }
  const chapter = chapters.find((c) => c.id === id);
  const target = document.getElementById(chapter ? FALLBACK_TARGET[chapter.id] : id);
  if (!target) return false;
  controller.scrollTo(target);
  if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
  target.focus({ preventScroll: true });
  return true;
}

