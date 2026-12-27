import { flattenNodes } from "./slots.mjs";
/**
 * Pages — the shared pure core of the schema and the export.
 *
 * Why .mjs: the same rules are used both in the zod schema (lib/schema.ts)
 * and in the plain-JS export (lib/export-core.mjs,
 * scripts/verify-export.mjs). The same reason as lib/scale.mjs: two copies
 * drift apart silently.
 *
 * Does NOT go into the output repo: no block or template imports this.
 *
 * Since version 2 a site carries several pages:
 *
 *   { version: 4, meta, tokens, pages: [{ slug, title, description?, nodes }], collections? }
 *
 * slug "" is the home page ("/"), the others are single-segment addresses
 * ("hakkimizda" -> "/hakkimizda"). Version 1 had no pages, the blocks were
 * directly in site.nodes; those records and zips are turned into a
 * one-page site when read.
 */

/** The home page's address is the empty string. */
export const HOME_PAGE = "";

/** Page address: lowercase letters, digits, single hyphens in between. */
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * The code of the site's second language: two lowercase letters ("en",
 * "de"). It becomes a prefix in the address ("/en/about"), so there is no
 * region ("en-GB").
 */
export const LANG_CODE = /^[a-z]{2}$/;

/**
 * Bilingual site: the second language's pages carry the language code in
 * their addresses. That language's home page is exactly the code itself
 * ("en" -> "/en"), its other pages "en/about" -> "/en/about". The page's
 * language is in the address, not in a separate field: the two sources
 * cannot fall out of step.
 *
 * An invalid code, or one equal to the site's language, does not count as
 * a second language.
 *
 * @returns {string | null}
 */
export function secondLang(meta) {
  const code = meta?.altLang;
  if (typeof code !== "string" || !LANG_CODE.test(code)) return null;
  const home = String(meta?.lang ?? "").toLowerCase().split("-")[0];
  return code === home ? null : code;
}

/** Whether the address is in the second language ("en" or "en/..."). */
export function isInSecondLang(slug, code) {
  return !!code && typeof slug === "string" && (slug === code || slug.startsWith(`${code}/`));
}

/**
 * The page's language: that language if it is at the second language's
 * address, otherwise the site's language.
 *
 * @returns {string}
 */
export function pageLang(slug, meta) {
  const code = secondLang(meta);
  return code && isInSecondLang(slug, code) ? code : String(meta?.lang ?? "");
}

/**
 * The address of a language's home page: "" in the site's language, the
 * code in the second language.
 *
 * @returns {string}
 */
export function langHomePage(slug, meta) {
  const code = secondLang(meta);
  return code && isInSecondLang(slug, code) ? code : HOME_PAGE;
}

/** Is it a language's home page ("" or the second language's code). */
export function isLangHomePage(slug, meta) {
  return slug === HOME_PAGE || (!!secondLang(meta) && slug === secondLang(meta));
}

/**
 * The address of the page's counterpart in the other language; null if
 * there is none.
 *
 * The two home pages pair up by themselves. For other pages the link is
 * carried by the page in the second language (translationOf: the primary
 * page's address): a page can have only one translation, the first match
 * wins.
 *
 * @returns {string | null}
 */
export function translationPeer(pages, slug, meta) {
  const code = secondLang(meta);
  if (!code || !Array.isArray(pages)) return null;
  const exists = (s) => pages.some((p) => p.slug === s);
  if (slug === HOME_PAGE) return exists(code) ? code : null;
  if (slug === code) return exists(HOME_PAGE) ? HOME_PAGE : null;
  if (isInSecondLang(slug, code)) {
    const sourceText = pages.find((p) => p.slug === slug)?.translationOf;
    return typeof sourceText === "string" && !isInSecondLang(sourceText, code) && exists(sourceText) ? sourceText : null;
  }
  const translation = pages.find((p) => isInSecondLang(p.slug, code) && p.translationOf === slug);
  return translation ? translation.slug : null;
}

/**
 * The language switch's rows: first the site's language, then the second
 * language. If the page has no translation in the other language, it goes
 * to that language's home page. An empty list on a one-language site.
 *
 * @param {(slug: string) => string} [path]  address; the preview gives its own addresses
 * @returns {{ lang: string; href: string; current: boolean }[]}
 */
export function langLinks(pages, slug, meta, path = pagePath) {
  const code = secondLang(meta);
  if (!code || !Array.isArray(pages)) return [];
  const inSecond = isInSecondLang(slug, code);
  const es = translationPeer(pages, slug, meta);
  const other = es ?? (inSecond ? HOME_PAGE : code);
  const line = (lang, target, current) => ({ lang, href: path(target), current });
  return [
    line(String(meta.lang), inSecond ? other : slug, !inSecond),
    line(code, inSecond ? slug : other, inSecond),
  ];
}

/**
 * Pages in the same language as the page — so the blog list shows only
 * its own language's posts. All of them on a one-language site.
 *
 * @template {{ slug: string }} T
 * @param {T[]} pages
 * @param {string} slug
 * @param {{ lang?: string; altLang?: string }} meta
 * @returns {T[]}
 */
export function sameLangPages(pages, slug, meta) {
  const code = secondLang(meta);
  if (!code) return pages;
  const inSecond = isInSecondLang(slug, code);
  return pages.filter((p) => isInSecondLang(p.slug, code) === inSecond);
}

/**
 * Addresses that cannot be page names.
 *
 * In the downloaded project there are files with these names under app/
 * or Next's own routes (social card, icons, sitemap). A page with the same
 * name would break the build or replace that file.
 *
 * "index", "404" and "500" become file names in the Astro output
 * (build.format: "file"): an "index" page was written to dist/index.html
 * and replaced the home page, "404" the site's "not found" page. A page
 * saved with a reserved address (left in old records when the list grew
 * later) is moved to a new address on open
 * (lib/pages.ts · moveReservedSlugs); the export rejects these
 * addresses.
 */
export const RESERVED_SLUGS = Object.freeze([
  "404",
  "500",
  "api",
  "apple-icon",
  "icon",
  "index",
  "manifest",
  "opengraph-image",
  "robots",
  "sitemap",
  "twitter-image",
]);

/** Block types copied to a new page, shared across all pages. */
export const SHARED_TYPES = Object.freeze([
  "Announcement",
  "HeaderMinimal",
  "HeaderCentered",
  "HeaderSplit",
  "LanguageSwitch",
  "Footer",
]);

/** The shared blocks that sit at the end of the page (the rest go to the start). */
const PINNED_TO_BOTTOM = new Set(["Footer"]);

const MAP = { ğ: "g", ü: "u", ş: "s", ı: "i", ö: "o", ç: "c", Ğ: "g", Ü: "u", Ş: "s", İ: "i", Ö: "o", Ç: "c" };

/**
 * Plain letters for use in an address: Turkish letters to their
 * counterparts, accented letters to their unaccented form ("Café" ->
 * "cafe"), everything else to a hyphen.
 *
 * The page address, the anchor id, and the zip and JSON file names were
 * each written separately and each forgot different letters: "ÇAĞ" -> "a",
 * "Café" -> "caf", "İstanbul" -> "i-stanbul". They all use this now. The
 * caller removes leading and trailing hyphens (a trailing hyphen must stay
 * while typing).
 */
export function slugBase(text) {
  return String(text ?? "")
    .replace(/[ğüşıöçĞÜŞİÖÇ]/g, (c) => MAP[c] ?? c)
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");
}

/** slugBase with leading and trailing hyphens dropped, at most `limit` letters. */
export function truncateSlug(text, limit) {
  return slugBase(text).replace(/^-+|-+$/g, "").slice(0, limit).replace(/-+$/, "");
}

/** "Hakkımızda" -> "hakkimizda". May come out empty; the caller handles it. */
export function makeSlug(text) {
  return truncateSlug(text, 40);
}

/** The page's path on the site: "" -> "/", "hakkimizda" -> "/hakkimizda". */
export function pagePath(slug) {
  return slug ? `/${slug}` : "/";
}

/**
 * Why can't the address be used? Null if there is no problem.
 * The returned key is translated in the editor (lib/i18n.ts · pageSlug*).
 *
 * If a second language is given, "en" (that language's home page) and
 * "en/hakkimizda" are valid too; the part after the prefix follows the
 * same rules.
 *
 * @param {string} slug
 * @param {string[]} others  the addresses of the other pages on the same site
 * @param {string | null} [code]  the site's second language (secondLang)
 * @returns {null | "pageSlugEmpty" | "pageSlugInvalid" | "pageSlugReserved" | "pageSlugTaken"}
 */
export function slugIssue(slug, others = [], code = null) {
  if (!slug) return "pageSlugEmpty";
  const body =
    code && typeof slug === "string" && slug.startsWith(`${code}/`) ? slug.slice(code.length + 1) : slug;
  if (!(code && slug === code) && !SLUG_PATTERN.test(body)) return "pageSlugInvalid";
  if (RESERVED_SLUGS.includes(body)) return "pageSlugReserved";
  if (others.includes(slug)) return "pageSlugTaken";
  return null;
}

/** A default page name independent of the interface — for old records being moved over. */
function homePageName(lang) {
  return String(lang ?? "").toLowerCase().split("-")[0] === "tr" ? "Ana sayfa" : "Home";
}

/**
 * The version of the site record this editor writes. Version 3 added
 * collections; an editor that knows only version 2 would drop them on
 * save, so it refuses a version 3 record instead (lib/site-repair.ts ·
 * isNewerSite). Version 4 moved the blog posts of a downloaded project
 * into a collection of their own (lib/collections-core.mjs · splitPosts):
 * an editor that knows only version 3 would read those files as entries
 * and lose the posts, so it refuses a version 4 file.
 */
export const SITE_VERSION = 4;

/**
 * An older record -> the current version. Version 1 had no pages: its
 * blocks become the home page. Versions 2 and 3 read the same, only their
 * number changes: version 2 has no collections, and a version 3 download
 * keeps its posts among the pages of content/site.json. Does NOT validate, only converts the
 * shape; the schema (lib/schema.ts) calls this as preprocessing and
 * validates the result.
 *
 * An unrecognised input is returned as is; let the schema give the error
 * message. The input is NOT CHANGED.
 */
export function migrateToPages(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return raw;
  if (Array.isArray(raw.pages)) return raw.version === 2 || raw.version === 3 ? { ...raw, version: SITE_VERSION } : raw;
  if (!Array.isArray(raw.nodes)) return raw;
  const { nodes, ...back } = raw;
  return {
    ...back,
    version: SITE_VERSION,
    pages: [{ slug: HOME_PAGE, title: homePageName(raw.meta?.lang), nodes }],
  };
}

/**
 * The home page — the schema guarantees it exists.
 *
 * @template {{ slug: string }} P
 * @param {{ pages: P[] }} site
 * @returns {P}
 */
export function homePage(site) {
  return site.pages.find((p) => p.slug === HOME_PAGE) ?? site.pages[0];
}

/**
 * The blocks of all pages, in page order.
 *
 * @template N
 * @param {{ pages: { nodes: N[] }[] }} site
 * @returns {N[]}
 */
export function allNodes(site) {
  // Blocks inside other blocks (the columns' content) count too.
  return site.pages.flatMap((p) => flattenNodes(p.nodes));
}

/**
 * A page's <title>. If the page has a search title, that; otherwise the
 * home page uses the site's title and the others "Page | Site".
 *
 * In the downloaded project the same rule is written in app/content.ts
 * (pageMetadata); verify:export checks on every page that both sides
 * produce the same title.
 */
export function pageTitle(site, page) {
  if (page.seoTitle?.trim()) return page.seoTitle.trim();
  return isLangHomePage(page.slug, site.meta) ? site.meta.title : `${page.title} | ${site.meta.title}`;
}

/**
 * A page's description; if empty, the site's description. The home page
 * uses its own description too: it used to be ignored, even though the
 * pages panel showed that field for the home page as well.
 */
export function pageDescription(site, page) {
  return page.description?.trim() || site.meta.description;
}

/**
 * The page's share image; if empty, the post's cover (for a post), or
 * else the site's image. If there is none, undefined: the card drawn at
 * build time.
 */
export function pageImage(site, page) {
  return page.ogImage?.trim() || postCover(page) || site.meta.ogImage?.trim() || undefined;
}

/**
 * The cover address in the post's "Post header" block (the same rule as
 * lib/posts.ts). An SVG cover is not used for sharing: social networks
 * don't show SVG previews; the drawn card is better instead.
 */
function postCover(page) {
  if (!page.post || !page.slug) return undefined;
  const src = page.nodes?.find((n) => n.type === "PostHeader")?.props?.cover?.src;
  if (typeof src !== "string" || !src.trim() || /\.svg($|[?#])/i.test(src.trim())) return undefined;
  return src.trim();
}
