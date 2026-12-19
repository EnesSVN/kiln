import { resp } from "@/lib/responsive";
import { Media } from "@/lib/Media";
import { Reveal } from "@/lib/Reveal";
import { SplitText } from "@/lib/SplitText";
import { btnPrimary, container, frame, heading } from "@/lib/styles";
import type { Animation, Image, Link, Responsive } from "@/lib/types";

/* A link with an empty address is NOT rendered. Clicking href="" reloads
   the page: visitors pressed a dead button and thought nothing happened.
   If there is a label but no address, the link is left out entirely. */

export type HeroSplitProps = {
  /**
   * Section id — the HTML id attribute. In-page anchor links (#services)
   * point here. If empty, the attribute is not rendered at all.
   */
  anchorId?: string;
  title: string;
  subtitle?: string;
  image: Image;
  cta?: Link;
  /** If omitted, it comes from the theme's density setting. */
  padding?: Responsive<number>;
  animation?: Animation;
  /** The site's language, passed in by Render. Used for built-in text. */
  lang?: string;
};

/** Hero — Split: text on the left, image on the right. The page's only h1 is here. */
export function HeroSplit({
  anchorId,
  title,
  subtitle,
  image,
  cta,
  padding,
  animation,
  lang,
}: HeroSplitProps) {
  return (
    // Without a padding prop it is inherited from the theme; --pad-section
    // changes per breakpoint depending on density (see app/tokens.css).
    <section
      id={anchorId || undefined}
      className={`bg-[var(--c-bg)] ${padding === undefined ? "p-[var(--pad-section)]" : resp(padding, "p")}`}
    >
      <div className={`${container} grid items-center gap-[var(--space-lg)] md:grid-cols-2`}>
        <Reveal anim={animation} className="flex flex-col items-start gap-[var(--space)]">
          {/* An empty heading used to render an empty <h1>: a 75px invisible
              gap on the page and an empty heading element in the markup. */}
          {title ? (
            <h1 className={`${heading} text-[length:var(--fs-h1)] text-balance`}>
              <SplitText text={title} anim={animation} />
            </h1>
          ) : null}

          {subtitle ? (
            <p className="whitespace-pre-line max-w-[65ch] text-[length:var(--fs-body)] leading-[1.6] text-pretty text-[color:var(--c-muted)]">
              {subtitle}
            </p>
          ) : null}

          {cta?.label && cta.href ? (
            <a
              href={cta.href}
              className={btnPrimary}
            >
              {cta.label}
            </a>
          ) : null}
        </Reveal>

        <Reveal
          anim={animation}
          className={frame}
        >
          {/* The hero image is the LCP element: lazy loading delayed its discovery. */}
          <Media
            image={image}
            lang={lang}
            className="aspect-[16/9] w-full object-cover"
            width={1600}
            height={900}
            sizes="(min-width: 1200px) 600px, (min-width: 768px) 50vw, 100vw"
            eager
          />
        </Reveal>
      </div>
    </section>
  );
}
