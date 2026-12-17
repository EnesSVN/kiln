import type { Metadata } from "next";
import site from "@/content/site.json";
import { postSummaries } from "@/lib/posts";
import type { Page, PostSummary, Site, SiteNode } from "@/lib/types";
import { SITE_URL } from "./site-url";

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

/**
 * Blog yazıları, en yeni üstte. Yazı, "post" alanı dolu bir sayfa;
 * "Blog yazıları" bloğu listeyi, "Yazı başlığı" bloğu açık yazıyı buradan
 * alıyor (Render üzerinden).
 */
export const posts: PostSummary[] = postSummaries(data.pages);

/**
 * Yazıda kendi paylaşım görseli yoksa kapağı paylaşılıyor. SVG değil:
 * sosyal ağlar SVG önizleme göstermiyor, onun yerine çizilen kart çıkıyor.
 */
function paylasilacakKapak(page: Page): string | undefined {
  const src = postFor(page)?.cover?.src?.trim();
  return src && !/\.svg($|[?#])/i.test(src) ? src : undefined;
}

/** Sayfa bir yazıysa onun özeti. */
export function postFor(page: Page): PostSummary | undefined {
  return posts.find((p) => p.slug === page.slug);
}

/**
 * Bir sayfanın başlığı, açıklaması ve paylaşım bilgisi.
 *
 * Başlık: sayfanın seoTitle'ı; yoksa ana sayfada sitenin başlığı,
 * ötekilerde "Sayfa | Site". Açıklama boşsa sitenin açıklaması kullanılır.
 * Paylaşım görseli boşsa yazıda yazının kapağı, sonra sitenin görseli;
 * hiç yoksa build sırasında çizilen kart (opengraph-image.tsx) gösterilir.
 * noindex'li sayfa arama motorlarına "listeleme" der ve site haritasına
 * girmez.
 */
export function pageMetadata(page: Page): Metadata {
  const title =
    page.seoTitle?.trim() ||
    (page.slug ? `${page.title} | ${data.meta.title}` : data.meta.title);
  const description = page.description?.trim() || data.meta.description;
  const image = page.ogImage?.trim() || paylasilacakKapak(page) || data.meta.ogImage?.trim();
  return {
    title,
    description,
    alternates: { canonical: pagePath(page) },
    // Yazı paylaşılınca "makale" olarak görünüyor, yayın tarihiyle.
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
    // Görsel hep var (yoksa kart çiziliyor), kart hep büyük.
    twitter: { card: "summary_large_image" },
    ...(page.noindex ? { robots: { index: false, follow: true } } : {}),
  };
}

/**
 * Yazı sayfasının JSON-LD'si (BlogPosting): arama motoru başlığı, tarihi
 * ve görseli buradan okuyor. Görsel adresi tam olmalı, site adresiyle
 * tamamlanıyor.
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
    ...(image ? { image: new URL(image, SITE_URL).toString() } : {}),
    mainEntityOfPage: new URL(pagePath(page), SITE_URL).toString(),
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
