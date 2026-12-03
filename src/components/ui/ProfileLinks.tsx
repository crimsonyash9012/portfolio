"use client";

import { motion } from "framer-motion";
import type { ProfileLink } from "@/data/profile";
import styles from "./ProfileLinks.module.scss";

/** Large editorial profile rows with a sweeping rule and travelling arrow. */
export function ProfileLinks({ links, email }: { links: ProfileLink[]; email: string }) {
  const rows = [
    ...links,
    { id: "email", label: "Email", handle: email, href: `mailto:${email}` } as ProfileLink,
  ];
  return (
    <ul className={styles.list}>
      {rows.map((l, i) => {
        const external = l.href.startsWith("http");
        return (
          <li key={l.id}>
            <motion.a
              href={l.href}
              className={styles.row}
              target={external ? "_blank" : undefined}
              rel={external ? "noopener noreferrer" : undefined}
              initial="rest"
              whileHover="hover"
              whileFocus="hover"
              animate="rest"
            >
              <span className={styles.index}>{String(i + 1).padStart(2, "0")}</span>
              <span className={styles.label}>{l.label}</span>
              <span className={styles.handle}>
                {l.handle}
                {l.note ? <b className={styles.note}>{l.note}</b> : null}
              </span>
              <motion.span
                className={styles.arrow}
                aria-hidden="true"
                variants={{ rest: { x: 0, y: 0 }, hover: { x: 4, y: -4 } }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              >
                {external ? "↗" : "→"}
              </motion.span>
              <motion.span
                className={styles.sweep}
                aria-hidden="true"
                variants={{ rest: { scaleX: 0 }, hover: { scaleX: 1 } }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              />
              {external ? <span className="sr-only"> (opens in a new tab)</span> : null}
            </motion.a>
          </li>
        );
      })}
    </ul>
  );
}
