import { resp } from "@/lib/responsive";
import { Reveal } from "@/lib/Reveal";
import { SplitText } from "@/lib/SplitText";
import { btnPrimary, btnSecondary, container, heading } from "@/lib/styles";
import type { Animation, Link, Responsive } from "@/lib/types";

/* A link with an empty address is NOT rendered. Clicking href="" reloads
   the page: visitors pressed a dead button and thought nothing happened.
   If there is a label but no address, the link is left out entirely. */

export type HeroTextProps = {
  /**
   * Section id — the HTML id attribute. In-page anchor links (#services)
   * point here. If empty, the attribute is not rendered at all.
   */
  anchorId?: string;
  title: string;
  subtitle?: string;
  /** If the label is empty, no button is rendered. */
  cta?: Link;
  secondaryCta?: Link;
  /** If omitted, it comes from the theme's density setting. */
  padding?: Responsive<number>;
  animation?: Animation;
};

/** Hero — Text only: no image, centered text + two buttons. */
export function HeroText({
  anchorId,
  title,
  subtitle,
  cta,
  secondaryCta,
  padding,
  animation,
}: HeroTextProps) {
  return (
    <section
      id={anchorId || undefined}
      className={`bg-[var(--c-bg)] ${padding === undefined ? "p-[var(--pad-section)]" : resp(padding, "p")}`}
    >
      <Reveal
        anim={animation}
        className={`${container} flex flex-col items-center gap-[var(--space)] text-center`}
      >
        {title ? (
          <h1 className={`${heading} max-w-[22ch] text-[length:var(--fs-h1)] text-balance`}>
            <SplitText text={title} anim={animation} />
          </h1>
        ) : null}

        {subtitle ? (
          <p className="whitespace-pre-line max-w-[65ch] text-[length:var(--fs-body)] leading-[1.6] text-pretty text-[color:var(--c-muted)]">
            {subtitle}
          </p>
        ) : null}

        {(cta?.label && cta.href) || (secondaryCta?.label && secondaryCta.href) ? (
          <div className="flex flex-wrap justify-center gap-[var(--space)]">
            {cta?.label && cta.href ? (
              <a href={cta.href} className={btnPrimary}>
                {cta.label}
              </a>
            ) : null}
            {secondaryCta?.label && secondaryCta.href ? (
              <a href={secondaryCta.href} className={btnSecondary}>
                {secondaryCta.label}
              </a>
            ) : null}
          </div>
        ) : null}
      </Reveal>
    </section>
  );
}
