import { SplitText } from "@/components/typography/SplitText";
import { ActionLink } from "@/components/ui/ActionLink";
import { ArchitectureDialog } from "@/components/ui/ArchitectureDialog";
import { PipelineDiagram } from "@/components/ui/PipelineDiagram";
import type { FeaturedProject as Project } from "@/data/projects";
import s from "./Sections.module.scss";

export function FeaturedProject({ project, showPipeline = false }: { project: Project; showPipeline?: boolean }) {
  const titleId = `${project.slug}-title`;
  return (
    <article id={project.slug} className={s.project} aria-labelledby={titleId}>
      <header className={s.projectHead}>
        <span className={s.projectIndex} aria-hidden="true">
          {project.index}
        </span>
        <p className={s.eyebrow} data-reveal="track" style={{ marginBottom: "0.75rem" }}>
          Featured project · {project.landmark}
        </p>
        <SplitText as="h3" id={titleId} by="words" text={project.title} className={s.projectTitle} />
        <p className={s.projectSub} data-reveal="fade">
          {project.subtitle}
        </p>
      </header>

      <p className={s.lead} data-reveal="fade">
        {project.summary}
      </p>

      <dl className={s.projectMetrics} data-reveal="fade">
        {project.metrics.map((m) => (
          <div key={m.label}>
            <dd>{m.value}</dd>
            <dt>
              {m.label}
              {m.note ? <span className={s.metricNote}>{m.note}</span> : null}
            </dt>
          </div>
        ))}
      </dl>

      {showPipeline ? (
        <div className={s.pipelineWrap} data-reveal="fade">
          <PipelineDiagram steps={project.pipeline} title="Retrieval pipeline" />
        </div>
      ) : null}

      <ul className={s.highlights}>
        {project.highlights.map((h) => (
          <li key={h} data-reveal="fade">
            {h}
          </li>
        ))}
      </ul>

      <p className={s.stack} data-reveal="fade">
        <b>Stack</b>
        {project.stack.join(" · ")}
      </p>
      {project.caveat ? (
        <p className={s.note} data-reveal="fade">
          {project.caveat}
        </p>
      ) : null}

      <div className={s.actions}>
        <ActionLink href={project.repo} variant="primary">
          View GitHub
        </ActionLink>
        <ArchitectureDialog project={project} />
        <ActionLink href={`/projects/${project.slug}`} variant="text">
          View project details
        </ActionLink>
        {project.live ? <ActionLink href={project.live}>Live demo</ActionLink> : null}
      </div>
    </article>
  );
}
