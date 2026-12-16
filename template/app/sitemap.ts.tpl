import type { MetadataRoute } from "next";
import { data } from "./content";
import { SITE_URL } from "./site-url";

/** Her sayfa bir satır; ana sayfa en önemlisi. */
export default function sitemap(): MetadataRoute.Sitemap {
  return data.pages.map((page) => ({
    url: page.slug ? `${SITE_URL}/${page.slug}` : SITE_URL,
    lastModified: new Date(),
    changeFrequency: "monthly",
    priority: page.slug ? 0.8 : 1,
  }));
}
