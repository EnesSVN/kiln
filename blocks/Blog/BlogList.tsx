import { staggerProps } from "@/lib/anim";
import { bt } from "@/lib/block-text";
import { Media } from "@/lib/Media";
import { formatDate } from "@/lib/posts";
import { resp } from "@/lib/responsive";
import { Reveal } from "@/lib/Reveal";
import { container, heading, surface } from "@/lib/styles";
import type { Animation, PostSummary, Responsive } from "@/lib/types";

export type BlogListProps = {
  /**
   * Section id — the HTML id attribute. In-page anchor links (#services)
   * point here. When empty, the attribute is not written at all.
   */
  anchorId?: string;
  title?: string;
  subtitle?: string;
  /** At most this many posts. 0 or empty: all. For "latest posts" on the home page. */
  limit?: number;
  /** grid: cards with covers. list: stacked rows, without covers. */
  layout?: "grid" | "list";
  /** Cover image on the cards. Grid layout only. */
  showCover?: boolean;
  /** When not set, it comes from the theme's density setting. */
  padding?: Responsive<number>;
  animation?: Animation;
  /** The site's language, passed by Render. For built-in text and dates. */
  lang?: string;
  /**
   * The posts — not this block's data in site.json; Render builds them from
   * the site's post pages and passes them in (lib/posts.ts). Newest first.
   */
  posts?: PostSummary[];
};

/**
 * Blog posts — the list of the site's post pages.
 *
 * Adding a post never touches this block: every page marked as a blog
 * post shows up here by itself. The link covers the whole card (the <a>
 * in the title stretches with ::after) but there is one link per post:
 * a screen reader hears each post once.
 */
export function BlogList({
  anchorId,
  title,
  subtitle,
  limit,
  layout = "grid",
  showCover = true,
  padding,
  animation,
  lang,
  posts = [],
}: BlogListProps) {
  const list = limit && limit > 0 ? posts.slice(0, limit) : posts;
  const line = layout === "list";
  // With a section title, post titles sit under it (h3); otherwise h2.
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
          <p className="text-[length:var(--fs-body)] text-[color:var(--c-muted)]">{bt(lang, "noPosts")}</p>
        ) : (
          <ul
            className={
              line
                ? "flex max-w-[820px] flex-col divide-y divide-[var(--c-border)]"
                : "grid gap-[var(--space-lg)] sm:grid-cols-2 lg:grid-cols-3"
            }
          >
            {list.map((post, i) => (
              <li
                key={post.slug}
                className={
                  line
                    ? "relative flex flex-col gap-2 py-[var(--space)] first:pt-0 md:flex-row md:gap-[var(--space-lg)]"
                    : `${surface} relative flex flex-col overflow-hidden`
                }
                {...staggerProps(animation, i)}
              >
                {/* A post without a cover gets no placeholder: a box saying
                    "no image" is not something to show a visitor. */}
                {!line && showCover && post.cover ? (
                  <div>
                    <Media
                      image={post.cover}
                      lang={lang}
                      className="aspect-[16/9] w-full object-cover"
                      width={1600}
                      height={900}
                      sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw"
                    />
                  </div>
                ) : null}
                {line ? dateText(post.date, lang, "md:w-40 md:shrink-0 md:pt-1") : null}
                <div className={`flex flex-col gap-2 ${line ? "md:flex-1" : "p-[var(--space)]"}`}>
                  {line ? null : dateText(post.date, lang)}
                  <HeadingTag className={`${heading} text-[length:var(--fs-h3)] text-balance`}>
                    {/* The link's ::after covers the whole card, so the card is clickable.
                        The focus ring is drawn INSIDE that layer (negative offset): drawn
                        outside, the card's overflow-hidden clipped it completely and keyboard
                        visitors could not see which card they were on. */}
                    <a
                      href={post.href}
                      className="after:absolute after:inset-0 hover:text-[color:var(--c-primary)] focus-visible:outline-none focus-visible:after:rounded-[var(--radius)] focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-[var(--c-primary)]"
                    >
                      {post.title}
                    </a>
                  </HeadingTag>
                  {post.excerpt ? (
                    <p className="max-w-[65ch] leading-[1.6] text-[length:var(--fs-body)] text-[color:var(--c-muted)]">
                      {post.excerpt}
                    </p>
                  ) : null}
                  {/* A visual cue only; the link is already on the title, so it is not read twice. */}
                  <span aria-hidden="true" className="text-[length:var(--fs-body)] font-medium text-[color:var(--c-primary)]">
                    {bt(lang, "readMore")} →
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Reveal>
    </section>
  );
}

function dateText(date: string, lang: string | undefined, extra = "") {
  return (
    <time dateTime={date} className={`text-[length:var(--fs-body)] text-[color:var(--c-muted)] ${extra}`}>
      {formatDate(date, lang)}
    </time>
  );
}
