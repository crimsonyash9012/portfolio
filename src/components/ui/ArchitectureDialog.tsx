"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { FeaturedProject } from "@/data/projects";
import { getScrollController } from "@/motion/scroll-controller";
import { PipelineDiagram } from "./PipelineDiagram";
import { ActionLink } from "./ActionLink";
import actionStyles from "./ActionLink.module.scss";
import styles from "./ArchitectureDialog.module.scss";

/**
 * "Explore Architecture" panel. Uses the native <dialog> (focus trap, Esc,
 * inert background) with a Framer Motion entrance/exit.
 */
export function ArchitectureDialog({ project }: { project: FeaturedProject }) {
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const sections = project.caseStudy.filter((s) => /architecture|decisions|results|trade/i.test(s.heading));

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      getScrollController()?.lock(true);
    }
  }, [open]);

  const close = () => setOpen(false);

  return (
    <>
      <button ref={triggerRef} type="button" className={`${actionStyles.action} ${actionStyles.line}`} onClick={() => setOpen(true)} aria-haspopup="dialog">
        <span className={actionStyles.label}>Explore architecture</span>
        <span className={actionStyles.arrow} aria-hidden="true">
          ⌗
        </span>
      </button>
      <dialog
        ref={dialogRef}
        className={styles.dialog}
        aria-labelledby={`${project.slug}-arch-title`}
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
        onClick={(e) => {
          if (e.target === dialogRef.current) close();
        }}
        data-lenis-prevent
      >
        <AnimatePresence
          onExitComplete={() => {
            dialogRef.current?.close();
            getScrollController()?.lock(false);
            triggerRef.current?.focus();
          }}
        >
          {open ? (
            <motion.div
              className={styles.sheet}
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 16 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            >
              <header className={styles.head}>
                <p className="micro">
                  {project.index} · {project.landmark}
                </p>
                <button type="button" className={styles.close} onClick={close}>
                  Close <span aria-hidden="true">×</span>
                </button>
              </header>
              <h2 id={`${project.slug}-arch-title`} className={styles.title}>
                {project.title} — architecture
              </h2>
              <PipelineDiagram steps={project.pipeline} title="System flow" />
              <div className={styles.cols}>
                {sections.map((s) => (
                  <section key={s.heading}>
                    <h3 className={styles.h3}>{s.heading}</h3>
                    {s.body.map((p, i) => (
                      <p key={i} className={styles.p}>
                        {p}
                      </p>
                    ))}
                  </section>
                ))}
              </div>
              <div className={styles.actions}>
                <ActionLink href={`/projects/${project.slug}`} variant="primary">
                  Full case study
                </ActionLink>
                <ActionLink href={project.repo}>View GitHub</ActionLink>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </dialog>
    </>
  );
}
