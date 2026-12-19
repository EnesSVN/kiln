import { resp } from "@/lib/responsive";
import { Reveal } from "@/lib/Reveal";
import { btnPrimary, container, heading } from "@/lib/styles";
import type { Animation, Link, Responsive } from "@/lib/types";

/* A link with an empty address is NOT rendered. Clicking href="" reloads
   the page: visitors pressed a dead button and thought nothing happened.
   If there is a label but no address, the link is left out entirely. */

export type CTAProps = {
  /**
   * Section id — the HTML id attribute. In-page anchor links (#services)
   * point here. If empty, the attribute is not rendered at all.
   */
  anchorId?: string;
  title: string;
  /** If the label is empty, no button is rendered. */
  cta?: Link;
  /** If omitted, it comes from the theme's density setting. */
  padding?: Responsive<number>;
  animation?: Animation;
};

/**
 * CTA band — one-line heading + button, a full-width tinted band.
 *
 * The background uses the same token as card surfaces (--c-surface): no
 * border, no shadow, the band stands apart from the page by tone alone.
 */
export function CTA({ anchorId, title, cta, padding, animation }: CTAProps) {
  return (
    <section
      id={anchorId || undefined}
      className={`bg-[var(--c-surface)] ${padding === undefined ? "p-[var(--pad-section)]" : resp(padding, "p")}`}
    >
      <Reveal
        anim={animation}
        className={`${container} flex flex-col items-start justify-between gap-[var(--space-lg)] md:flex-row md:items-center`}
      >
        {title ? (
          <h2 className={`${heading} max-w-[30ch] text-[length:var(--fs-h2)] text-balance`}>
            {title}
          </h2>
        ) : null}

        {cta?.label && cta.href ? (
          <a href={cta.href} className={`${btnPrimary} shrink-0`}>
            {cta.label}
          </a>
        ) : null}
      </Reveal>
    </section>
  );
}
