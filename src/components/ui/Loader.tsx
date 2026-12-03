"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useJourney } from "@/hooks/useJourney";
import styles from "./Loader.module.scss";

const PHASES = ["Initializing world", "Loading architecture", "Preparing environment", "Entering the world"];

/**
 * System-initialisation readout driven by the real LoadingManager progress.
 * It never blocks content: the hero is readable underneath from first paint.
 */
export function Loader() {
  const loaded = useJourney((s) => s.loading.loaded, 0);
  const total = useJourney((s) => s.loading.total, 1);
  const label = useJourney((s) => s.loading.label, PHASES[0]);
  const done = useJourney((s) => s.loading.done, false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => setHidden(true), 700);
    return () => clearTimeout(t);
  }, [done]);

  const ratio = total > 0 ? loaded / total : 0;
  const phaseIndex = /^initializing/i.test(label)
    ? 0
    : /^(loading|raising)/i.test(label)
      ? 1
      : /^preparing/i.test(label)
        ? 2
        : 3;
  const current = done ? PHASES.length - 1 : phaseIndex;

  return (
    <AnimatePresence>
      {!hidden ? (
        <motion.div
          className={styles.loader}
          role="status"
          aria-live="polite"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, y: 8 }}
          transition={{ duration: 0.4 }}
        >
          <ol className={styles.log}>
            {PHASES.map((p, i) => (
              <li key={p} data-state={i < current ? "done" : i === current ? "active" : "pending"}>
                <span className={styles.mark} aria-hidden="true">
                  {i < current ? "■" : i === current ? "▸" : "·"}
                </span>
                {p}
              </li>
            ))}
          </ol>
          <div className={styles.meter}>
            <span className={styles.count}>
              {String(loaded).padStart(2, "0")} / {String(total).padStart(2, "0")}
            </span>
            <span className={styles.bar} aria-hidden="true">
              <span style={{ transform: `scaleX(${ratio})` }} />
            </span>
          </div>
          <span className="sr-only">{done ? "World loaded" : `${label}, ${loaded} of ${total} items`}</span>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
