"use client";

import type { SkillModule } from "@/data/skills";
import { setHoveredModule } from "@/motion/journey-store";
import styles from "./SkillModules.module.scss";

/** Capability modules; hovering one lights its pod in the 3D computing core. */
export function SkillModules({ modules }: { modules: SkillModule[] }) {
  const set = setHoveredModule;
  return (
    <ul className={styles.grid}>
      {modules.map((m) => (
        <li
          key={m.id}
          className={styles.module}
          onPointerEnter={() => set(m.id)}
          onPointerLeave={() => set(null)}
          data-reveal="fade"
        >
          <div className={styles.head}>
            <span className={styles.code}>{m.code}</span>
            <span className={styles.port} aria-hidden="true" />
          </div>
          <h3 className={styles.title}>{m.title}</h3>
          <ul className={styles.items}>
            {m.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}
