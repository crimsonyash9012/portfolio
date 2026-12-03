import type { ReactNode } from "react";
import styles from "./ActionLink.module.scss";

type Props = {
  href: string;
  children: ReactNode;
  variant?: "primary" | "line" | "text";
  external?: boolean;
  download?: boolean;
  className?: string;
  ariaLabel?: string;
};

/** Architectural button/link: hairline frame, arrow that travels on hover. */
export function ActionLink({ href, children, variant = "line", external, download, className, ariaLabel }: Props) {
  const isExternal = external ?? /^https?:/.test(href);
  return (
    <a
      href={href}
      className={`${styles.action} ${styles[variant]} ${className ?? ""}`}
      target={isExternal ? "_blank" : undefined}
      rel={isExternal ? "noopener noreferrer" : undefined}
      download={download || undefined}
      aria-label={ariaLabel}
    >
      <span className={styles.label}>{children}</span>
      <span className={styles.arrow} aria-hidden="true">
        {download ? "↓" : isExternal ? "↗" : "→"}
      </span>
      {isExternal && !ariaLabel ? <span className="sr-only"> (opens in a new tab)</span> : null}
    </a>
  );
}
