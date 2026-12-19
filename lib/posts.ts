import type { Image, Page, PostSummary } from "./types";

/**
 * The list of blog posts — built from the post pages.
 *
 * A post is not separate data but a page whose `post` field is set: it has
 * its own address, title and description, and its blocks are edited like
 * any page. The list block and the post header block get these summaries
 * from Render; no second copy is written to site.json.
 *
 * The cover comes from the post's "Post header" block, so the image is
 * chosen once.
 *
 * @param href  the post's address; the preview passes its own addresses.
 */
export function postSummaries(
  pages: Page[],
  href: (slug: string) => string = (slug) => `/${slug}`,
): PostSummary[] {
  return pages
    .filter((p) => p.slug && p.post)
    .map((p) => {
      const excerpt = p.description?.trim();
      const coverImage = coverOf(p);
      return {
        slug: p.slug,
        href: href(p.slug),
        title: p.title,
        date: p.post!.date,
        ...(excerpt ? { excerpt } : {}),
        ...(coverImage ? { cover: coverImage } : {}),
      };
    })
    // Newest first; posts from the same day keep the page order.
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

function coverOf(page: Page): Image | undefined {
  const title = page.nodes.find((n) => n.type === "PostHeader");
  const cover = title?.props.cover as Partial<Image> | undefined;
  if (!cover || typeof cover.src !== "string" || !cover.src.trim()) return undefined;
  return cover as Image;
}

/**
 * "2026-03-14" -> "14 Mart 2026" / "March 14, 2026".
 *
 * Time zone is UTC: the date has no time; read in local time it would
 * slip back a day on a server behind UTC.
 */
export function formatDate(date: string, lang?: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return date;
  try {
    return new Intl.DateTimeFormat(lang || "en", { dateStyle: "long", timeZone: "UTC" }).format(d);
  } catch {
    return date;
  }
}
