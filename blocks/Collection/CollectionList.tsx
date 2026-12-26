import { staggerProps } from "@/lib/anim";
import { bt } from "@/lib/block-text";
import { Media } from "@/lib/Media";
import { resp } from "@/lib/responsive";
import { Reveal } from "@/lib/Reveal";
import { container, heading, surface } from "@/lib/styles";
import type { Animation, CollectionCard, Responsive } from "@/lib/types";

export type CollectionListProps = {
  /**
   * Section id — the HTML id attribute. In-page anchor links (#services)
   * point here. When empty, the attribute is not written at all.
   */
  anchorId?: string;
  /** The collection's name (its folder under content/collections). */
  collection?: string;
  title?: string;
  subtitle?: string;
  /** At most this many entries. 0 or empty: all. */
  limit?: number;
  /** grid: cards. list: stacked rows, without pictures. */
  layout?: "grid" | "list";
  /** When not set, it comes from the theme's density setting. */
  padding?: Responsive<number>;
  animation?: Animation;
  /** The site's language, passed by Render. For built-in text, dates and numbers. */
  lang?: string;
  /**
   * The entries as cards — not this block's data in site.json; Render
   * builds them from the collection (lib/collections.ts).
   */
  cards?: CollectionCard[];
};

/**
 * Collection — the entries of one collection as cards or rows.
 *
 * Adding an entry never touches this block: a new file under
 * content/collections/<name>/ shows up by itself. An entry with a link
 * makes its whole card clickable, with one link per entry.
 */
export function CollectionList({
  anchorId,
  title,
  subtitle,
  limit,
  layout = "grid",
  padding,
  animation,
  lang,
  cards = [],
}: CollectionListProps) {
  const list = limit && limit > 0 ? cards.slice(0, limit) : cards;
  const line = layout === "list";
  const HeadingTag = title ? "h3" : "h2";
  return (
    <section
      id={anchorId || undefined}
      className={`bg-[var(--c-bg)] ${padding === undefined ? "p-[var(--pad-section)]" : resp(padding, "p")}`}
    >
      <Reveal anim={animation} className={`${container} flex flex-col gap-[var(--space-lg)]`}>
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

        {list.length === 0 ? (
          <p className="text-[length:var(--fs-body)] text-[color:var(--c-muted)]">{bt(lang, "noEntries")}</p>
        ) : (
          <ul
            className={
              line
                ? "flex max-w-[820px] flex-col divide-y divide-[var(--c-border)]"
                : "grid gap-[var(--space-lg)] sm:grid-cols-2 lg:grid-cols-3"
            }
          >
            {list.map((card, i) => (
              <li
                key={card.slug}
                className={
                  line
                    ? "relative flex flex-col gap-2 py-[var(--space)] first:pt-0"
                    : `${surface} relative flex flex-col overflow-hidden`
                }
                {...staggerProps(animation, i)}
              >
                {!line && card.image ? (
                  <div>
                    <Media
                      image={card.image}
                      lang={lang}
                      className="aspect-[4/3] w-full object-cover"
                      width={1200}
                      height={900}
                      sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw"
                    />
                  </div>
                ) : null}
                <div className={`flex flex-col gap-2 ${line ? "" : "p-[var(--space)]"}`}>
                  <HeadingTag className={`${heading} text-[length:var(--fs-h3)] text-balance [overflow-wrap:anywhere]`}>
                    {card.href ? (
                      <a
                        href={card.href}
                        className="after:absolute after:inset-0 hover:text-[color:var(--c-primary)] focus-visible:outline-none focus-visible:after:rounded-[var(--radius)] focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-[var(--c-primary)]"
                      >
                        {card.title}
                      </a>
                    ) : (
                      card.title
                    )}
                  </HeadingTag>
                  {card.text ? (
                    <p className="whitespace-pre-line max-w-[65ch] leading-[1.6] text-[length:var(--fs-body)] text-[color:var(--c-muted)]">
                      {card.text}
                    </p>
                  ) : null}
                  {card.details.length ? (
                    <dl className="flex flex-col gap-1 text-[length:var(--fs-body)]">
                      {card.details.map((d, i) => (
                        <div key={`${i}-${d.label}`} className="flex flex-wrap gap-x-2">
                          <dt className="text-[color:var(--c-muted)]">{d.label}</dt>
                          <dd className="font-medium text-[color:var(--c-fg)]">{d.value}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Reveal>
    </section>
  );
}
