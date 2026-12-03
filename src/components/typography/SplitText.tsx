import { createElement, type CSSProperties, type ReactNode } from "react";

type By = "chars" | "words" | "lines";

type Props = {
  /** Plain text (used for words/chars, and as the accessible label). */
  text?: string;
  /** Explicit lines for `lines` splitting. */
  lines?: string[];
  by?: By;
  as?: "h1" | "h2" | "h3" | "p" | "span" | "div";
  className?: string;
  id?: string;
  /** Run the CSS entrance (hero) instead of a scroll-triggered GSAP reveal. */
  intro?: boolean;
  introDelay?: number;
  revealDelay?: number;
  children?: ReactNode;
};

/**
 * Accessible split text. Screen readers get the full string once (sr-only);
 * the visual copy is split into masked units that GSAP (or CSS for the hero)
 * animates. Works in server components — no client JS required.
 */
export function SplitText({ text, lines, by = "lines", as = "span", className, id, intro, introDelay = 0, revealDelay, children }: Props) {
  const full = text ?? lines?.join(" ") ?? "";
  let i = 0;
  const unit = (content: string, key: string, unitClass = "") => {
    const style = intro ? ({ "--i": i++, "--d": `${introDelay}s` } as CSSProperties) : undefined;
    return (
      <span className="split-mask" key={key}>
        <span className={`split-unit ${intro ? "intro-unit" : ""} ${unitClass}`} style={style}>
          {content}
        </span>
      </span>
    );
  };

  let visual: ReactNode;
  if (by === "lines") {
    const source = lines ?? [full];
    visual = source.map((line, li) => (
      <span className="split-line" key={li} style={{ display: "block" }}>
        {unit(line, `l${li}`)}
      </span>
    ));
  } else if (by === "words") {
    const words = full.split(" ");
    visual = words.map((w, wi) => (
      <span key={wi}>
        {unit(w, `w${wi}`)}
        {wi < words.length - 1 ? " " : null}
      </span>
    ));
  } else {
    const source = lines ?? [full];
    visual = source.map((line, li) => (
      <span className="split-line" key={li} style={{ display: "block" }}>
        {line.split(" ").map((word, wi, arr) => (
          <span key={wi}>
            <span className="split-word">{[...word].map((ch, ci) => unit(ch, `c${li}-${wi}-${ci}`))}</span>
            {wi < arr.length - 1 ? " " : null}
          </span>
        ))}
      </span>
    ));
  }

  return createElement(
    as,
    {
      className,
      id,
      "data-reveal": intro ? undefined : by,
      "data-reveal-delay": revealDelay,
    },
    <span className="sr-only">{full}</span>,
    <span aria-hidden="true">{visual}</span>,
    children,
  );
}
