import type { MetadataRoute } from "next";
import { data, pagePath } from "./content";
import { SITE_URL } from "./site-url";

/**
 * Her sayfa bir satır; ana sayfa en önemlisi. Arama motorlarından
 * gizlenen sayfalar (noindex) listeye girmez. Blog yazılarının değişme
 * tarihi yayın tarihleri; öteki sayfalarınki build anı.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return data.pages
    .filter((page) => !page.noindex)
    .map((page) => ({
      url: page.slug ? `${SITE_URL}${pagePath(page)}` : SITE_URL,
      lastModified: page.post ? new Date(`${page.post.date}T00:00:00Z`) : new Date(),
      changeFrequency: "monthly",
      priority: page.slug ? 0.8 : 1,
    }));
}
