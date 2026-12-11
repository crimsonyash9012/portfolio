import { Stop } from "@/components/layout/Stop";
import { SplitText } from "@/components/typography/SplitText";
import { ActionLink } from "@/components/ui/ActionLink";
import { profile } from "@/data/profile";
import s from "./Sections.module.scss";

export function Arrival() {
  return (
    <section id="arrival" className={s.chapter} aria-labelledby="hero-title" data-fallback-chapter="0">
      <Stop id="arrival" pin length={240} align="left" valign="end">
        <div className={s.hero}>
          <div className={s.heroMeta} aria-hidden="true">
            <span>
              {profile.location} · {profile.timezone}
            </span>
            <span>28.75° N · 77.12° E</span>
          </div>
          <p className={s.eyebrow}>
            <b>01</b>
            <i />
            Introduction
          </p>
          <SplitText
            as="h1"
            id="hero-title"
            by="chars"
            lines={[profile.firstName, profile.lastName]}
            intro
            introDelay={0.15}
            className={s.heroTitle}
          />
          <div className={s.roleRow}>
            <p className={s.role}>{profile.role}</p>
            <p className={s.focus}>{profile.focus}</p>
          </div>
          <p className={s.heroLead}>{profile.headline}</p>
          <div className={s.heroActions}>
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
          <a href="#about" className={s.scrollCue}>
            Scroll to explore
            <span aria-hidden="true" />
          </a>
        </div>
      </Stop>
    </section>
  );
}
