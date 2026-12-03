"use client";

import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import { chapters, type FlatStop } from "@/data/chapters";
import { earlierRoles, oasis } from "@/data/experience";
import { profile, profileLinks } from "@/data/profile";
import { featuredProjects, supportingProjects } from "@/data/projects";
import { skillModules } from "@/data/skills";
import {
  aboutBoard,
  contactBoard,
  earlierSummary,
  heroBoard,
  metricBoards,
  metricDetail,
  oasisBoard,
  projectBoards,
  reliabilityBoard,
  skillsBoard,
  supportingSummary,
} from "@/data/boards";
import { SplitText } from "@/components/typography/SplitText";
import { Counter } from "@/components/typography/Counter";
import { ActionLink } from "@/components/ui/ActionLink";
import { ArchitectureDialog } from "@/components/ui/ArchitectureDialog";
import { CopyEmail } from "@/components/ui/CopyEmail";
import { Disclosure } from "@/components/ui/Disclosure";
import { ProfileLinks } from "@/components/ui/ProfileLinks";
import { setHoveredModule } from "@/motion/journey-store";
import b from "./Installation.module.scss";

/**
 * Boards are short on purpose: what was done, in a line or two, in large
 * type that reads at a glance from the street. The full detail lives in
 * Quick View and on the project pages.
 */

/** Board chrome: a plate with the district code and its place in the journey, like an exhibition label. */
function Board({
  stop,
  width,
  children,
}: {
  stop: FlatStop;
  width: number;
  children: ReactNode;
}) {
  const chapter = chapters[stop.chapterIndex];
  return (
    <div
      className={b.board}
      style={{ width } as CSSProperties}
      data-kind={stop.kind}
    >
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

function Actions({ children }: { children: ReactNode }) {
  return <div className={b.actions}>{children}</div>;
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
        <span className={b.accent}>{profile.role}</span>
        <span className={b.dash} aria-hidden="true">
          —
        </span>
        <span>{profile.focus}</span>
      </p>
      <p className={b.heroLead}>{heroBoard.lead}</p>
      <Actions>
        <ActionLink href="#projects" variant="primary">
          Explore my work
        </ActionLink>
        <ActionLink href={profile.resume} download>
          Resume
        </ActionLink>
        <ActionLink href="#contact" variant="text">
          Contact
        </ActionLink>
      </Actions>
      <p className={b.hint} aria-hidden="true">
        Scroll to enter the city ↓
      </p>
    </>
  );
}

function About() {
  return (
    <>
      <div className={b.aboutHead}>
        <SplitText
          as="h2"
          by="lines"
          lines={aboutBoard.title}
          className={b.title}
        />
        <figure className={b.portrait}>
          <Image
            src={profile.portrait}
            alt="Portrait of Yash Kumar Gola"
            width={192}
            height={205}
            sizes="96px"
          />
          <figcaption>{profile.location}</figcaption>
        </figure>
      </div>
      <p className={b.lead}>{aboutBoard.lead}</p>
      <p className={b.text}>{aboutBoard.body}</p>
      <dl className={b.facts}>
        {aboutBoard.facts.map((f) => (
          <div key={f.label}>
            <dt>{f.label}</dt>
            <dd>{f.value}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

function Oasis() {
  return (
    <>
      <h2 className="sr-only">Experience at {oasis.company}</h2>
      <SplitText as="p" by="chars" text={oasis.company} className={b.company} />
      <p className={b.meta}>
        <span className={b.accent}>{oasis.period}</span>
        <span>{oasis.description}</span>
        <span>{oasis.location}</span>
      </p>
      <p className={b.lead}>{oasisBoard.lead}</p>
      <ol className={b.stages} aria-label="Role progression">
        {oasis.stages.map((st) => (
          <li key={st.title}>
            <span className={b.when}>{st.period}</span>
            <span className={b.what}>{st.title}</span>
            <span className={b.how}>{st.mode}</span>
          </li>
        ))}
      </ol>
      <ul className={b.chips} aria-label="Core stack">
        {oasis.stack.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
    </>
  );
}

function Metrics({ group }: { group: number }) {
  const g = metricBoards[group];
  const metrics = oasis.metrics.filter((m) => g.ids.includes(m.id));
  return (
    <>
      <p className={b.eyebrow}>
        Impact at {oasis.company} <i /> {group + 1} / {metricBoards.length}
      </p>
      <SplitText
        as="h3"
        by="words"
        text={g.title.join(" ")}
        className={b.titleSm}
      />
      <dl className={b.metricRow} style={{ ["--n" as string]: metrics.length }}>
        {metrics.map((m) => (
          <div key={m.id} className={b.metric}>
            <dt className={b.metricLabel}>{m.label}</dt>
            <dd className={b.metricValue}>
              {m.from !== undefined ? (
                <span className={b.metricFrom}>{m.from} →</span>
              ) : null}
              {typeof m.value === "number" ? (
                <Counter to={m.value} from={m.from ?? 0} />
              ) : (
                <span>{m.value}</span>
              )}
              {m.suffix ? (
                <span className={b.metricSuffix}>{m.suffix}</span>
              ) : null}
            </dd>
            <dd className={b.metricDetail}>{metricDetail[m.id]}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

function Reliability() {
  return (
    <>
      <div className={b.cols}>
        <SplitText
          as="h3"
          by="lines"
          lines={reliabilityBoard.title}
          className={b.titleSm}
        />
        <figure className={b.quote}>
          <blockquote>“{oasis.testimonial.quote}”</blockquote>
          <figcaption>
            <b>★ {oasis.testimonial.rating}</b> · {oasis.testimonial.source}
          </figcaption>
        </figure>
      </div>
      <div className={b.disclosure}>
        <Disclosure
          label="Infrastructure, observability & security"
          defaultOpen
        >
          <ul className={b.points}>
            {reliabilityBoard.items.map((d) => (
              <li key={d.title}>
                <strong>{d.title}</strong>
                <span>{d.body}</span>
              </li>
            ))}
          </ul>
        </Disclosure>
      </div>
    </>
  );
}

function Earlier() {
  return (
    <>
      <SplitText
        as="h3"
        by="lines"
        lines={["Earlier roles."]}
        className={b.titleSm}
      />
      <ul className={b.roles}>
        {earlierRoles.map((r) => (
          <li key={r.title}>
            <span className={b.when}>{r.period}</span>
            <span className={b.roleTitle}>{r.title}</span>
            <span className={b.roleCo}>{r.company}</span>
            <p className={b.roleText}>
              {earlierSummary[r.company] ?? r.summary}
            </p>
            {r.certificateUrl ? (
              <a
                href={r.certificateUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={b.roleLink}
              >
                Certificate ↗
                <span className="sr-only">
                  {" "}
                  for {r.company} (opens in a new tab)
                </span>
              </a>
            ) : null}
          </li>
        ))}
      </ul>
    </>
  );
}

function Project({ slug }: { slug: string }) {
  const p = featuredProjects.find((x) => x.slug === slug)!;
  const copy = projectBoards[slug];
  return (
    <article aria-label={p.title}>
      <header className={b.projectHead}>
        <span className={b.projectIndex} aria-hidden="true">
          {p.index}
        </span>
        <p className={b.eyebrow}>Featured project · {p.landmark}</p>
        <SplitText
          as="h3"
          by="words"
          text={p.title}
          className={
            p.title.length > 14
              ? `${b.projectTitle} ${b.projectTitleLong}`
              : b.projectTitle
          }
        />
        <p className={b.projectSub}>{p.subtitle}</p>
      </header>
      <p className={b.lead}>{copy?.lead ?? p.summary}</p>
      <div className={b.projectCols}>
        <div>
          <dl
            className={b.tiles}
            style={{ ["--n" as string]: p.metrics.length }}
          >
            {p.metrics.map((m) => (
              <div key={m.label} className={b.tile}>
                <dt className={b.tileLabel}>
                  {m.label}
                  {m.note ? <span className={b.tileNote}>{m.note}</span> : null}
                </dt>
                <dd
                  className={b.tileValue}
                  data-long={m.value.length > 4 || undefined}
                >
                  {m.value}
                </dd>
              </div>
            ))}
          </dl>
          {copy?.caveat ? <p className={b.caveat}>{copy.caveat}</p> : null}
        </div>
        <ul className={b.highlights}>
          {(copy?.highlights ?? p.highlights.slice(0, 4)).map((h) => (
            <li key={h}>{h}</li>
          ))}
        </ul>
      </div>
      <div className={b.projectFoot}>
        <p className={b.stack}>
          <b>Stack</b>
          {(copy?.stack ?? p.stack).join(" · ")}
        </p>
        <Actions>
          <ActionLink href={p.repo} variant="primary">
            GitHub
          </ActionLink>
          <ArchitectureDialog project={p} />
          <ActionLink href={`/projects/${p.slug}`} variant="text">
            Details
          </ActionLink>
        </Actions>
      </div>
    </article>
  );
}

function Supporting({ slug }: { slug: string }) {
  const p = supportingProjects.find((x) => x.slug === slug)!;
  return (
    <article
      className={p.image ? b.plateRow : `${b.plateRow} ${b.plateRowText}`}
      aria-label={p.title}
    >
      {p.image ? (
        <div className={b.plateMedia}>
          <Image
            src={p.image.src}
            alt={p.image.alt}
            width={p.image.width}
            height={p.image.height}
            sizes="360px"
          />
        </div>
      ) : null}
      <div className={b.plateText}>
        <p className={b.eyebrow}>{p.kind}</p>
        <h3 className={b.titleSm}>{p.title}</h3>
        <p className={b.text}>{supportingSummary[p.slug] ?? p.summary}</p>
        <p className={b.stack}>{p.stack.slice(0, 5).join(" · ")}</p>
        {p.credit ? (
          <p className={b.credit}>
            <a href={p.credit.href} target="_blank" rel="noopener noreferrer">
              {p.credit.label}
            </a>
          </p>
        ) : null}
        <Actions>
          {p.repo ? <ActionLink href={p.repo}>GitHub</ActionLink> : null}
          {p.live ? (
            <ActionLink href={p.live} variant="primary">
              Live demo
            </ActionLink>
          ) : null}
        </Actions>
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
  infra: (
    <path d="M7 18.5h10.5a4 4 0 0 0 .6-7.96A6 6 0 0 0 6.6 9.2 4.66 4.66 0 0 0 7 18.5z" />
  ),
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
      <SplitText
        as="h2"
        by="lines"
        lines={["The systems I build with."]}
        className={b.titleSm}
      />
      <ul className={b.skillGrid}>
        {skillModules.map((m) => (
          <li
            key={m.id}
            className={b.skillCard}
            onPointerEnter={() => setHoveredModule(m.id)}
            onPointerLeave={() => setHoveredModule(null)}
          >
            <div className={b.skillHead}>
              <svg
                className={b.skillIcon}
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                {SKILL_ICONS[m.id]}
              </svg>
              <span className={b.skillCode}>
                {m.code}
                <span className={b.port} aria-hidden="true" />
              </span>
            </div>
            <h3>{m.title}</h3>
            <ul className={b.skillItems}>
              {(skillsBoard[m.id] ?? m.items).map((it) => (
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
      <div className={`${b.cols} ${b.contactCols}`}>
        <div>
          <SplitText
            as="h2"
            by="lines"
            lines={contactBoard.title}
            className={b.finaleTitle}
          />
          <p className={b.lead}>{contactBoard.lead}</p>
          <Actions>
            <ActionLink href={`mailto:${profile.email}`} variant="primary">
              Email me
            </ActionLink>
            <ActionLink href={profile.resume} download>
              Resume
            </ActionLink>
            <CopyEmail email={profile.email} />
            <ActionLink href="#arrival" variant="text">
              Back to the start
            </ActionLink>
          </Actions>
        </div>
        <div className={b.links}>
          <ProfileLinks links={profileLinks} email={profile.email} />
        </div>
      </div>
      <footer className={b.footer}>
        <span>
          © {new Date().getFullYear()} {profile.name}
        </span>
        <span>
          {profile.location} · {profile.timezone}
        </span>
        <span>Next.js · Three.js · GLSL · GSAP</span>
      </footer>
    </>
  );
}

export function Installation({
  stop,
  width,
}: {
  stop: FlatStop;
  width: number;
}) {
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
      content = <Project slug={stop.ref!} />;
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
