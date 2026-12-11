"use client";

import { useEffect, useRef, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ScrollController, setScrollController } from "@/motion/scroll-controller";
import { goToAnchor } from "@/motion/navigation";
import { initReveals } from "@/motion/text-reveal";
import { journey, setJourney, subscribe, type MotionPref } from "@/motion/journey-store";
import { initMusic } from "@/audio/music";
import { useJourney } from "@/hooks/useJourney";
import { Masthead } from "@/components/navigation/Masthead";
import { JourneyHud } from "@/components/navigation/JourneyHud";
import { Loader } from "@/components/ui/Loader";
import styles from "./JourneyShell.module.scss";

const ExploreWorld = dynamic(() => import("@/components/explore/ExploreWorld"), { ssr: false });

/**
 * Client shell. The persistent 3D city carries the portfolio as
 * installations. The server-rendered sections stay in the document (for
 * crawlers) and are shown only as a plain fallback when the city cannot run.
 * Only one is in the accessibility tree at a time.
 */
export function JourneyShell({ children }: { children: ReactNode }) {
  const mainRef = useRef<HTMLElement>(null);
  const view = useJourney((s) => s.view, "explore");
  const notice = useJourney((s) => s.notice, null);

  useEffect(() => {
    const root = document.documentElement;
    const motion = (root.dataset.motion as MotionPref) ?? "on";
    const webgl = typeof window.WebGL2RenderingContext !== "undefined";
    setJourney({
      motion,
      view: webgl ? "explore" : "fallback",
      webgl,
      notice: webgl ? null : "This browser does not support WebGL 2, so the 3D city cannot be shown.",
    });
    const stopMusic = initMusic();

    const controller = new ScrollController();
    setScrollController(controller);
    void controller.init(motion === "on");
    controller.setFallbackSections([...document.querySelectorAll<HTMLElement>("[data-fallback-chapter]")]);

    let revert = initReveals(mainRef.current!, { motion: motion === "on" });
    let lastMotion = motion;
    let lastView = journey.view;
    root.dataset.view = journey.view;

    const unsubscribe = subscribe(() => {
      if (journey.motion !== lastMotion) {
        lastMotion = journey.motion;
        root.dataset.motion = journey.motion;
        revert();
        revert = initReveals(mainRef.current!, { motion: journey.motion === "on" });
        if (journey.motion === "on") void controller.enableSmooth();
        else controller.disableSmooth();
      }
      if (journey.view !== lastView) {
        lastView = journey.view;
        root.dataset.view = journey.view;
        requestAnimationFrame(() => ScrollTrigger.refresh());
      }
    });

    // Motion follows the system "reduce motion" setting.
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onMq = () => setJourney({ motion: mq.matches ? "off" : "on" });
    mq.addEventListener("change", onMq);

    // In-page anchors travel through the scroll controller (camera in Explore).
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]');
      if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey) return;
      const id = a.getAttribute("href")!.slice(1);
      if (!id) return;
      if (goToAnchor(id)) {
        e.preventDefault();
        history.replaceState(null, "", `#${id}`);
      }
    };
    document.addEventListener("click", onClick);

    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      journey.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      journey.pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", onPointer, { passive: true });

    const hash = location.hash.slice(1);
    const deepLink = hash ? window.setTimeout(() => goToAnchor(hash), 900) : 0;
    void document.fonts?.ready.then(() => ScrollTrigger.refresh());

    return () => {
      unsubscribe();
      stopMusic();
      revert();
      window.clearTimeout(deepLink);
      mq.removeEventListener("change", onMq);
      document.removeEventListener("click", onClick);
      window.removeEventListener("pointermove", onPointer);
      controller.destroy();
      setScrollController(null);
    };
  }, []);

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Masthead />
      <JourneyHud />
      {notice ? (
        <p className={styles.notice} role="status">
          {notice}
        </p>
      ) : null}
      {view === "explore" ? (
        <>
          <ExploreWorld />
          <Loader />
        </>
      ) : null}
      <main id="main" ref={mainRef} tabIndex={-1} className={styles.main}>
        {children}
      </main>
    </>
  );
}
