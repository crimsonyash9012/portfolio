import Image from "next/image";
import { Stop } from "@/components/layout/Stop";
import { SplitText } from "@/components/typography/SplitText";
import { Counter } from "@/components/typography/Counter";
import { Disclosure } from "@/components/ui/Disclosure";
import { earlierRoles, oasis } from "@/data/experience";
import s from "./Sections.module.scss";

export function Headquarters() {
  return (
    <section id="experience" className={s.chapter} aria-labelledby="experience-title" data-fallback-chapter="2">
      {/* Stop A — arrival at the headquarters */}
      <Stop id="hq-intro" pin length={170} align="left">
        <div className={s.block}>
          <p className={s.eyebrow} data-reveal="track">
            <b>03</b>
            <i />
            Experience
          </p>
          <h2 id="experience-title" className="sr-only">
            Experience at {oasis.company}
          </h2>
          <SplitText as="p" by="chars" text={oasis.company} className={s.company} />
          <p className={s.companyMeta} data-reveal="fade">
            <span>{oasis.period}</span>
            <span>{oasis.description}</span>
            <span>{oasis.location}</span>
          </p>
          <p className={s.lead} data-reveal="fade">
            {oasis.summary}
          </p>
          <ol className={s.transit} aria-label="Role progression" data-reveal="fade">
            {oasis.stages.map((st) => (
              <li key={st.title}>
                <span className={s.when}>{st.period}</span>
                <span className={s.what}>{st.title}</span>
                <span className={s.how}>{st.mode}</span>
              </li>
            ))}
          </ol>
          <p className={s.note} data-reveal="fade">
            Transitioned from freelance development via Upwork into a software development internship with the same team.
          </p>
          <ul className={s.chips} aria-label="Core stack" data-reveal="fade" style={{ marginTop: "1.5rem" }}>
            {oasis.stack.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
      </Stop>

      {/* Stop B — aerial over the server hall: measured impact */}
      <Stop id="hq-metrics" length={150} align="wide">
        <div className={s.metricsHead}>
          <SplitText as="h3" by="lines" lines={["Engineering impact,", "measured in production."]} className={s.titleSm} />
          <p className={s.body} data-reveal="fade">
            Every number below comes from shipped work on the Oasis.io platform. No estimates, no invented baselines.
          </p>
        </div>
        <dl className={s.metrics}>
          {oasis.metrics.map((m, i) => (
            <div
              key={m.id}
              className={s.metric}
              data-code={`M.${String(i + 1).padStart(2, "0")}`}
              data-reveal="fade"
              data-reveal-delay={(i % 4) * 0.06}
            >
              <dt className={s.metricLabel}>{m.label}</dt>
              <dd className={s.metricValue}>
                {m.from !== undefined ? <span className={s.metricFrom}>{m.from} →</span> : null}
                {typeof m.value === "number" ? <Counter to={m.value} from={m.from ?? 0} /> : <span>{m.value}</span>}
                {m.suffix ? <span className={s.metricSuffix}>{m.suffix}</span> : null}
              </dd>
              <dd className={s.metricDetail}>{m.detail}</dd>
            </div>
          ))}
        </dl>
      </Stop>

      {/* Stop C — orbit around the tower: depth and context */}
      <Stop id="hq-details" length={130} align="left">
        <div className={s.detailsGrid}>
          <div>
            <SplitText as="h3" by="lines" lines={["Reliability is", "a feature."]} className={s.titleSm} />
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
            <figure className={s.quote} data-reveal="fade">
              <blockquote>“{oasis.testimonial.quote}”</blockquote>
              <figcaption>
                <b>★ {oasis.testimonial.rating}</b> · {oasis.testimonial.source}
              </figcaption>
            </figure>
          </div>
          <div>
            <figure className={s.shot} data-reveal="fade">
              <Image
                src={oasis.image.src}
                alt={oasis.image.alt}
                width={oasis.image.width}
                height={oasis.image.height}
                sizes="(max-width: 1200px) 100vw, 40vw"
              />
              <figcaption>OASIS — evidence synthesis platform (client work)</figcaption>
            </figure>
            <div className={s.earlier}>
              <h3>Earlier roles</h3>
              <ul>
                {earlierRoles.map((r) => (
                  <li key={r.title} data-reveal="fade">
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
          </div>
        </div>
      </Stop>
    </section>
  );
}
