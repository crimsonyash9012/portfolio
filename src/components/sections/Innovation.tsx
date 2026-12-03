import Image from "next/image";
import { Stop } from "@/components/layout/Stop";
import { SplitText } from "@/components/typography/SplitText";
import { featuredProjects, supportingProjects } from "@/data/projects";
import { FeaturedProject } from "./FeaturedProject";
import s from "./Sections.module.scss";

export function Innovation() {
  const [atlas, rag] = featuredProjects;
  return (
    <section id="projects" className={s.chapter} aria-labelledby="projects-title" data-quick-chapter="4">
      <Stop id="district" pin length={150} align="left" valign="end">
        <div className={s.block}>
          <p className={s.eyebrow} data-reveal="track">
            <b>04</b>
            <i />
            Projects
          </p>
          <SplitText as="h2" id="projects-title" by="lines" lines={["Where ideas", "become systems."]} className={s.title} />
          <p className={s.body} data-reveal="fade">
            Two featured engineering projects with measured results, followed by supporting full-stack, real-time and mobile
            builds.
          </p>
          <nav className={s.districtIndex} aria-label="Projects in this chapter">
            {featuredProjects.map((p) => (
              <a key={p.slug} href={`#${p.slug}`} data-reveal="fade">
                <span className={s.idx}>{p.index}</span>
                <span className={s.name}>{p.title}</span>
                <span className={s.kind}>{p.subtitle.split(" ").slice(0, 2).join(" ")}</span>
              </a>
            ))}
            <a href="#more-projects" data-reveal="fade">
              <span className={s.idx}>+{supportingProjects.length}</span>
              <span className={s.name}>Supporting builds</span>
              <span className={s.kind}>Full-stack · Mobile</span>
            </a>
          </nav>
        </div>
      </Stop>

      <Stop id="human-atlas" length={170} align="left">
        <FeaturedProject project={atlas} />
      </Stop>

      <Stop id="grounded-qa" length={170} align="right">
        <FeaturedProject project={rag} showPipeline />
      </Stop>

      <Stop id="supporting" length={140} align="wide">
        <div id="more-projects" style={{ scrollMarginTop: "5rem" }}>
          <div className={s.coreHead}>
            <SplitText as="h3" by="lines" lines={["Supporting", "builds."]} className={s.titleSm} />
            <p className={s.body} data-reveal="fade">
              Real-time systems, full-stack platforms and a cross-platform mobile app. Projects built on an existing codebase
              credit the original repository.
            </p>
          </div>
          <ul className={s.gallery}>
            {supportingProjects.map((p) => (
              <li key={p.slug} className={s.plate} data-reveal="fade">
                <div className={s.plateMedia}>
                  {p.image ? (
                    <Image src={p.image.src} alt={p.image.alt} width={p.image.width} height={p.image.height} sizes="(max-width: 1200px) 100vw, 33vw" />
                  ) : (
                    <div className={s.plateBlueprint} aria-hidden="true">
                      <span>{p.kind}</span>
                    </div>
                  )}
                </div>
                <div className={s.plateBody}>
                  <p className="micro">{p.kind}</p>
                  <h4>{p.title}</h4>
                  <p>{p.summary}</p>
                  <p className={s.plateStack}>{p.stack.join(" · ")}</p>
                  {p.credit ? (
                    <p className={s.credit}>
                      <a href={p.credit.href} target="_blank" rel="noopener noreferrer">
                        {p.credit.label}
                      </a>
                    </p>
                  ) : null}
                  <div className={s.plateLinks}>
                    {p.repo ? (
                      <a href={p.repo} target="_blank" rel="noopener noreferrer" className="label">
                        GitHub ↗<span className="sr-only"> repository for {p.title}</span>
                      </a>
                    ) : null}
                    {p.live ? (
                      <a href={p.live} target="_blank" rel="noopener noreferrer" className="label accent">
                        Live demo ↗<span className="sr-only"> for {p.title}</span>
                      </a>
                    ) : null}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </Stop>
    </section>
  );
}
