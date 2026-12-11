import { Stop } from "@/components/layout/Stop";
import { SplitText } from "@/components/typography/SplitText";
import { ActionLink } from "@/components/ui/ActionLink";
import { CopyEmail } from "@/components/ui/CopyEmail";
import { ProfileLinks } from "@/components/ui/ProfileLinks";
import { profile, profileLinks } from "@/data/profile";
import s from "./Sections.module.scss";

export function Observatory() {
  return (
    <section id="contact" className={s.chapter} aria-labelledby="contact-title" data-fallback-chapter="8">
      <Stop id="observatory" pin length={230} align="wide" valign="end" exit={false}>
        <div className={s.finale}>
          <div>
            <p className={s.eyebrow} data-reveal="track">
              <b>06</b>
              <i />
              Contact
            </p>
            <SplitText as="h2" id="contact-title" by="lines" lines={["Let's build something", "that matters."]} className={s.finaleTitle} />
            <p className={s.lead} data-reveal="fade">
              Interested in building reliable software, scalable systems and meaningful AI-powered products? Let&apos;s connect.
            </p>
            <div className={s.actions} data-reveal="fade">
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
          <div data-reveal="fade">
            <ProfileLinks links={profileLinks} email={profile.email} />
          </div>
        </div>
        <footer className={s.footer}>
          <span>
            © {new Date().getFullYear()} {profile.name}
          </span>
          <span>
            {profile.location} · {profile.timezone}
          </span>
          <span>Next.js · Three.js · GLSL · GSAP</span>
        </footer>
      </Stop>
    </section>
  );
}
