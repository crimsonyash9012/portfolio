import type { CSSProperties, ReactNode } from "react";
import styles from "./Stop.module.scss";

type Props = {
  id: string;
  /** Pin the panel (CSS sticky) while the camera holds on this shot. */
  pin?: boolean;
  /** Desktop journey length in viewport heights. */
  length: number;
  align?: "left" | "right" | "center" | "wide";
  /** Vertical placement of a pinned panel's content. */
  valign?: "center" | "end" | "start";
  /** Fade the panel out as the camera departs. */
  exit?: boolean;
  className?: string;
  children: ReactNode;
};

/**
 * One camera stop. The element itself is measured by the scroll controller
 * (`data-stop`), its panel is pinned with CSS sticky on large screens and
 * flows normally on mobile, in classic view and without WebGL.
 */
export function Stop({ id, pin = false, length, align = "left", valign = "center", exit = true, className, children }: Props) {
  return (
    <div
      data-stop={id}
      className={`${styles.stop} ${pin ? styles.pinned : styles.flow} ${className ?? ""}`}
      style={{ "--len": length } as CSSProperties}
    >
      <div className={`${styles.panel} ${styles[`a-${align}`]} ${styles[`v-${valign}`]}`} data-stop-panel data-exit={exit && pin ? "" : undefined}>
        <div className={styles.inner} data-exit-target>
          {children}
        </div>
      </div>
    </div>
  );
}
