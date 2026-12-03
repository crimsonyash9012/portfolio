"use client";

import { useEffect, useId, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { chapters } from "@/data/chapters";
import { profile } from "@/data/profile";
import { useJourney } from "@/hooks/useJourney";
import { getScrollController } from "@/motion/scroll-controller";
import { toggleMotion, toggleView } from "./prefs";
import styles from "./Masthead.module.scss";

const navItems = chapters
  .map((c, index) => ({ index, anchor: c.anchor ?? c.id, label: c.navLabel }))
  .filter((c): c is { index: number; anchor: string; label: string } => !!c.label);

/** The nav item covering a chapter: the last nav chapter at or before it. */
function activeNav(chapterIndex: number) {
  let active = -1;
  for (const item of navItems) if (item.index <= chapterIndex) active = item.index;
  return active;
}

export function Masthead() {
  const chapterIndex = useJourney((s) => s.chapterIndex, 0);
  const motionPref = useJourney((s) => s.motion, "on");
  const view = useJourney((s) => s.view, "explore");
  const webgl = useJourney((s) => s.webgl, true);
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const active = activeNav(chapterIndex);

  useEffect(() => {
    getScrollController()?.lock(open);
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const toggles = (
    <>
      <button type="button" className={styles.toggle} onClick={toggleMotion} aria-pressed={motionPref === "off"}>
        <span className={styles.toggleDot} data-on={motionPref === "on"} aria-hidden="true" />
        Motion {motionPref === "on" ? "on" : "off"}
      </button>
      {webgl ? (
        <button type="button" className={styles.toggle} onClick={toggleView} aria-pressed={view === "quick"}>
          {view === "explore" ? "Quick view" : "Explore city"}
        </button>
      ) : null}
    </>
  );

  return (
    <header className={styles.masthead}>
      <a href="#arrival" className={styles.brand} aria-label={`${profile.name}, back to the beginning`}>
        <span className={styles.mono}>{profile.monogram}</span>
        <span className={styles.brandName}>{profile.name}</span>
      </a>

      <nav className={styles.nav} aria-label="Primary">
        <ul>
          {navItems.map((item) => (
            <li key={item.anchor}>
              <a href={`#${item.anchor}`} aria-current={active === item.index ? "location" : undefined} className={styles.link}>
                {item.label}
                {active === item.index ? <motion.span layoutId="nav-active" className={styles.activeBar} /> : null}
              </a>
            </li>
          ))}
          <li>
            <a href={profile.resume} download className={`${styles.link} ${styles.resume}`}>
              Resume <span aria-hidden="true">↓</span>
            </a>
          </li>
        </ul>
      </nav>

      <div className={styles.prefs}>{toggles}</div>

      <button
        type="button"
        className={styles.menuButton}
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? "Close" : "Menu"}
      </button>

      <AnimatePresence>
        {open ? (
          <motion.div
            id={menuId}
            className={styles.sheet}
            initial={{ clipPath: "inset(0 0 100% 0)" }}
            animate={{ clipPath: "inset(0 0 0% 0)" }}
            exit={{ clipPath: "inset(0 0 100% 0)" }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            data-lenis-prevent
          >
            <nav aria-label="Mobile">
              <ol>
                {chapters.map((c, i) => (
                  <motion.li
                    key={c.id}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.12 + i * 0.04, duration: 0.4 }}
                  >
                    <a href={`#${c.anchor ?? c.id}`} onClick={() => setOpen(false)}>
                      <span className={styles.sheetNum}>{c.number}</span>
                      {c.navLabel ?? c.title}
                    </a>
                  </motion.li>
                ))}
              </ol>
            </nav>
            <div className={styles.sheetFoot}>
              <a href={profile.resume} download className={styles.toggle}>
                Download resume
              </a>
              {toggles}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </header>
  );
}
