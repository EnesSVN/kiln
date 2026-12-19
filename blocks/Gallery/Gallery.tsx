import { staggerProps } from "@/lib/anim";
import { resp } from "@/lib/responsive";
import { Media, gridSizes } from "@/lib/Media";
import { Reveal } from "@/lib/Reveal";
import { frame, container, heading } from "@/lib/styles";
import type { Animation, Image, Responsive } from "@/lib/types";

export type GalleryProps = {
  /**
   * Section id — the HTML id attribute. In-page anchor links (#services)
   * point here. If empty, the attribute is not rendered at all.
   */
  anchorId?: string;
  title?: string;
  subtitle?: string;
  items: Image[];
  /** Number of columns on desktop. */
  columns?: 2 | 3 | 4;
  /** If omitted, it comes from the theme's density setting. */
  padding?: Responsive<number>;
  animation?: Animation;
  /** The site's language, passed in by Render. Used for built-in text. */
  lang?: string;
};

// Tailwind classes must be plain strings — they cannot be built from a template.
const COLS: Record<number, string> = {
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-2 lg:grid-cols-3",
  4: "sm:grid-cols-2 lg:grid-cols-4",
};

/** Gallery — an even grid of 1/1 squares. Images appear one after another. */
export function Gallery({
  anchorId,
  title,
  subtitle,
  items,
  columns = 3,
  padding,
  animation,
  lang,
}: GalleryProps) {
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

        <ul className={`grid gap-[var(--space-lg)] ${COLS[columns] ?? COLS[3]}`}>
          {items.map((item, i) => (
            <li
              key={item.src + i}
              className={frame}
              {...staggerProps(animation, i)}
            >
              <Media
                image={item}
                lang={lang}
                className="aspect-square w-full object-cover"
                sizes={gridSizes(columns)}
                width={800}
                height={800}
              />
            </li>
          ))}
        </ul>
      </Reveal>
    </section>
  );
}
