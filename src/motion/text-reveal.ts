/**
 * Scroll-synchronised typography. Elements opt in with `data-reveal`:
 *
 *   chars | words | lines  masked stagger of `.split-unit` children
 *                          (rendered by <SplitText>, text stays accessible)
 *   fade                   opacity + rise
 *   track                  letter-spacing settle for technical labels
 *   rule                   hairline draws from the left
 *   count                  numeric counter (data-count-to / data-count-from)
 *   marquee                slow horizontal drift tied to scroll (scrubbed)
 *
 * Plus `data-stop-panel` exits: pinned panels fade as the camera departs.
 */

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const EASE = "expo.out";

type Options = { motion: boolean };

function staggerFor(kind: string) {
  if (kind === "chars") return 0.028;
  if (kind === "words") return 0.045;
  return 0.11;
}

export function initReveals(root: HTMLElement, { motion }: Options) {
  const ctx = gsap.context(() => {
    const targets = gsap.utils.toArray<HTMLElement>("[data-reveal]", root);

    if (!motion) {
      gsap.set(targets, { clearProps: "all", opacity: 1 });
      targets
        .filter((el) => el.dataset.reveal === "count")
        .forEach((el) => {
          el.textContent = formatCount(Number(el.dataset.countTo), el);
        });
      return;
    }

    targets.forEach((el) => {
      const kind = el.dataset.reveal ?? "fade";
      const delay = Number(el.dataset.revealDelay ?? 0);
      const start = el.dataset.revealStart ?? "top 86%";
      const trigger = { trigger: el, start, toggleActions: "play none none reverse" } as const;

      if (kind === "chars" || kind === "words" || kind === "lines") {
        const units = el.querySelectorAll<HTMLElement>(".split-unit");
        gsap.set(el, { opacity: 1 });
        if (!units.length) return;
        gsap.fromTo(
          units,
          { yPercent: 112 },
          {
            yPercent: 0,
            duration: kind === "lines" ? 1.05 : 0.9,
            ease: EASE,
            stagger: staggerFor(kind),
            delay,
            scrollTrigger: trigger,
          },
        );
        return;
      }

      if (kind === "track") {
        gsap.fromTo(
          el,
          { opacity: 0, letterSpacing: "0.45em" },
          { opacity: 1, letterSpacing: "", duration: 1.1, ease: EASE, delay, scrollTrigger: trigger },
        );
        return;
      }

      if (kind === "rule") {
        gsap.fromTo(
          el,
          { opacity: 1, scaleX: 0, transformOrigin: "0% 50%" },
          { scaleX: 1, duration: 1.2, ease: EASE, delay, scrollTrigger: trigger },
        );
        return;
      }

      if (kind === "count") {
        const to = Number(el.dataset.countTo ?? 0);
        const from = Number(el.dataset.countFrom ?? 0);
        const proxy = { v: from };
        gsap.set(el, { opacity: 1 });
        el.textContent = formatCount(from, el);
        gsap.to(proxy, {
          v: to,
          duration: 1.6,
          ease: "power3.out",
          delay,
          scrollTrigger: { trigger: el, start: "top 88%", toggleActions: "play none none none" },
          onUpdate: () => {
            el.textContent = formatCount(proxy.v, el);
          },
        });
        return;
      }

      if (kind === "marquee") {
        gsap.set(el, { opacity: 1 });
        gsap.fromTo(
          el,
          { xPercent: 4 },
          { xPercent: -8, ease: "none", scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true } },
        );
        return;
      }

      // fade (default)
      gsap.fromTo(
        el,
        { opacity: 0, y: 18 },
        { opacity: 1, y: 0, duration: 0.7, ease: "power3.out", delay, scrollTrigger: trigger },
      );
    });

    // Pinned panels drift up and fade while the camera travels on.
    gsap.utils.toArray<HTMLElement>("[data-stop-panel][data-exit]", root).forEach((panel) => {
      const stop = panel.closest<HTMLElement>("[data-stop]");
      if (!stop) return;
      const inner = panel.querySelector<HTMLElement>("[data-exit-target]") ?? panel;
      gsap.fromTo(
        inner,
        { opacity: 1, y: 0 },
        {
          opacity: 0,
          y: -60,
          ease: "power1.in",
          immediateRender: false,
          scrollTrigger: {
            trigger: stop,
            start: "bottom bottom",
            end: "bottom 40%",
            scrub: true,
            invalidateOnRefresh: true,
          },
        },
      );
    });
  }, root);

  document.documentElement.classList.add("motion-ready");
  return () => ctx.revert();
}

function formatCount(value: number, el: HTMLElement) {
  const decimals = Number(el.dataset.countDecimals ?? 0);
  return value.toFixed(decimals);
}
