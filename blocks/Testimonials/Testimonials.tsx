import { staggerProps } from "@/lib/anim";
import { bt } from "@/lib/block-text";
import { Media } from "@/lib/Media";
import { resp } from "@/lib/responsive";
import { Reveal } from "@/lib/Reveal";
import { surface, container, heading } from "@/lib/styles";
import type { Animation, Image, Responsive } from "@/lib/types";

export type TestimonialsProps = {
  /**
   * Section id — the HTML id attribute. In-page anchor links (#services)
   * point here. If empty, the attribute is not rendered at all.
   */
  anchorId?: string;
  title?: string;
  subtitle?: string;
  items: {
    quote: string;
    author: string;
    role?: string;
    /** A small round photo next to the name. With no alt text, the name is used. */
    photo?: Image;
    /** Stars out of 5, shown above the quote. Nothing is shown if not set. */
    rating?: number;
  }[];
  /** Number of columns on desktop. */
  columns?: 2 | 3;
  /** If omitted, it comes from the theme's density setting. */
  padding?: Responsive<number>;
  animation?: Animation;
  /** The site's language, passed in by Render. Used for built-in text. */
  lang?: string;
};

/** A rating as a whole number from 1 to 5, or null when there is none. */
function stars(rating: unknown): number | null {
  if (typeof rating !== "number" || !Number.isFinite(rating)) return null;
  const n = Math.round(rating);
  return n >= 1 && n <= 5 ? Math.min(5, n) : null;
}

// Tailwind classes must be plain strings — they cannot be built from a template.
const COLS: Record<number, string> = {
  2: "md:grid-cols-2",
  3: "sm:grid-cols-2 lg:grid-cols-3",
};

/** Testimonials — quote cards. Cards appear one after another. */
export function Testimonials({
  anchorId,
  title,
  subtitle,
  items,
  columns = 3,
  padding,
  animation,
  lang,
}: TestimonialsProps) {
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
              <h2
                className={`${heading} text-[length:var(--fs-h2)] text-balance`}
              >
                {title}
              </h2>
            ) : null}
            {subtitle ? (
              <p className="whitespace-pre-line max-w-[65ch] leading-[1.6] text-[length:var(--fs-body)] text-[color:var(--c-muted)]">
                {subtitle}
              </p>
            ) : null}
          </div>
        ) : null}

        <ul
          className={`grid gap-[var(--space-lg)] ${COLS[columns] ?? COLS[3]}`}
        >
          {items.map((item, i) => (
            <li key={item.author + i} {...staggerProps(animation, i)}>
              <figure
                className={`${surface} flex h-full flex-col gap-[calc(var(--space)*1.5)] p-[var(--space-lg)]`}
              >
                {stars(item.rating) !== null ? (
                  <p className="flex gap-[2px] text-[length:var(--fs-body)] leading-none text-[color:var(--c-primary)]">
                    <span aria-hidden="true">{"★".repeat(stars(item.rating)!) + "☆".repeat(5 - stars(item.rating)!)}</span>
                    <span className="sr-only">{bt(lang, "ratingOutOf", { n: stars(item.rating)! })}</span>
                  </p>
                ) : null}
                {item.quote ? (
                  <blockquote className="whitespace-pre-line leading-[1.6] text-[length:var(--fs-body)] text-[color:var(--c-fg)]">
                    {item.quote}
                  </blockquote>
                ) : null}
                {item.author || item.role ? (
                  <figcaption className="mt-auto flex items-center gap-[var(--space)]">
                    {item.photo?.src ? (
                      <Media
                        image={{ ...item.photo, alt: item.photo.alt || item.author }}
                        lang={lang}
                        className="h-12 w-12 shrink-0 rounded-full object-cover"
                        width={96}
                        height={96}
                        sizes="48px"
                      />
                    ) : null}
                    <span className="flex min-w-0 flex-col gap-[calc(var(--space)/4)]">
                    {item.author ? (
                      <span
                        className={`${heading} text-[length:var(--fs-body)]`}
                      >
                        {item.author}
                      </span>
                    ) : null}
                    {item.role ? (
                      <span className="text-[length:var(--fs-body)] text-[color:var(--c-muted)]">
                        {item.role}
                      </span>
                    ) : null}
                    </span>
                  </figcaption>
                ) : null}
              </figure>
            </li>
          ))}
        </ul>
      </Reveal>
    </section>
  );
}
