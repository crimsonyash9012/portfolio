/**
 * Scroll controller — the single authority for journey progress.
 *
 *  - Locomotive Scroll v5 (Lenis) smooths wheel input and moves the *native*
 *    document scroll, so ScrollTrigger needs no scrollerProxy; it is updated
 *    from Lenis' scroll event, and Locomotive renders on the shared GSAP ticker.
 *  - Explore City: the document holds an invisible track of spacer elements,
 *    one per installation (`data-track-stop`, `data-hold` = reading fraction).
 *    Scroll → stopFloat drives the camera; nothing visible scrolls.
 *  - Fallback page (no 3D): ordinary sections; the active chapter follows
 *    the section in view (`data-fallback-chapter`).
 */

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type LocomotiveScroll from "locomotive-scroll";
import { activeStopFor, scrollToStopFloat, type StopMetric } from "./camera-timeline";
import { emit, journey } from "./journey-store";
import { stops } from "@/data/chapters";

gsap.registerPlugin(ScrollTrigger);

export class ScrollController {
  private loco: LocomotiveScroll | null = null;
  private metrics: StopMetric[] = [];
  private trackEls: HTMLElement[] = [];
  private fallbackEls: HTMLElement[] = [];
  private lastScroll = -1;
  private destroyed = false;
  private readonly onRefresh = () => this.measure();
  private readonly onTick = (_t: number, deltaMs: number) => this.tick(deltaMs);

  async init(smooth: boolean) {
    ScrollTrigger.addEventListener("refresh", this.onRefresh);
    gsap.ticker.lagSmoothing(0);
    gsap.ticker.add(this.onTick);
    if (smooth) await this.enableSmooth();
    this.measure();
  }

  /** Explore mode: the invisible track that maps scroll to the journey. */
  setTrack(els: HTMLElement[]) {
    this.trackEls = els;
    this.measure();
    ScrollTrigger.refresh();
  }

  /** Fallback page: sections whose visibility sets the active chapter. */
  setFallbackSections(els: HTMLElement[]) {
    this.fallbackEls = els;
  }

  async enableSmooth() {
    if (this.loco || this.destroyed) return;
    const { default: Locomotive } = await import("locomotive-scroll");
    if (this.destroyed) return;
    this.loco = new Locomotive({
      lenisOptions: { lerp: 0.09, wheelMultiplier: 0.85, smoothWheel: true, syncTouch: false },
      scrollCallback: () => ScrollTrigger.update(),
      // Lenis runs first each tick so the camera reads this frame's scroll.
      initCustomTicker: (render) => gsap.ticker.add(render, false, true),
      destroyCustomTicker: (render) => gsap.ticker.remove(render),
    });
  }

  disableSmooth() {
    this.loco?.destroy();
    this.loco = null;
    document.documentElement.classList.remove("lenis", "lenis-smooth", "lenis-stopped");
  }

  lock(locked: boolean) {
    if (!this.loco) return;
    if (locked) this.loco.stop();
    else this.loco.start();
  }

  /** Scroll to an element or offset; long journeys travel briskly. */
  scrollTo(target: HTMLElement | number, opts: { immediate?: boolean } = {}) {
    const y = typeof target === "number" ? target : target.getBoundingClientRect().top + window.scrollY;
    const distance = Math.abs(y - window.scrollY);
    const immediate = opts.immediate || journey.motion === "off";
    if (this.loco && !immediate) {
      const duration = Math.min(3.2, 1 + (distance / window.innerHeight) * 0.09);
      this.loco.scrollTo(y, { duration, easing: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2) });
    } else {
      window.scrollTo({ top: y, behavior: "instant" as ScrollBehavior });
    }
  }

  /** Scroll position where an installation's reading interval begins. */
  stopOffset(id: string) {
    const i = stops.findIndex((s) => s.id === id);
    return i >= 0 && this.metrics[i] ? this.metrics[i].start + 2 : null;
  }

  measure() {
    const scrollY = window.scrollY;
    this.metrics = this.trackEls.map((el) => {
      const r = el.getBoundingClientRect();
      return { start: r.top + scrollY, end: r.top + scrollY + r.height };
    });
    journey.holdEnds = this.trackEls.map((el) => Number(el.dataset.hold ?? 0.5));
    journey.limit = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    this.tick(16, true);
  }

  private tick(deltaMs: number, force = false) {
    const scroll = window.scrollY;
    if (!force && scroll === this.lastScroll) {
      journey.velocity = 0;
      return;
    }
    journey.velocity = (scroll - this.lastScroll) / (Math.max(deltaMs, 1) / 1000);
    this.lastScroll = scroll;
    journey.scroll = scroll;
    journey.progress = Math.min(1, Math.max(0, scroll / journey.limit));

    let chapterIndex = journey.chapterIndex;
    let activeStop = journey.activeStop;
    if (journey.view === "explore" && this.metrics.length) {
      journey.stopFloat = scrollToStopFloat(scroll, this.metrics, journey.limit);
      activeStop = activeStopFor(journey.stopFloat, journey.holdEnds, stops.length);
      chapterIndex = stops[activeStop]?.chapterIndex ?? 0;
    } else if (this.fallbackEls.length) {
      const line = window.innerHeight * 0.4;
      chapterIndex = 0;
      for (const el of this.fallbackEls) {
        if (el.getBoundingClientRect().top <= line) chapterIndex = Number(el.dataset.fallbackChapter ?? 0);
      }
    }
    if (activeStop !== journey.activeStop || chapterIndex !== journey.chapterIndex) {
      journey.activeStop = activeStop;
      journey.chapterIndex = chapterIndex;
      emit();
    }
  }

  destroy() {
    this.destroyed = true;
    gsap.ticker.remove(this.onTick);
    ScrollTrigger.removeEventListener("refresh", this.onRefresh);
    this.disableSmooth();
  }
}

let instance: ScrollController | null = null;

export function getScrollController() {
  return instance;
}

export function setScrollController(c: ScrollController | null) {
  instance = c;
}
