import type { MetadataRoute } from "next";
import type { Page } from "@/lib/types";
import { data{{entrySitemapImport}}, languageAlternates, pagePath } from "./content";
import { SITE_URL } from "./site-url";

/**
 * One entry per page; the home page matters most. Pages hidden from
 * search engines (noindex) are left out. A blog post's last-modified date
 * is its publication date; other pages get no date (saying "now" on every
 * build, even when nothing changed, misled search engines). On a bilingual
 * site each entry also names the page's version in the other language
 * (hreflang).
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return data.pages
    .filter((page) => !page.noindex)
    .map((page) => ({
      url: page.slug ? `${SITE_URL}${pagePath(page)}` : SITE_URL,
      ...(page.post ? { lastModified: new Date(`${page.post.date}T00:00:00Z`) } : {}),
      changeFrequency: "monthly" as const,
      priority: page.slug ? 0.8 : 1,
      ...hreflang(page),
    })){{entrySitemap}};
}

/** The page's full address in both languages; nothing if it has no version in the other language. */
function hreflang(page: Page) {
  const alternates = languageAlternates(page);
  if (!alternates.length) return {};
  const full = (path: string) => (path === "/" ? SITE_URL : `${SITE_URL}${path}`);
  return { alternates: { languages: Object.fromEntries(alternates.map((e) => [e.lang, full(e.path)])) } };
}
