import { resp } from "@/lib/responsive";
import { Media } from "@/lib/Media";
import { Reveal } from "@/lib/Reveal";
import { SplitText } from "@/lib/SplitText";
import { btnPrimary, btnSecondary, container, heading } from "@/lib/styles";
import type { Animation, Image, Link, Responsive } from "@/lib/types";

/* A link with an empty address is NOT rendered. Clicking href="" reloads
   the page: visitors pressed a dead button and thought nothing happened.
   If there is a label but no address, the link is left out entirely. */

export type HeroFullProps = {
  /**
   * Section id — the HTML id attribute. In-page anchor links (#services)
   * point here. If empty, the attribute is not rendered at all.
   */
  anchorId?: string;
  title: string;
  subtitle?: string;
  /** Full-width background. The source image should be 16/9. */
  image: Image;
  cta?: Link;
  secondaryCta?: Link;
  /** If omitted, it comes from the theme's density setting. */
  padding?: Responsive<number>;
  animation?: Animation;
  /** The site's language, passed in by Render. Used for built-in text. */
  lang?: string;
};

/**
 * Hero — Full-bleed image: image in the background, text on top.
 *
 * The scrim is not fixed black but the theme's background color, so the
 * text stays readable on both dark and light themes. No shadows.
 */
export function HeroFull({
  anchorId,
  title,
  subtitle,
  image,
  cta,
  secondaryCta,
  padding,
  animation,
  lang,
}: HeroFullProps) {
  return (
    <section
      id={anchorId || undefined}
      className={`relative isolate flex min-h-[min(56.25vw,680px)] items-center bg-[var(--c-bg)] ${padding === undefined ? "p-[var(--pad-section)]" : resp(padding, "p")}`}
    >
      {/* The hero image is the LCP element: lazy loading delayed its discovery. */}
      <Media
        image={image}
        lang={lang}
        className="absolute inset-0 -z-20 h-full w-full object-cover"
        width={1600}
        height={900}
        sizes="100vw"
        eager
      />
      {/* A scrim in the theme color keeps the text readable */}
      <div
        aria-hidden="true"
        data-scrim=""
        className="absolute inset-0 -z-10 bg-[var(--c-bg)] opacity-80 md:opacity-90 md:[mask-image:linear-gradient(to_right,#000_35%,transparent_95%)]"
      />

      <Reveal
        anim={animation}
        className={`${container} flex flex-col items-start gap-[var(--space)]`}
      >
        {title ? (
          <h1 className={`${heading} max-w-[20ch] text-[length:var(--fs-h1)] text-balance`}>
            <SplitText text={title} anim={animation} />
          </h1>
        ) : null}

        {subtitle ? (
          <p className="whitespace-pre-line max-w-[65ch] text-[length:var(--fs-body)] leading-[1.6] text-pretty text-[color:var(--c-fg)]">
            {subtitle}
          </p>
        ) : null}

        {(cta?.label && cta.href) || (secondaryCta?.label && secondaryCta.href) ? (
          <div className="flex flex-wrap gap-[var(--space)]">
            {cta?.label && cta.href ? (
              <a href={cta.href} className={btnPrimary}>
                {cta.label}
              </a>
            ) : null}
            {secondaryCta?.label && secondaryCta.href ? (
              <a href={secondaryCta.href} className={btnSecondary.replace("bg-transparent", "bg-[var(--c-bg)]")}>
                {secondaryCta.label}
              </a>
            ) : null}
          </div>
        ) : null}
      </Reveal>
    </section>
  );
}
