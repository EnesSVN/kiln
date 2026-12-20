import { resp } from "@/lib/responsive";
import { Media } from "@/lib/Media";
import { Reveal } from "@/lib/Reveal";
import { type ImageRatio, ratioClass, ratioSize } from "@/lib/image-ratio";
import { btnPrimary, container, frame, heading } from "@/lib/styles";
import type { Animation, Image, Link, Responsive } from "@/lib/types";

export type AboutProps = {
  /**
   * Section id — the HTML id attribute. In-page anchor links (#services)
   * point here. If empty, the attribute is not rendered at all.
   */
  anchorId?: string;
  /** Small label above the title: "About us". Not rendered if empty. */
  eyebrow?: string;
  title?: string;
  /** Line breaks are kept; an empty line reads as a paragraph break. */
  text?: string;
  image: Image;
  /** Where the image sits on desktop. On mobile the image is always below the text. */
  imagePosition?: "left" | "right";
  /** The image's shape. 4/5 if not set. */
  imageRatio?: ImageRatio;
  /** If the label is empty, no button is rendered. */
  cta?: Link;
  /** If omitted, it comes from the theme's density setting. */
  padding?: Responsive<number>;
  animation?: Animation;
  /** The site's language, passed in by Render. Used for built-in text. */
  lang?: string;
};

/**
 * About — one piece of text with a tall image beside it.
 *
 * Unlike Features, which lists short strips, this tells a single story.
 * The text can run to a few paragraphs, so the image is tall (4/5) and the
 * text column is centred vertically.
 */
export function About({
  anchorId,
  eyebrow,
  title,
  text,
  image,
  imagePosition = "right",
  imageRatio,
  cta,
  padding,
  animation,
  lang,
}: AboutProps) {
  const imageLeft = imagePosition === "left";
  const size = ratioSize(imageRatio, "4/5", 800);

  return (
    <section
      id={anchorId || undefined}
      className={`bg-[var(--c-bg)] ${padding === undefined ? "p-[var(--pad-section)]" : resp(padding, "p")}`}
    >
      <Reveal
        anim={animation}
        className={`${container} grid items-center gap-[var(--space-lg)] md:grid-cols-2`}
      >
        <div className={`flex flex-col gap-[var(--space)] ${imageLeft ? "md:order-2" : ""}`}>
          {eyebrow ? (
            <p className="text-[length:var(--fs-body)] font-medium text-[color:var(--c-primary)]">{eyebrow}</p>
          ) : null}
          {title ? (
            <h2 className={`${heading} text-[length:var(--fs-h2)] text-balance`}>{title}</h2>
          ) : null}
          {/* One <p>, not split: the editor swaps this field for an element you
              can type into on the canvas, so it cannot be handled as a string. */}
          {text ? (
            <p className="max-w-[65ch] whitespace-pre-line leading-[1.6] text-[length:var(--fs-body)] text-[color:var(--c-muted)]">
              {text}
            </p>
          ) : null}
          {cta?.label && cta.href ? (
            <a href={cta.href} className={`${btnPrimary} mt-[var(--space)] self-start`}>
              {cta.label}
            </a>
          ) : null}
        </div>

        <div className={`${frame} ${imageLeft ? "md:order-1" : ""}`}>
          <Media
            image={image}
            lang={lang}
            className={`${ratioClass(imageRatio, "4/5")} w-full object-cover`}
            width={size.width}
            height={size.height}
            sizes="(min-width: 768px) 50vw, 100vw"
          />
        </div>
      </Reveal>
    </section>
  );
}
