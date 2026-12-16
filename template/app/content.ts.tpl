import type { Metadata } from "next";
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

/** Sayfanın yolu: "" -> "/", "hakkimizda" -> "/hakkimizda". */
export function pagePath(page: Page): string {
  return page.slug ? `/${page.slug}` : "/";
}

/**
 * Bir sayfanın başlığı, açıklaması ve paylaşım bilgisi.
 *
 * Başlık: sayfanın seoTitle'ı; yoksa ana sayfada sitenin başlığı,
 * ötekilerde "Sayfa | Site". Açıklama ve paylaşım görseli boşsa sitenin
 * kendisininki kullanılır; görsel hiç yoksa build sırasında çizilen kart
 * (opengraph-image.tsx) gösterilir. noindex'li sayfa arama motorlarına
 * "listeleme" der ve site haritasına girmez.
 */
export function pageMetadata(page: Page): Metadata {
  const title =
    page.seoTitle?.trim() ||
    (page.slug ? `${page.title} | ${data.meta.title}` : data.meta.title);
  const description = page.description?.trim() || data.meta.description;
  const image = page.ogImage?.trim() || data.meta.ogImage?.trim();
  return {
    title,
    description,
    alternates: { canonical: pagePath(page) },
    openGraph: {
      title,
      description,
      type: "website",
      ...(image ? { images: [image] } : {}),
    },
    twitter: { card: "summary_large_image" },
    ...(page.noindex ? { robots: { index: false, follow: true } } : {}),
  };
}
