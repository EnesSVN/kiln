import { staggerProps } from "@/lib/anim";
import { resp } from "@/lib/responsive";
import { Media } from "@/lib/Media";
import { Reveal } from "@/lib/Reveal";
import { container } from "@/lib/styles";
import type { Animation, Image, Responsive } from "@/lib/types";

export type LogoStripProps = {
  /**
   * Section id — the HTML id attribute. In-page anchor links (#services)
   * point here. If empty, the attribute is not rendered at all.
   */
  anchorId?: string;
  /** Short label above the strip: "Companies we work with". */
  title?: string;
  /** The alt text should be the company name — the logo stands in for text. */
  logos: { image: Image; href?: string }[];
  /** If omitted, it comes from the theme's density setting (thin band spacing). */
  padding?: Responsive<number>;
  animation?: Animation;
  /** The site's language, passed in by Render. Used for built-in text. */
  lang?: string;
};

/**
 * Logo strip — client or partner logos in a single row.
 *
 * A thin band: spacing comes from --pad-band, not the section spacing.
 * Logos are sized by height (width is free) because their proportions
 * differ a lot; a fixed box would shrink wide logos.
 * Colours are left alone (no grey filter): a logo keeps the company's colours.
 */
export function LogoStrip({ anchorId, title, logos, padding, animation, lang }: LogoStripProps) {
  return (
    <section
      id={anchorId || undefined}
      className={`bg-[var(--c-bg)] ${padding === undefined ? "p-[var(--pad-band)]" : resp(padding, "p")}`}
    >
      <Reveal anim={animation} className={`${container} flex flex-col items-center gap-[var(--space-lg)]`}>
        {title ? (
          <p className="text-center text-[length:var(--fs-body)] text-[color:var(--c-muted)]">{title}</p>
        ) : null}
        <ul className="flex flex-wrap items-center justify-center gap-x-[calc(var(--space-lg)*1.5)] gap-y-[var(--space-lg)]">
          {logos.map((logo, i) => {
            const image = (
              <Media
                image={logo.image}
                lang={lang}
                className="h-10 w-auto max-w-[160px] object-contain"
                width={160}
                height={40}
                sizes="160px"
              />
            );
            return (
              <li key={(logo.image?.src ?? "") + i} {...staggerProps(animation, i)}>
                {logo.href ? (
                  <a href={logo.href} className="inline-flex min-h-[44px] items-center transition-opacity hover:opacity-80">
                    {image}
                  </a>
                ) : (
                  image
                )}
              </li>
            );
          })}
        </ul>
      </Reveal>
    </section>
  );
}
