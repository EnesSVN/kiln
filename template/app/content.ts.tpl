import site from "@/content/site.json";
import type { Page, Site } from "@/lib/types";

/**
 * Sitenin içeriği, tipli. Sayfalar, layout, site haritası ve sosyal kart
 * buradan okur. Metinleri değiştirmek için content/site.json'u düzenleyin.
 */
export const data = site as unknown as Site;

/** Adresi verilen sayfa. Ana sayfanın adresi boş dize (""). */
export function pageBySlug(slug: string): Page | undefined {
  return data.pages.find((p) => p.slug === slug);
}
