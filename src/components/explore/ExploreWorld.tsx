"use client";

/**
 * Explore City — the spatial experience.
 *
 *  - A fresh <canvas> is created on every mount (React Strict Mode mounts
 *    twice in development; reusing a canvas whose context was released is
 *    what broke v1).
 *  - Installations are React portals into container elements that the
 *    SceneManager's CSS3D layer positions in world space. The HTML stays
 *    semantic, focusable and interactive.
 *  - The document contains only an invisible track: one spacer per
 *    installation (reading interval + travel). Scrolling it moves the camera.
 */

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import gsap from "gsap";
import { stops, travelLength, chapters } from "@/data/chapters";
import { SceneManager } from "@/experience/SceneManager";
import { SpatialLayer } from "@/experience/spatial/SpatialLayer";
import { journey, setJourney, subscribe } from "@/motion/journey-store";
import { getScrollController } from "@/motion/scroll-controller";
import { Installation } from "./Installation";
import styles from "./ExploreWorld.module.scss";

function createContainer(id: string, label: string) {
  const el = document.createElement("section");
  el.className = styles.installation;
  el.dataset.installation = id;
  el.setAttribute("aria-label", label);
  el.tabIndex = -1;
  return el;
}

/** First installation of each chapter carries that chapter's anchor. */
const anchorFor = new Map(chapters.filter((c) => c.anchor).map((c) => [c.installations[0].id, c.anchor!]));

export default function ExploreWorld() {
  const stageRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [containers] = useState(() => new Map(stops.map((s) => [s.id, createContainer(s.id, s.label)])));
  const [widths, setWidths] = useState(() => new Map(stops.map((s) => [s.id, SpatialLayer.cssWidth(s)])));

  useEffect(() => {
    const stage = stageRef.current!;
    const layer = layerRef.current!;
    const canvas = document.createElement("canvas");
    canvas.className = styles.canvas;
    canvas.setAttribute("aria-hidden", "true");
    stage.prepend(canvas);

    let world: SceneManager | null = null;
    try {
      world = new SceneManager(canvas, layer, {
        onProgress: (loaded, total, label) => setJourney({ loading: { loaded, total, label, done: loaded >= total } }),
        onReady: () => {
          setJourney({ worldReady: true });
          stage.dataset.ready = "true";
        },
        onCut: () => {
          stage.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 360, easing: "ease-out" });
        },
        onContextLost: () => setJourney({ view: "fallback", notice: "The 3D view lost its graphics context, so a plain page is shown." }),
      });
    } catch (err) {
      console.error("[explore] WebGL renderer could not be created", err);
      setJourney({ view: "fallback", webgl: false, notice: "This browser could not start WebGL, so a plain page is shown." });
      canvas.remove();
      return;
    }
    const w = world;
    w.build(containers).catch((err) => {
      console.error("[explore] world build failed", err);
      setJourney({ view: "fallback", notice: "The 3D city failed to load, so a plain page is shown." });
    });

    const tick = (_t: number, deltaMs: number) => w.frame(Math.min(deltaMs / 1000, 0.1));
    gsap.ticker.add(tick);

    // Re-measure boards and rebuild the camera route when content or viewport changes.
    let pending = 0;
    const relayout = () => {
      cancelAnimationFrame(pending);
      pending = requestAnimationFrame(() => w.relayout());
    };
    const onResize = () => {
      w.resize();
      setWidths(new Map(stops.map((s) => [s.id, SpatialLayer.cssWidth(s)])));
      relayout();
    };
    window.addEventListener("resize", onResize);
    const ro = new ResizeObserver(relayout);
    containers.forEach((el) => ro.observe(el));
    void document.fonts?.ready.then(relayout);

    // Keyboard: focusing content inside a distant installation travels there.
    const onFocus = (e: FocusEvent) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>("[data-installation]");
      if (!el) return;
      const y = getScrollController()?.stopOffset(el.dataset.installation!);
      if (y != null && Math.abs(window.scrollY - y) > window.innerHeight * 0.4) getScrollController()?.scrollTo(y);
    };
    layer.addEventListener("focusin", onFocus);

    // Arrival moment: a short masked reveal when an installation becomes active.
    let lastActive = -1;
    const unsubscribe = subscribe(() => {
      if (journey.activeStop === lastActive) return;
      lastActive = journey.activeStop;
      const el = containers.get(stops[journey.activeStop]?.id ?? "");
      if (!el || journey.motion === "off") return;
      const units = el.querySelectorAll(".split-unit");
      if (units.length) gsap.fromTo(units, { yPercent: 110 }, { yPercent: 0, duration: 0.9, ease: "expo.out", stagger: 0.035, overwrite: true });
      el.querySelectorAll<HTMLElement>('[data-reveal="count"]').forEach((c) => {
        const to = Number(c.dataset.countTo);
        const proxy = { v: Number(c.dataset.countFrom ?? 0) };
        gsap.to(proxy, { v: to, duration: 1.4, ease: "power3.out", onUpdate: () => (c.textContent = proxy.v.toFixed(0)) });
      });
    });

    // Verification hooks used by automated visual checks.
    (window as Window & { __world?: unknown }).__world = { inspect: () => w.inspect() };

    // The scroll track.
    const controller = getScrollController();
    const track = [...trackRef.current!.querySelectorAll<HTMLElement>("[data-track-stop]")];
    controller?.setTrack(track);

    return () => {
      unsubscribe();
      gsap.ticker.remove(tick);
      window.removeEventListener("resize", onResize);
      ro.disconnect();
      layer.removeEventListener("focusin", onFocus);
      cancelAnimationFrame(pending);
      controller?.setTrack([]);
      w.dispose();
      canvas.remove();
      delete (window as Window & { __world?: unknown }).__world;
      setJourney({ worldReady: false });
    };
  }, [containers]);

  return (
    <>
      <div ref={stageRef} className={styles.stage}>
        <div ref={layerRef} className={styles.layer} />
      </div>
      <div ref={trackRef} className={styles.track} aria-hidden="true">
        {stops.map((s, i) => {
          const reading = s.reading ?? 70;
          const travel = travelLength(s, stops[i + 1]);
          const total = reading + (i === stops.length - 1 ? 40 : travel);
          return (
            <div
              key={s.id}
              data-track-stop={s.id}
              data-anchor={anchorFor.get(s.id)}
              data-hold={(reading / total).toFixed(3)}
              style={{ height: `${total}vh` }}
            />
          );
        })}
      </div>
      {stops.map((s) => createPortal(<Installation stop={s} width={widths.get(s.id) ?? s.width} />, containers.get(s.id)!, s.id))}
    </>
  );
}
