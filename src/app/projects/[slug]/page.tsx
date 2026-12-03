import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionLink } from "@/components/ui/ActionLink";
import { PipelineDiagram } from "@/components/ui/PipelineDiagram";
import { SITE_URL, profile } from "@/data/profile";
import { featuredProjects, getFeaturedProject } from "@/data/projects";
import styles from "./page.module.scss";

type Params = { slug: string };

export function generateStaticParams(): Params[] {
  return featuredProjects.map((p) => ({ slug: p.slug }));
}

export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const project = getFeaturedProject(slug);
  if (!project) return {};
  const title = `${project.title} — ${project.subtitle}`;
  return {
    title,
    description: project.summary,
    alternates: { canonical: `/projects/${project.slug}` },
    openGraph: { title, description: project.summary, url: `${SITE_URL}/projects/${project.slug}`, type: "article" },
  };
}

export default async function ProjectPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const project = getFeaturedProject(slug);
  if (!project) notFound();
  const index = featuredProjects.findIndex((p) => p.slug === slug);
  const next = featuredProjects[(index + 1) % featuredProjects.length];

  return (
    <div className={styles.page}>
      <header className={styles.bar}>
        <Link href="/" className={styles.mono} aria-label={`${profile.name}, home`}>
          {profile.monogram}
        </Link>
        <nav aria-label="Case study">
          <Link href="/#projects" className="label">
            ← Back to the district
          </Link>
        </nav>
      </header>

      <main id="main" className={styles.main}>
        <p className="label accent">
          Case study {project.index} · {project.landmark}
        </p>
        <h1 className={styles.title}>{project.title}</h1>
        <p className={styles.subtitle}>{project.subtitle}</p>
        <p className={styles.summary}>{project.summary}</p>

        <dl className={styles.metrics}>
          {project.metrics.map((m) => (
            <div key={m.label}>
              <dd>{m.value}</dd>
              <dt>
                {m.label}
                {m.note ? <span> · {m.note}</span> : null}
              </dt>
            </div>
          ))}
        </dl>

        <div className={styles.actions}>
          <ActionLink href={project.repo} variant="primary">
            View GitHub
          </ActionLink>
          {project.live ? <ActionLink href={project.live}>Live demo</ActionLink> : null}
        </div>

        <section className={styles.section} aria-labelledby="flow">
          <h2 id="flow" className={styles.h2}>
            System flow
          </h2>
          <PipelineDiagram steps={project.pipeline} title={`${project.title} — request path`} />
        </section>

        {project.caseStudy.map((s) => (
          <section key={s.heading} className={styles.section} aria-labelledby={s.heading.replace(/\W+/g, "-").toLowerCase()}>
            <h2 id={s.heading.replace(/\W+/g, "-").toLowerCase()} className={styles.h2}>
              {s.heading}
            </h2>
            <div className={styles.prose}>
              {s.body.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          </section>
        ))}

        <section className={styles.section} aria-labelledby="highlights">
          <h2 id="highlights" className={styles.h2}>
            Engineering highlights
          </h2>
          <ul className={styles.list}>
            {project.highlights.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
          {project.caveat ? <p className={styles.caveat}>{project.caveat}</p> : null}
        </section>

        <section className={styles.section} aria-labelledby="stack">
          <h2 id="stack" className={styles.h2}>
            Stack
          </h2>
          <ul className={styles.stack}>
            {project.stack.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </section>

        <Link href={`/projects/${next.slug}`} className={styles.next}>
          <span className="micro">Next case study</span>
          <span className={styles.nextTitle}>{next.title} →</span>
        </Link>
      </main>
    </div>
  );
}
