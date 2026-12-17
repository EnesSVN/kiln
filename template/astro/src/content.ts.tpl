import site from "@/content/site.json";
import { postSummaries } from "@/lib/posts";
import type { Page, PostSummary, Site, SiteNode } from "@/lib/types";

/**
 * Sitenin içeriği, tipli. Sayfalar, layout, site haritası ve manifest
 * buradan okur. Metinleri değiştirmek için content/site.json'u düzenleyin.
 */
export const data = site as unknown as Site;

/** Yayın adresi, sonda eğik çizgi yok. astro.config.mjs'teki `site`. */
export const SITE_URL = import.meta.env.SITE.replace(/\/$/, "");

/** Adresi verilen sayfa. Ana sayfanın adresi boş dize (""). */
export function pageBySlug(slug: string): Page | undefined {
  return data.pages.find((p) => p.slug === slug);
}

/** Sayfanın yolu: "" -> "/", "hakkimizda" -> "/hakkimizda". */
export function pagePath(page: Page): string {
  return page.slug ? `/${page.slug}` : "/";
}

/**
 * 404 sayfasının üstü ve altı: ana sayfadaki ortak bloklar (duyuru, menü,
 * alt bilgi). Ziyaretçi yanlış adreste de sitenin içinde kalıyor.
 */
const ORTAK_BLOKLAR = new Set(["Announcement", "HeaderMinimal", "HeaderCentered", "HeaderSplit", "Footer"]);
export function notFoundChrome(): { before: SiteNode[]; after: SiteNode[] } {
  const ortak = (pageBySlug("")?.nodes ?? []).filter((n) => ORTAK_BLOKLAR.has(n.type));
  return {
    before: ortak.filter((n) => n.type !== "Footer"),
    after: ortak.filter((n) => n.type === "Footer"),
  };
}

/** Göreli adresi tam adrese çevirir; tam adres olduğu gibi kalır. */
export function absoluteUrl(path: string): string {
  return new URL(path, `${SITE_URL}/`).toString();
}

/**
 * Blog yazıları, en yeni üstte. Yazı, "post" alanı dolu bir sayfa;
 * "Blog yazıları" bloğu listeyi, "Yazı başlığı" bloğu açık yazıyı buradan
 * alıyor (src/components/Blocks.astro üzerinden).
 */
export const posts: PostSummary[] = postSummaries(data.pages);

/** Sayfa bir yazıysa onun özeti. */
export function postFor(page: Page): PostSummary | undefined {
  return posts.find((p) => p.slug === page.slug);
}

/**
 * Yazıda kendi paylaşım görseli yoksa kapağı paylaşılıyor. SVG değil:
 * sosyal ağlar SVG önizleme göstermiyor.
 */
function paylasilacakKapak(page: Page): string | undefined {
  const src = postFor(page)?.cover?.src?.trim();
  return src && !/\.svg($|[?#])/i.test(src) ? src : undefined;
}

/** Bir sayfanın <head>'ine giden arama ve paylaşım bilgisi. */
export type PageSeo = {
  title: string;
  description?: string;
  /** 404 sayfasında yok: o sayfanın kalıcı bir adresi yok. */
  canonical?: string;
  type: "website" | "article";
  publishedTime?: string;
  image?: string;
  noindex: boolean;
};

/**
 * Başlık: sayfanın seoTitle'ı; yoksa ana sayfada sitenin başlığı,
 * ötekilerde "Sayfa | Site". Açıklama boşsa sitenin açıklaması kullanılır.
 * Paylaşım görseli boşsa yazıda yazının kapağı, sonra sitenin görseli.
 * noindex'li sayfa arama motorlarına "listeleme" der ve site haritasına
 * girmez.
 */
export function pageSeo(page: Page): PageSeo {
  const image = page.ogImage?.trim() || paylasilacakKapak(page) || data.meta.ogImage?.trim();
  const article = Boolean(page.post && page.slug);
  return {
    title:
      page.seoTitle?.trim() ||
      (page.slug ? `${page.title} | ${data.meta.title}` : data.meta.title),
    description: page.description?.trim() || data.meta.description || undefined,
    canonical: absoluteUrl(pagePath(page)),
    type: article ? "article" : "website",
    publishedTime: article ? page.post?.date : undefined,
    image: image ? absoluteUrl(image) : undefined,
    noindex: Boolean(page.noindex),
  };
}

/**
 * İşletme adı girildiyse JSON-LD LocalBusiness. Ad schema.org'da zorunlu:
 * ad boşken telefon ya da adres tek başına basılmaz.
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
 * Yazı sayfasının JSON-LD'si (BlogPosting): arama motoru başlığı, tarihi
 * ve görseli buradan okuyor.
 */
export function blogPostingJsonLd(page: Page): Record<string, unknown> | null {
  const post = postFor(page);
  if (!post) return null;
  // Paylaşım görseliyle aynı sıra: sayfanın görseli, SVG olmayan kapak, sitenin görseli.
  const image = page.ogImage?.trim() || paylasilacakKapak(page) || data.meta.ogImage?.trim();
  const yayinci = data.meta.business?.name?.trim() || data.meta.title;
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    datePublished: post.date,
    ...(post.excerpt ? { description: post.excerpt } : {}),
    ...(image ? { image: absoluteUrl(image) } : {}),
    mainEntityOfPage: absoluteUrl(pagePath(page)),
    author: { "@type": "Organization", name: yayinci },
    publisher: { "@type": "Organization", name: yayinci },
  };
}

/**
 * JSON'u <script> içine güvenle basar.
 *
 * JSON.stringify "<" karakterini kaçırmıyor: işletme adında "</script>"
 * geçerse tarayıcı script'i orada kapatır, kalan metin sayfaya HTML olarak
 * düşer. "<" yerine JSON'da aynı anlama gelen \u003c yazılıyor.
 */
export function jsonLdHtml(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}
