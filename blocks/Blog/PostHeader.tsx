import { Media } from "@/lib/Media";
import { formatDate } from "@/lib/posts";
import { resp } from "@/lib/responsive";
import { Reveal } from "@/lib/Reveal";
import { frame, heading } from "@/lib/styles";
import type { Animation, Image, Link, PostSummary, Responsive } from "@/lib/types";

export type PostHeaderProps = {
  /**
   * Section id — the HTML id attribute. In-page anchor links (#services)
   * point here. If empty, the attribute is not rendered at all.
   */
  anchorId?: string;
  /** Link back to the list of posts. Not shown when its label or address is empty. */
  backLink?: Link;
  /** Cover image. The card in the blog list shows it too. */
  cover?: Image;
  /** When not set, it comes from the theme's density setting. */
  padding?: Responsive<number>;
  animation?: Animation;
  /** The site's language, passed by Render. For the date. */
  lang?: string;
  /**
   * The current page's post details — the title is the page name, the
   * summary its description, the date the post date. Render passes it
   * (lib/posts.ts); on a page that is not a post it is empty and the block
   * renders nothing.
   */
  post?: PostSummary;
};

/**
 * Post header — the top of a post page: date, title, summary and cover.
 *
 * The title and summary are not fields of this block but the page's name
 * and description: the same text appears in the list, the browser tab and
 * the share card; written separately, one would change and the other go
 * stale.
 *
 * The page's only <h1> is here. The text column is as wide as the post
 * body (Article); the cover is a little wider.
 */
export function PostHeader({ anchorId, backLink, cover, padding, animation, lang, post }: PostHeaderProps) {
  if (!post) return null;

  return (
    // Not <header>: a top-level <header> counts as the site's banner region
    // for screen readers, and that role belongs to the menu.
    <section
      id={anchorId || undefined}
      className={`bg-[var(--c-bg)] ${padding === undefined ? "p-[var(--pad-section)]" : resp(padding, "p")}`}
    >
      <Reveal anim={animation} className="mx-auto flex w-full max-w-[960px] flex-col gap-[var(--space-lg)]">
        <div className="mx-auto flex w-full max-w-[68ch] flex-col gap-[var(--space)]">
          {backLink?.label && backLink.href ? (
            <a
              href={backLink.href}
              className="inline-flex min-h-[44px] items-center self-start text-[length:var(--fs-body)] text-[color:var(--c-muted)] transition-colors hover:text-[color:var(--c-primary)]"
            >
              <span aria-hidden="true">←&nbsp;</span>
              {backLink.label}
            </a>
          ) : null}
          {post.date ? (
            <time dateTime={post.date} className="text-[length:var(--fs-body)] text-[color:var(--c-muted)]">
              {formatDate(post.date, lang)}
            </time>
          ) : null}
          <h1 className={`${heading} text-[length:var(--fs-h1)] text-balance`}>{post.title}</h1>
          {post.excerpt ? (
            <p className="leading-[1.6] text-[length:var(--fs-h3)] text-pretty text-[color:var(--c-muted)]">
              {post.excerpt}
            </p>
          ) : null}
        </div>
        {cover?.src ? (
          <div className={frame}>
            <Media
              image={cover}
              lang={lang}
              className="aspect-[16/9] w-full object-cover"
              width={1600}
              height={900}
              sizes="(min-width: 960px) 960px, 100vw"
              eager
            />
          </div>
        ) : null}
      </Reveal>
    </section>
  );
}
