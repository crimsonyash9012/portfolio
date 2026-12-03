"use client";

import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import { chapters, type FlatStop } from "@/data/chapters";
import { earlierRoles, oasis } from "@/data/experience";
import { education, profile, profileLinks } from "@/data/profile";
import { featuredProjects, supportingProjects } from "@/data/projects";
import { skillModules } from "@/data/skills";
import { SplitText } from "@/components/typography/SplitText";
import { Counter } from "@/components/typography/Counter";
import { ActionLink } from "@/components/ui/ActionLink";
import { ArchitectureDialog } from "@/components/ui/ArchitectureDialog";
import { CopyEmail } from "@/components/ui/CopyEmail";
import { Disclosure } from "@/components/ui/Disclosure";
import { PipelineDiagram } from "@/components/ui/PipelineDiagram";
import { ProfileLinks } from "@/components/ui/ProfileLinks";
import { setHoveredModule } from "@/motion/journey-store";
import s from "@/components/sections/Sections.module.scss";
import b from "./Installation.module.scss";

const METRIC_GROUPS = [
  { title: ["Production", "database work."], ids: ["tables", "owned"] },
  { title: ["Fewer calls,", "faster dashboards."], ids: ["llm", "n1"] },
  { title: ["Integrations and", "a sturdier codebase."], ids: ["providers", "tests", "migrations"] },
];

/** Board chrome: a plate with the district code and its place in the journey, like an exhibition label. */
function Board({ stop, width, children }: { stop: FlatStop; width: number; children: ReactNode }) {
  const chapter = chapters[stop.chapterIndex];
  return (
    <div className={b.board} style={{ width } as CSSProperties} data-kind={stop.kind}>
      <header className={b.plate} aria-hidden="true">
        <span className={b.code}>{chapter.number}</span>
        <span>{chapter.title}</span>
        <span className={b.count}>
          {chapter.number} / {String(chapters.length).padStart(2, "0")}
        </span>
      </header>
      <div className={b.body}>{children}</div>
    </div>
  );
}

/** Entrance: the name is the primary visual element of the opening view. */
function Hero() {
  const words = profile.name.split(" ");
  const last = words.pop();
  return (
    <>
      <h1 className={b.heroName}>
        {words.join(" ")}
        <br />
        {last}
      </h1>
      <p className={b.heroRole}>
        <span className={b.heroRoleAccent}>{profile.role}</span>
        <span className={b.heroRoleDash} aria-hidden="true">
          —
        </span>
        <span>{profile.focus}</span>
      </p>
      <p className={b.heroLead}>{profile.headline}</p>
      <div className={`${s.actions} ${b.heroActions}`}>
        <ActionLink href="#projects" variant="primary">
          Explore my work
        </ActionLink>
        <ActionLink href={profile.resume} download>
          Download resume
        </ActionLink>
        <ActionLink href="#contact" variant="text">
          Contact me
        </ActionLink>
      </div>
      <p className={b.hint} aria-hidden="true">
        Scroll to enter the city ↓
      </p>
    </>
  );
}

function About() {
  return (
    <div className={b.cols}>
      <div>
        <SplitText as="h2" by="lines" lines={["The engineer", "behind the systems."]} className={b.title} />
        {profile.about.map((p, i) => (
          <p key={i} className={i === 0 ? b.lead : s.body}>
            {p}
          </p>
        ))}
      </div>
      <div className={b.aside}>
        <figure className={s.portrait}>
          <Image src={profile.portrait} alt="Portrait of Yash Kumar Gola" width={192} height={205} sizes="96px" />
          <figcaption>Fig. 01 — {profile.location}</figcaption>
        </figure>
        <dl className={s.annotations}>
          <div className={s.wide}>
            <dt>A.01 Institution</dt>
            <dd>{education.institution}</dd>
          </div>
          <div className={s.wide}>
            <dt>A.02 Degree</dt>
            <dd>{education.degree}</dd>
          </div>
          <div>
            <dt>A.03 Period</dt>
            <dd>{education.period}</dd>
          </div>
          <div>
            <dt>A.04 CGPA</dt>
            <dd className={s.accentValue}>{education.cgpa}</dd>
          </div>
          <div className={s.wide}>
            <dt>A.05 Problem solving</dt>
            <dd>
              <span className={s.accentValue}>{education.dsa}</span> DSA problems solved
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
}

function Oasis() {
  return (
    <>
      <h2 className="sr-only">Experience at {oasis.company}</h2>
      <SplitText as="p" by="chars" text={oasis.company} className={`${s.company} ${b.company}`} />
      <p className={s.companyMeta}>
        <span>{oasis.period}</span>
        <span>{oasis.description}</span>
        <span>{oasis.location}</span>
      </p>
      <p className={b.lead}>{oasis.summary}</p>
      <ol className={s.transit} aria-label="Role progression">
        {oasis.stages.map((st) => (
          <li key={st.title}>
            <span className={s.when}>{st.period}</span>
            <span className={s.what}>{st.title}</span>
            <span className={s.how}>{st.mode}</span>
          </li>
        ))}
      </ol>
      <p className={s.note}>Transitioned from freelance development via Upwork into a software development internship with the same team.</p>
      <ul className={`${s.chips} ${b.chips}`} aria-label="Core stack" style={{ marginTop: "1.25rem" }}>
        {oasis.stack.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
    </>
  );
}

function Metrics({ group }: { group: number }) {
  const g = METRIC_GROUPS[group];
  const metrics = oasis.metrics.filter((m) => g.ids.includes(m.id));
  return (
    <>
      <p className={s.eyebrow}>
        Engineering impact <i /> {group + 1} / 3
      </p>
      <SplitText as="h3" by="lines" lines={g.title} className={b.titleSm} />
      <dl className={b.metricRow} style={{ ["--n" as string]: metrics.length }}>
        {metrics.map((m) => (
          <div key={m.id} className={b.metric}>
            <dt className={s.metricLabel}>{m.label}</dt>
            <dd className={`${s.metricValue} ${b.metricValue}`}>
              {m.from !== undefined ? <span className={s.metricFrom}>{m.from} →</span> : null}
              {typeof m.value === "number" ? <Counter to={m.value} from={m.from ?? 0} /> : <span>{m.value}</span>}
              {m.suffix ? <span className={s.metricSuffix}>{m.suffix}</span> : null}
            </dd>
            <dd className={s.metricDetail}>{m.detail}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

function Reliability() {
  return (
    <div className={b.cols}>
      <div>
        <SplitText as="h3" by="lines" lines={["Reliability is", "a feature."]} className={b.titleSm} />
        <Disclosure label="Infrastructure, observability & security" defaultOpen>
          <ul className={s.detailList}>
            {oasis.details.map((d) => (
              <li key={d.title}>
                <strong>{d.title}</strong>
                <span>{d.body}</span>
              </li>
            ))}
          </ul>
        </Disclosure>
      </div>
      <div>
        <figure className={`${s.shot} ${b.shot}`}>
          <Image src={oasis.image.src} alt={oasis.image.alt} width={oasis.image.width} height={oasis.image.height} sizes="520px" />
          <figcaption>OASIS — evidence synthesis platform (client work)</figcaption>
        </figure>
        <figure className={`${s.quote} ${b.quote}`}>
          <blockquote>“{oasis.testimonial.quote}”</blockquote>
          <figcaption>
            <b>★ {oasis.testimonial.rating}</b> · {oasis.testimonial.source}
          </figcaption>
        </figure>
      </div>
    </div>
  );
}

function Earlier() {
  return (
    <div className={s.earlier}>
      <SplitText as="h3" by="lines" lines={["Earlier roles."]} className={b.titleSm} />
      <ul>
        {earlierRoles.map((r) => (
          <li key={r.title}>
            <div className={s.roleTop}>
              <span className={s.roleTitle}>{r.title}</span>
              <span className={s.roleWhen}>{r.period}</span>
            </div>
            <span className={s.roleCo}>
              {r.company} · {r.location}
            </span>
            <p>{r.summary}</p>
            {r.certificateUrl ? (
              <a href={r.certificateUrl} target="_blank" rel="noopener noreferrer">
                View certificate ↗<span className="sr-only"> for {r.company} (opens in a new tab)</span>
              </a>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Project({ slug, narrow }: { slug: string; narrow: boolean }) {
  const p = featuredProjects.find((x) => x.slug === slug)!;
  const isRag = slug === "grounded-document-qa";
  return (
    <article aria-label={p.title}>
      <header className={b.projectHead}>
        <span className={b.projectIndex} aria-hidden="true">
          {p.index}
        </span>
        <p className={`${s.eyebrow} ${b.projectEyebrow}`}>Featured project · {p.landmark}</p>
        <SplitText as="h3" by="words" text={p.title} className={b.projectTitle} />
        <p className={b.projectSub}>{p.subtitle}</p>
      </header>
      <div className={b.projectCols}>
        <div>
          <p className={b.lead}>{p.summary}</p>
          <dl className={b.tiles} style={{ ["--n" as string]: p.metrics.length }}>
            {p.metrics.map((m) => (
              <div key={m.label} className={b.tile}>
                <dt className={b.tileLabel}>
                  {m.label}
                  {m.note ? <span className={b.tileNote}>{m.note}</span> : null}
                </dt>
                <dd className={b.tileValue}>{m.value}</dd>
              </div>
            ))}
          </dl>
          {p.caveat ? <p className={b.caveat}>{p.caveat}</p> : null}
        </div>
        <div>
          <ul className={b.highlights}>
            {p.highlights.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
          <p className={b.stack}>
            <b>Stack</b>
            {p.stack.join(" · ")}
          </p>
        </div>
      </div>
      {isRag ? (
        <div className={b.pipeline}>
          <PipelineDiagram steps={p.pipeline} title="Retrieval pipeline" layout={narrow ? "column" : "row"} />
        </div>
      ) : null}
      <div className={`${s.actions} ${b.actions}`}>
        <ActionLink href={p.repo} variant="primary">
          View GitHub
        </ActionLink>
        <ArchitectureDialog project={p} />
        <ActionLink href={`/projects/${p.slug}`} variant="text">
          View project details
        </ActionLink>
      </div>
    </article>
  );
}

function Supporting({ slug }: { slug: string }) {
  const p = supportingProjects.find((x) => x.slug === slug)!;
  return (
    <article className={b.plateRow} aria-label={p.title}>
      <div className={s.plateMedia}>
        {p.image ? (
          <Image src={p.image.src} alt={p.image.alt} width={p.image.width} height={p.image.height} sizes="360px" />
        ) : (
          <div className={s.plateBlueprint} aria-hidden="true">
            <span>{p.kind}</span>
          </div>
        )}
      </div>
      <div className={b.plateText}>
        <p className={s.eyebrow}>Supporting project · {p.kind}</p>
        <h3 className={b.titleSm}>{p.title}</h3>
        <p className={s.body}>{p.summary}</p>
        <p className={s.stack}>{p.stack.join(" · ")}</p>
        {p.credit ? (
          <p className={s.credit}>
            <a href={p.credit.href} target="_blank" rel="noopener noreferrer">
              {p.credit.label}
            </a>
          </p>
        ) : null}
        <div className={s.actions} style={{ marginTop: "1rem" }}>
          {p.repo ? <ActionLink href={p.repo}>GitHub</ActionLink> : null}
          {p.live ? (
            <ActionLink href={p.live} variant="primary">
              Live demo
            </ActionLink>
          ) : null}
        </div>
      </div>
    </article>
  );
}

/** Line icons for the skill tiles (24 × 24, stroked in currentColor). */
const SKILL_ICONS: Record<string, ReactNode> = {
  languages: <path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 4.5l-3 15" />,
  backend: (
    <>
      <path d="M12 3l9 4.5-9 4.5-9-4.5z" />
      <path d="M3 12l9 4.5 9-4.5M3 16.5l9 4.5 9-4.5" />
    </>
  ),
  data: (
    <>
      <ellipse cx="12" cy="5.5" rx="7.5" ry="2.8" />
      <path d="M4.5 5.5v13c0 1.55 3.36 2.8 7.5 2.8s7.5-1.25 7.5-2.8v-13M4.5 12c0 1.55 3.36 2.8 7.5 2.8s7.5-1.25 7.5-2.8" />
    </>
  ),
  frontend: (
    <>
      <rect x="3" y="4" width="18" height="12.5" rx="1.5" />
      <path d="M8.5 20.5h7M12 16.5v4" />
    </>
  ),
  infra: <path d="M7 18.5h10.5a4 4 0 0 0 .6-7.96A6 6 0 0 0 6.6 9.2 4.66 4.66 0 0 0 7 18.5z" />,
  fundamentals: (
    <>
      <rect x="6.5" y="6.5" width="11" height="11" rx="1.5" />
      <rect x="9.5" y="9.5" width="5" height="5" />
      <path d="M9.5 3v3.5M14.5 3v3.5M9.5 17.5V21M14.5 17.5V21M3 9.5h3.5M3 14.5h3.5M17.5 9.5H21M17.5 14.5H21" />
    </>
  ),
};

function Skills() {
  return (
    <>
      <SplitText as="h2" by="lines" lines={["The systems I build with."]} className={b.titleSm} />
      <ul className={b.skillGrid}>
        {skillModules.map((m) => (
          <li key={m.id} className={b.skillCard} onPointerEnter={() => setHoveredModule(m.id)} onPointerLeave={() => setHoveredModule(null)}>
            <div className={b.skillHead}>
              <svg className={b.skillIcon} viewBox="0 0 24 24" aria-hidden="true">
                {SKILL_ICONS[m.id]}
              </svg>
              <span className={b.skillCode}>
                {m.code}
                <span className={b.port} aria-hidden="true" />
              </span>
            </div>
            <h3>{m.title}</h3>
            <ul className={b.skillItems}>
              {m.items.map((it) => (
                <li key={it}>{it}</li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </>
  );
}

function Contact() {
  return (
    <>
      <div className={b.cols}>
        <div>
          <SplitText as="h2" by="lines" lines={["Let's build something", "that matters."]} className={`${s.finaleTitle} ${b.finaleTitle}`} />
          <p className={b.lead}>Interested in building reliable software, scalable systems and meaningful AI-powered products? Let&apos;s connect.</p>
          <div className={s.actions}>
            <ActionLink href={`mailto:${profile.email}`} variant="primary">
              Contact me
            </ActionLink>
            <ActionLink href={profile.resume} download>
              Download resume
            </ActionLink>
            <CopyEmail email={profile.email} />
            <ActionLink href="#arrival" variant="text">
              Return to the beginning
            </ActionLink>
          </div>
        </div>
        <ProfileLinks links={profileLinks} email={profile.email} />
      </div>
      <footer className={s.footer}>
        <span>© {new Date().getFullYear()} {profile.name}</span>
        <span>
          {profile.location} · {profile.timezone}
        </span>
        <span>Next.js · Three.js · GLSL · GSAP</span>
      </footer>
    </>
  );
}

export function Installation({ stop, width }: { stop: FlatStop; width: number }) {
  const narrow = width < 700;
  let content: ReactNode;
  switch (stop.kind) {
    case "hero":
      content = <Hero />;
      break;
    case "about":
      content = <About />;
      break;
    case "oasis":
      content = <Oasis />;
      break;
    case "metrics":
      content = <Metrics group={Number(stop.ref)} />;
      break;
    case "reliability":
      content = <Reliability />;
      break;
    case "earlier":
      content = <Earlier />;
      break;
    case "project":
      content = <Project slug={stop.ref!} narrow={narrow} />;
      break;
    case "supporting":
      content = <Supporting slug={stop.ref!} />;
      break;
    case "skills":
      content = <Skills />;
      break;
    case "contact":
      content = <Contact />;
      break;
  }
  return (
    <div className={narrow ? b.narrow : undefined}>
      <Board stop={stop} width={width}>
        {content}
      </Board>
    </div>
  );
}
