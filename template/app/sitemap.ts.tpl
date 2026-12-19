import type { MetadataRoute } from "next";
import type { Page } from "@/lib/types";
import { data, languageAlternates, pagePath } from "./content";
import { SITE_URL } from "./site-url";

/**
 * Her sayfa bir satır; ana sayfa en önemlisi. Arama motorlarından
 * gizlenen sayfalar (noindex) listeye girmez. Blog yazılarının değişme
 * tarihi yayın tarihleri; öteki sayfalara tarih yazılmıyor (her build'de
 * "şimdi" demek, içerik değişmese de arama motorlarını yanıltıyordu).
 * İki dilli sitede her satır sayfanın öteki dildeki hâlini de söylüyor
 * (hreflang).
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return data.pages
    .filter((page) => !page.noindex)
    .map((page) => ({
      url: page.slug ? `${SITE_URL}${pagePath(page)}` : SITE_URL,
      ...(page.post ? { lastModified: new Date(`${page.post.date}T00:00:00Z`) } : {}),
      changeFrequency: "monthly",
      priority: page.slug ? 0.8 : 1,
      ...hreflang(page),
    }));
}

/** Sayfanın iki dildeki tam adresi; öteki dilde hâli yoksa hiçbir şey. */
function hreflang(page: Page) {
  const alternates = languageAlternates(page);
  if (!alternates.length) return {};
  const full = (path: string) => (path === "/" ? SITE_URL : `${SITE_URL}${path}`);
  return { alternates: { languages: Object.fromEntries(alternates.map((e) => [e.lang, full(e.path)])) } };
}
