import { Stop } from "@/components/layout/Stop";
import { SplitText } from "@/components/typography/SplitText";
import { SkillModules } from "@/components/ui/SkillModules";
import { skillModules } from "@/data/skills";
import s from "./Sections.module.scss";

export function Core() {
  return (
    <section id="skills" className={s.chapter} aria-labelledby="skills-title" data-fallback-chapter="7">
      <Stop id="core" length={250} align="wide">
        <div className={s.coreHead}>
          <div>
            <p className={s.eyebrow} data-reveal="track">
              <b>05</b>
              <i />
              Skills
            </p>
            <SplitText as="h2" id="skills-title" by="lines" lines={["The systems", "I build with."]} className={s.title} />
          </div>
          <p className={s.body} data-reveal="fade">
            Languages, frameworks, data and infrastructure tools I use in production, plus the computer science fundamentals behind them.
          </p>
        </div>
        <SkillModules modules={skillModules} />
      </Stop>
    </section>
  );
}
