{{collectionsImports}}import site from "@/content/site.json";
import { postSummaries } from "@/lib/posts";
import type { Collection, LanguageLink, Page, PostSummary, Site, SiteNode } from "@/lib/types";

/**
 * The site content, typed. Pages, the layout, the sitemap and the manifest
 * read from here. To change the text, edit content/site.json.
 */
export const data = site as unknown as Site;

/** The public address, without a trailing slash. `site` in astro.config.mjs. */
export const SITE_URL = import.meta.env.SITE.replace(/\/$/, "");

/** The page at the given address. The home page's address is the empty string (""). */
export function pageBySlug(slug: string): Page | undefined {
  return data.pages.find((p) => p.slug === slug);
}

/** The page's path: "" -> "/", "about" -> "/about". */
export function pagePath(page: Page): string {
  return page.slug ? `/${page.slug}` : "/";
}

/*
  Bilingual site. Second-language page addresses start with the language
  code: that language's home page is "/en", the others "/en/about". A
  page's language is not a separate field; it is in the address. On a
  single-language site altLang is null and everything below works with the
  site's one language.
*/

/** Second language ("en") or null: the site has one language. */
export const altLang: string | null = (() => {
  const code = data.meta.altLang;
  const home = (data.meta.lang ?? "").toLowerCase().split("-")[0];
  return typeof code === "string" && /^[a-z]{2}$/.test(code) && code !== home ? code : null;
})();

function inAltLang(slug: string): boolean {
  return altLang !== null && (slug === altLang || slug.startsWith(`${altLang}/`));
}

/** The page's language: <html lang> and the blocks' fixed texts use it. */
export function pageLang(page: Page): string {
  return altLang !== null && inAltLang(page.slug) ? altLang : data.meta.lang;
}

/** A language's pages; on a single-language site, all of them. */
export function pagesIn(lang: string): Page[] {
  return data.pages.filter((p) => pageLang(p) === lang);
}

/** A language's home page: "" in the site's language, the code ("en") in the second. */
export function homeOf(lang: string): Page {
  return pageBySlug(lang === altLang ? lang : "")!;
}

/** Route parameter of pages other than the language's home: "en/about" -> "about". */
export function routeParams(lang: string = data.meta.lang): { slug: string }[] {
  const home = homeOf(lang);
  return pagesIn(lang)
    .filter((p) => p !== home)
    .map((p) => ({ slug: lang === altLang ? p.slug.slice(lang.length + 1) : p.slug }));
}

/** The page for a route parameter (the reverse of routeParams). */
export function pageByRoute(slug: string, lang: string = data.meta.lang): Page | undefined {
  return pageBySlug(lang === altLang ? `${lang}/${slug}` : slug);
}

/**
 * The page's version in the other language. The two home pages pair with
 * each other; for other pages the link is the second-language page's
 * translationOf field (the primary page's address).
 */
export function translationOf(page: Page): Page | undefined {
  if (altLang === null) return undefined;
  if (page.slug === "") return pageBySlug(altLang);
  if (page.slug === altLang) return pageBySlug("");
  if (inAltLang(page.slug)) {
    const sourceText = page.translationOf === undefined ? undefined : pageBySlug(page.translationOf);
    return sourceText && !inAltLang(sourceText.slug) ? sourceText : undefined;
  }
  return data.pages.find((p) => inAltLang(p.slug) && p.translationOf === page.slug);
}

/**
 * Rows of the language switch. If the page has no version in the other
 * language, the link goes to that language's home page. Empty on a
 * single-language site.
 */
export function languagesFor(page: Page): LanguageLink[] {
  if (altLang === null) return [];
  const inSecond = inAltLang(page.slug);
  const other = translationOf(page) ?? homeOf(inSecond ? data.meta.lang : altLang);
  return [
    { lang: data.meta.lang, href: pagePath(inSecond ? other : page), current: !inSecond },
    { lang: altLang, href: pagePath(inSecond ? page : other), current: inSecond },
  ];
}

/**
 * hreflang links: the page's address in both languages. Empty for a page
 * with no version in the other language (so search engines aren't shown a
 * wrong pair).
 */
export function languageAlternates(page: Page): { lang: string; path: string }[] {
  const es = translationOf(page);
  if (!es || altLang === null) return [];
  const [home, second] = inAltLang(page.slug) ? [es, page] : [page, es];
  return [
    { lang: data.meta.lang, path: pagePath(home) },
    { lang: altLang, path: pagePath(second) },
  ];
}

/**
 * The top and bottom of the 404 page: the shared blocks on the home page
 * (announcement, menu, footer). A visitor at a wrong address stays inside
 * the site.
 */
const SHARED_BLOCKS = new Set(["Announcement", "HeaderMinimal", "HeaderCentered", "HeaderSplit", "LanguageSwitch", "Footer"]);
export function notFoundChrome(): { before: SiteNode[]; after: SiteNode[] } {
  const shared = (pageBySlug("")?.nodes ?? []).filter((n) => SHARED_BLOCKS.has(n.type));
  return {
    before: shared.filter((n) => n.type !== "Footer"),
    after: shared.filter((n) => n.type === "Footer"),
  };
}

/** Turns a relative address into an absolute one; absolute ones stay as they are. */
export function absoluteUrl(path: string): string {
  return new URL(path, `${SITE_URL}/`).toString();
}

/**
 * Blog posts, newest first. A post is a page whose "post" field is set;
 * the "Blog posts" block takes the list and the "Post header" block the
 * open post from here (through src/components/Blocks.astro).
 */
export const posts: PostSummary[] = postSummaries(data.pages);

/** The blog posts block's list: on a bilingual site, only posts in the page's language. */
export function postsFor(page: Page): PostSummary[] {
  return altLang === null ? posts : postSummaries(pagesIn(pageLang(page)));
}

/** The page's post summary, if the page is a post. */
export function postFor(page: Page): PostSummary | undefined {
  return posts.find((p) => p.slug === page.slug);
}

/**
 * A post without its own share image is shared with its cover. Not an
 * SVG: social networks do not show SVG previews.
 */
function shareCover(page: Page): string | undefined {
  const src = postFor(page)?.cover?.src?.trim();
  return src && !/\.svg($|[?#])/i.test(src) ? src : undefined;
}

/** The search and sharing details that go into a page's <head>. */
export type PageSeo = {
  title: string;
  description?: string;
  /** Missing on the 404 page: that page has no permanent address. */
  canonical?: string;
  type: "website" | "article";
  publishedTime?: string;
  image?: string;
  noindex: boolean;
  /** <html lang>; otherwise the site's language. */
  lang?: string;
  /** hreflang: the page's full address in both languages (on a bilingual site). */
  alternates?: { lang: string; href: string }[];
};

/**
 * Title: the page's seoTitle; otherwise the site title on the home page and
 * "Page | Site" elsewhere. An empty description falls back to the site's.
 * An empty share image falls back to the post's cover, then the site's
 * image. A noindex page tells search engines "don't list me" and is left
 * out of the sitemap.
 */
export function pageSeo(page: Page): PageSeo {
  const image = page.ogImage?.trim() || shareCover(page) || data.meta.ogImage?.trim();
  const article = Boolean(page.post && page.slug);
  return {
    title:
      page.seoTitle?.trim() ||
      (page !== homeOf(pageLang(page)) ? `${page.title} | ${data.meta.title}` : data.meta.title),
    description: page.description?.trim() || data.meta.description || undefined,
    canonical: absoluteUrl(pagePath(page)),
    type: article ? "article" : "website",
    publishedTime: article ? page.post?.date : undefined,
    image: image ? absoluteUrl(image) : undefined,
    noindex: Boolean(page.noindex),
    lang: pageLang(page),
    alternates: languageAlternates(page).map((e) => ({ lang: e.lang, href: absoluteUrl(e.path) })),
  };
}

/**
 * JSON-LD LocalBusiness, if a business name was entered. The name is required
 * by schema.org: without it, a phone or address alone is not rendered.
 */
export function localBusinessJsonLd(): Record<string, unknown> | null {
  const b = data.meta.business;
  if (!b?.name?.trim()) return null;
  return {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: b.name,
    ...(b.phone ? { telephone: b.phone } : {}),
    ...(b.address ? { address: { "@type": "PostalAddress", streetAddress: b.address } } : {}),
    ...(b.geo
      ? { geo: { "@type": "GeoCoordinates", latitude: b.geo[0], longitude: b.geo[1] } }
      : {}),
  };
}

/**
 * JSON-LD for a post page (BlogPosting): search engines read the title,
 * date and image from it.
 */
export function blogPostingJsonLd(page: Page): Record<string, unknown> | null {
  const post = postFor(page);
  if (!post) return null;
  // Same order as the share image: the page's image, a cover that is not SVG, the site's image.
  const image = page.ogImage?.trim() || shareCover(page) || data.meta.ogImage?.trim();
  const publisher = data.meta.business?.name?.trim() || data.meta.title;
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    datePublished: post.date,
    ...(post.excerpt ? { description: post.excerpt } : {}),
    ...(image ? { image: absoluteUrl(image) } : {}),
    mainEntityOfPage: absoluteUrl(pagePath(page)),
    author: { "@type": "Organization", name: publisher },
    publisher: { "@type": "Organization", name: publisher },
  };
}

/**
 * Writes JSON safely inside a <script>.
 *
 * JSON.stringify does not escape "<": if the business name contains
 * "</script>", the browser closes the script there and the rest lands on
 * the page as HTML. "<" is written as \u003c, which means the same in JSON.
 */
export function jsonLdHtml(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}
{{collectionsCode}}