import { staggerProps } from "@/lib/anim";
import { resp } from "@/lib/responsive";
import { Media } from "@/lib/Media";
import { Reveal } from "@/lib/Reveal";
import { type ImageRatio, ratioClass, ratioSize } from "@/lib/image-ratio";
import { frame, container, heading } from "@/lib/styles";
import type { Animation, Image, Responsive } from "@/lib/types";

export type FeaturesProps = {
  /**
   * Section id — the HTML id attribute. In-page anchor links (#services)
   * point here. If empty, the attribute is not rendered at all.
   */
  anchorId?: string;
  title?: string;
  subtitle?: string;
  items: { title: string; text: string; image: Image }[];
  /**
   * Which side the images are on (from md up): taking turns (the first on
   * the right), all on the left or all on the right.
   */
  imagePosition?: "alternate" | "left" | "right";
  /** The images' shape. 4/3 if not set. */
  imageRatio?: ImageRatio;
  /** If omitted, it comes from the theme's density setting. */
  padding?: Responsive<number>;
  animation?: Animation;
  /** The site's language, passed in by Render. Used for built-in text. */
  lang?: string;
};

/**
 * Features — alternating rows of text + image (zig-zag).
 *
 * The text column is NOT vertically centered (items-start): the 4/3 image
 * is much taller than the text, and centering left the text floating. The
 * columns are not equal either (1fr / 1.2fr) — image a bit wider, text a
 * bit narrower.
 *
 * On odd rows the image moves to the left. Order holds on mobile: every
 * row collapses to one column and the text always comes before the image.
 */
export function Features({
  anchorId,
  title,
  subtitle,
  items,
  imagePosition,
  imageRatio,
  padding,
  animation,
  lang,
}: FeaturesProps) {
  const size = ratioSize(imageRatio, "4/3", 800);
  // With no section title the card titles are h2, so the outline does not jump from h1 to h3.
  const CardHeading = title ? "h3" : "h2";

  return (
    <section
      id={anchorId || undefined}
      className={`bg-[var(--c-bg)] ${padding === undefined ? "p-[var(--pad-section)]" : resp(padding, "p")}`}
    >
      <Reveal
        anim={animation}
        className={`${container} flex flex-col gap-[var(--space-lg)]`}
      >
        {title || subtitle ? (
          <div className="flex flex-col gap-[var(--space)]">
            {title ? (
              <h2 className={`${heading} text-[length:var(--fs-h2)] text-balance`}>{title}</h2>
            ) : null}
            {subtitle ? (
              <p className="whitespace-pre-line max-w-[65ch] leading-[1.6] text-[length:var(--fs-body)] text-[color:var(--c-muted)]">
                {subtitle}
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="flex flex-col gap-[var(--space-lg)]">
          {items.map((item, i) => {
            const flipped = imagePosition === "left" ? true : imagePosition === "right" ? false : i % 2 === 1;
            return (
              <article
                key={item.title + i}
                // The image always sits in the wide column: when only the order
                // changed, reversed rows put the image in the narrow column and its
                // size changed from row to row.
                className={`grid items-start gap-[var(--space-lg)] md:items-center ${flipped ? "md:grid-cols-[1.2fr_1fr]" : "md:grid-cols-[1fr_1.2fr]"}`}
                {...staggerProps(animation, i)}
              >
                <div
                  className={`flex flex-col gap-[var(--space)] ${flipped ? "md:order-2" : ""}`}
                >
                  {item.title ? (
                    <CardHeading className={`${heading} text-[length:var(--fs-h3)]`}>{item.title}</CardHeading>
                  ) : null}
                  {item.text ? (
                    <p className="whitespace-pre-line max-w-[65ch] leading-[1.6] text-[length:var(--fs-body)] text-[color:var(--c-muted)]">
                      {item.text}
                    </p>
                  ) : null}
                </div>

                <div className={`${frame} ${flipped ? "md:order-1" : ""}`}>
                  <Media
                    image={item.image}
                    lang={lang}
                    className={`${ratioClass(imageRatio, "4/3")} w-full object-cover`}
                    width={size.width}
                    height={size.height}
                    sizes="(min-width: 1200px) 650px, (min-width: 768px) 55vw, 100vw"
                  />
                </div>
              </article>
            );
          })}
        </div>
      </Reveal>
    </section>
  );
}
