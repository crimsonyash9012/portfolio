import styles from "./PipelineDiagram.module.scss";

type Step = { label: string; detail: string };

/**
 * Ordered system flow with a travelling signal (CSS only, motion-aware).
 * `layout` pins the orientation; "auto" switches to a column on small viewports.
 */
export function PipelineDiagram({
  steps,
  title,
  accent = "amber",
  layout = "auto",
}: {
  steps: Step[];
  title: string;
  accent?: "amber" | "teal";
  layout?: "auto" | "row" | "column";
}) {
  return (
    <figure className={styles.figure} data-accent={accent} data-layout={layout}>
      <figcaption className={styles.caption}>{title}</figcaption>
      <ol className={styles.steps} style={{ ["--n" as string]: steps.length }}>
        {steps.map((s, i) => (
          <li key={s.label} className={styles.step}>
            <span className={styles.index}>{String(i + 1).padStart(2, "0")}</span>
            <span className={styles.node} aria-hidden="true" />
            <span className={styles.label}>{s.label}</span>
            <span className={styles.detail}>{s.detail}</span>
          </li>
        ))}
      </ol>
    </figure>
  );
}
