import type { Metadata } from "next";
import site from "@/content/site.json";
import { postSummaries } from "@/lib/posts";
import type { LanguageLink, Page, PostSummary, Site, SiteNode } from "@/lib/types";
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

/*
  İki dilli site. İkinci dilin sayfalarının adresi dil koduyla başlıyor:
  o dilin ana sayfası "/en", ötekiler "/en/about". Sayfanın dili ayrı bir
  alanda değil adreste. Tek dilli sitede altLang null ve aşağıdakiler
  sitenin tek diliyle çalışıyor.
*/

/** İkinci dil ("en") ya da null: site tek dilli. */
export const altLang: string | null = (() => {
  const code = data.meta.altLang;
  const home = (data.meta.lang ?? "").toLowerCase().split("-")[0];
  return typeof code === "string" && /^[a-z]{2}$/.test(code) && code !== home ? code : null;
})();

function inAltLang(slug: string): boolean {
  return altLang !== null && (slug === altLang || slug.startsWith(`${altLang}/`));
}

/** Sayfanın dili: <html lang> ve blokların sabit metinleri buna bakıyor. */
export function pageLang(page: Page): string {
  return altLang !== null && inAltLang(page.slug) ? altLang : data.meta.lang;
}

/** Bir dilin sayfaları; tek dilli sitede hepsi. */
export function pagesIn(lang: string): Page[] {
  return data.pages.filter((p) => pageLang(p) === lang);
}

/** Bir dilin ana sayfası: sitenin dilinde "", ikinci dilde kodu ("en"). */
export function homeOf(lang: string): Page {
  return pageBySlug(lang === altLang ? lang : "")!;
}

/** Dilin ana sayfası dışındaki sayfaların rota parametresi: "en/about" -> "about". */
export function routeParams(lang: string = data.meta.lang): { slug: string }[] {
  const home = homeOf(lang);
  return pagesIn(lang)
    .filter((p) => p !== home)
    .map((p) => ({ slug: lang === altLang ? p.slug.slice(lang.length + 1) : p.slug }));
}

/** Rota parametresinin sayfası (routeParams'ın tersi). */
export function pageByRoute(slug: string, lang: string = data.meta.lang): Page | undefined {
  return pageBySlug(lang === altLang ? `${lang}/${slug}` : slug);
}

/**
 * Sayfanın öteki dildeki hâli. İki ana sayfa birbirinin; öteki sayfalarda
 * bağı ikinci dildeki sayfanın translationOf alanı (birincil sayfanın
 * adresi) kuruyor.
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
 * Dil seçicinin satırları. Sayfanın öteki dilde hâli yoksa bağlantı o
 * dilin ana sayfasına gidiyor. Tek dilli sitede boş.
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
 * hreflang bağlantıları: sayfanın iki dildeki adresi. Öteki dilde hâli
 * olmayan sayfada boş (arama motoruna yanlış eş gösterilmesin).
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
 * 404 sayfasının üstü ve altı: ana sayfadaki ortak bloklar (duyuru, menü,
 * alt bilgi). Ziyaretçi yanlış adreste de sitenin içinde kalıyor.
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
 * Blog yazıları, en yeni üstte. Yazı, "post" alanı dolu bir sayfa;
 * "Blog yazıları" bloğu listeyi, "Yazı başlığı" bloğu açık yazıyı buradan
 * alıyor (Render üzerinden).
 */
export const posts: PostSummary[] = postSummaries(data.pages);

/** Blog yazıları bloğunun listesi: iki dilli sitede yalnızca sayfanın dilindekiler. */
export function postsFor(page: Page): PostSummary[] {
  return altLang === null ? posts : postSummaries(pagesIn(pageLang(page)));
}

/**
 * Yazıda kendi paylaşım görseli yoksa kapağı paylaşılıyor. SVG değil:
 * sosyal ağlar SVG önizleme göstermiyor, onun yerine çizilen kart çıkıyor.
 */
function shareCover(page: Page): string | undefined {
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
    (page !== homeOf(pageLang(page)) ? `${page.title} | ${data.meta.title}` : data.meta.title);
  const description = page.description?.trim() || data.meta.description;
  const image = page.ogImage?.trim() || shareCover(page) || data.meta.ogImage?.trim();
  return {
    title,
    description,
    alternates: { canonical: pagePath(page), ...hreflang(page) },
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
 * İki dilli sitede sayfanın öteki dildeki hâli (hreflang). x-default
 * sitenin dilindeki adres: dili eşleşmeyen ziyaretçi oraya gidiyor.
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
 * Yazı sayfasının JSON-LD'si (BlogPosting): arama motoru başlığı, tarihi
 * ve görseli buradan okuyor. Görsel adresi tam olmalı, site adresiyle
 * tamamlanıyor.
 */
export function blogPostingJsonLd(page: Page): Record<string, unknown> | null {
  const post = postFor(page);
  if (!post) return null;
  // Paylaşım görseliyle aynı sıra: sayfanın görseli, SVG olmayan kapak, sitenin görseli.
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
 * JSON'u <script> içine güvenle basar.
 *
 * JSON.stringify "<" karakterini kaçırmıyor: işletme adında "</script>"
 * geçerse tarayıcı script'i orada kapatır, kalan metin sayfaya HTML olarak
 * düşer. "<" yerine JSON'da aynı anlama gelen \u003c yazılıyor.
 */
export function jsonLdHtml(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}
