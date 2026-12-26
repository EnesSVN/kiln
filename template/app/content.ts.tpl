{{collectionsImports}}import type { Metadata } from "next";
import site from "@/content/site.json";
import { postSummaries } from "@/lib/posts";
import type { Collection, LanguageLink, Page, PostSummary, Site, SiteNode } from "@/lib/types";
import { SITE_URL } from "./site-url";

/**
 * The site's content, typed. The pages, the layout, the sitemap and the
 * social card read it from here. To change the text, edit content/site.json.
 */
export const data = site as unknown as Site;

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

/**
 * Blog posts, newest first. A post is a page whose "post" field is set;
 * the "Blog posts" block gets the list and the "Post header" block the
 * current post from here (through Render).
 */
export const posts: PostSummary[] = postSummaries(data.pages);

/** The blog posts block's list: on a bilingual site, only posts in the page's language. */
export function postsFor(page: Page): PostSummary[] {
  return altLang === null ? posts : postSummaries(pagesIn(pageLang(page)));
}

/**
 * A post without its own share image shares its cover. Not an SVG one:
 * social networks do not preview SVG, so the drawn card is used instead.
 */
function shareCover(page: Page): string | undefined {
  const src = postFor(page)?.cover?.src?.trim();
  return src && !/\.svg($|[?#])/i.test(src) ? src : undefined;
}

/** The page's post summary, if the page is a post. */
export function postFor(page: Page): PostSummary | undefined {
  return posts.find((p) => p.slug === page.slug);
}

/**
 * A page's title, description and sharing details.
 *
 * Title: the page's seoTitle; otherwise the site's title on the home page
 * and "Page | Site" on the others. An empty description falls back to
 * the site's. An empty share image falls back to the post's cover on a
 * post, then to the site's image; with no image at all, the card drawn at
 * build time (opengraph-image.tsx) is shown. A noindex page asks search
 * engines not to list it and stays out of the sitemap.
 */
export function pageMetadata(page: Page): Metadata {
  const title =
    page.seoTitle?.trim() ||
    (page !== homeOf(pageLang(page)) ? `${page.title} | ${data.meta.title}` : data.meta.title);
  const description = page.description?.trim() || data.meta.description;
  const image = page.ogImage?.trim() || shareCover(page) || data.meta.ogImage?.trim();
  return {
    title,
    description,
    alternates: { canonical: pagePath(page), ...hreflang(page) },
    // A shared post shows as an "article", with its publication date.
    openGraph: {
      title,
      description,
      url: pagePath(page),
      siteName: data.meta.title,
      ...(page.post && page.slug
        ? { type: "article" as const, publishedTime: page.post.date }
        : { type: "website" as const }),
      ...(image ? { images: [{ url: image, alt: title }] } : {}),
    },
    // There is always an image (a card is drawn if none), so the card is always large.
    twitter: { card: "summary_large_image" },
    ...(page.noindex ? { robots: { index: false, follow: true } } : {}),
  };
}

/**
 * On a bilingual site, the page's version in the other language
 * (hreflang). x-default is the address in the site's language: visitors
 * whose language doesn't match go there.
 */
function hreflang(page: Page): { languages?: Record<string, string> } {
  const alternates = languageAlternates(page);
  if (!alternates.length) return {};
  return {
    languages: {
      ...Object.fromEntries(alternates.map((e) => [e.lang, e.path])),
      "x-default": alternates[0].path,
    },
  };
}

/**
 * JSON-LD for a post page (BlogPosting): search engines read the title,
 * date and image from it. The image address must be absolute, so it is
 * completed with the site address.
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
    ...(image ? { image: new URL(image, SITE_URL).toString() } : {}),
    mainEntityOfPage: new URL(pagePath(page), SITE_URL).toString(),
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