import Image from "next/image";
import { Stop } from "@/components/layout/Stop";
import { SplitText } from "@/components/typography/SplitText";
import { education, profile } from "@/data/profile";
import s from "./Sections.module.scss";

export function Origin() {
  return (
    <section id="about" className={s.chapter} aria-labelledby="about-title" data-fallback-chapter="1">
      <Stop id="origin" pin length={220} align="right">
        <div className={s.originGrid}>
          <p className={s.eyebrow} data-reveal="track">
            <b>02</b>
            <i />
            About
          </p>
          <SplitText as="h2" id="about-title" by="lines" lines={["The engineer", "behind the systems."]} className={s.title} />
          {profile.about.map((p, i) => (
            <p key={i} className={i === 0 ? s.lead : s.body} data-reveal="fade" data-reveal-delay={0.1 + i * 0.08}>
              {p}
            </p>
          ))}
          <div className={s.originFacts}>
            <figure className={s.portrait} data-reveal="fade">
              <Image src={profile.portrait} alt="Portrait of Yash Kumar Gola" width={192} height={205} sizes="96px" />
              <figcaption>Fig. 01 — {profile.location}</figcaption>
            </figure>
            <dl className={s.annotations}>
              <div className={s.wide} data-reveal="fade">
                <dt>A.01 Institution</dt>
                <dd>{education.institution}</dd>
              </div>
              <div className={s.wide} data-reveal="fade">
                <dt>A.02 Degree</dt>
                <dd>{education.degree}</dd>
              </div>
              <div data-reveal="fade">
                <dt>A.03 Period</dt>
                <dd>{education.period}</dd>
              </div>
              <div data-reveal="fade">
                <dt>A.04 CGPA</dt>
                <dd className={s.accentValue}>{education.cgpa}</dd>
              </div>
              <div className={s.wide} data-reveal="fade">
                <dt>A.05 Problem solving</dt>
                <dd>
                  <span className={s.accentValue}>{education.dsa}</span> DSA problems solved
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </Stop>
    </section>
  );
}
