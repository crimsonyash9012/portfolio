"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { chapters } from "@/data/chapters";
import { useJourney } from "@/hooks/useJourney";
import { journey } from "@/motion/journey-store";
import { goToAnchor } from "@/motion/navigation";
import styles from "./JourneyHud.module.scss";

/**
 * Transit-style journey indicator (bottom left) and chapter rail (right).
 * Progress text and line are written straight to the DOM from the GSAP
 * ticker; React only re-renders when the chapter changes.
 */
export function JourneyHud() {
  const chapterIndex = useJourney((s) => s.chapterIndex, 0);
  const view = useJourney((s) => s.view, "explore");
  const percentRef = useRef<HTMLSpanElement>(null);
  const lineRef = useRef<HTMLSpanElement>(null);
  const asideRef = useRef<HTMLElement>(null);
  const roseRef = useRef<HTMLSpanElement>(null);
  const chapter = chapters[chapterIndex];

  useEffect(() => {
    let last = -1;
    let lastHeading = NaN;
    const tick = () => {
      // Compass: the bronze tick points to world north as the camera turns.
      const heading = Math.round((journey.heading * 180) / Math.PI);
      if (heading !== lastHeading && roseRef.current) {
        lastHeading = heading;
        roseRef.current.style.transform = `rotate(${-heading}deg)`;
      }
      const pct = Math.round(journey.progress * 100);
      if (pct === last) return;
      last = pct;
      if (percentRef.current) percentRef.current.textContent = `${pct}%`;
      if (lineRef.current) lineRef.current.style.transform = `scaleX(${journey.progress})`;
      // The journey has ended: step aside for the closing footer.
      asideRef.current?.toggleAttribute("data-end", journey.progress > 0.97);
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, []);

  const go = (id: string) => goToAnchor(id);

  return (
    <>
      <aside ref={asideRef} className={styles.indicator} data-view={view} aria-label="Journey progress">
        <span className={styles.compass} aria-hidden="true">
          <span className={styles.rose} ref={roseRef} />N
        </span>
        <div className={styles.info}>
          <p className={styles.row}>
            <span className={styles.count}>
              <span className={styles.current}>{chapter.number}</span>
              <span className={styles.sep}>/</span>
              {String(chapters.length).padStart(2, "0")}
            </span>
            <span className={styles.value}>
              <span className="sr-only">Current location: </span>
              {chapter.location}
            </span>
            <span className={styles.pct}>
              <span className="sr-only">Progress </span>
              <span ref={percentRef}>0%</span>
            </span>
          </p>
          <span className={styles.track} aria-hidden="true">
            <span className={styles.line} ref={lineRef} />
          </span>
        </div>
      </aside>

      <nav className={styles.rail} aria-label="Chapters" data-view={view}>
        <ol>
          {chapters.map((c, i) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => go(c.id)}
                aria-current={i === chapterIndex ? "step" : undefined}
                className={styles.station}
              >
                <span className={styles.stationText}>
                  <span className={styles.stationNum}>{c.number}</span> {c.title}
                </span>
                <span className={styles.stationDot} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ol>
      </nav>
    </>
  );
}
