import site from "@/content/site.json";
import { postSummaries } from "@/lib/posts";
import type { LanguageLink, Page, PostSummary, Site, SiteNode } from "@/lib/types";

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

/** Blog yazıları bloğunun listesi: iki dilli sitede yalnızca sayfanın dilindekiler. */
export function postsFor(page: Page): PostSummary[] {
  return altLang === null ? posts : postSummaries(pagesIn(pageLang(page)));
}

/** Sayfa bir yazıysa onun özeti. */
export function postFor(page: Page): PostSummary | undefined {
  return posts.find((p) => p.slug === page.slug);
}

/**
 * Yazıda kendi paylaşım görseli yoksa kapağı paylaşılıyor. SVG değil:
 * sosyal ağlar SVG önizleme göstermiyor.
 */
function shareCover(page: Page): string | undefined {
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
  /** <html lang>; yoksa sitenin dili. */
  lang?: string;
  /** hreflang: sayfanın iki dildeki tam adresi (iki dilli sitede). */
  alternates?: { lang: string; href: string }[];
};

/**
 * Başlık: sayfanın seoTitle'ı; yoksa ana sayfada sitenin başlığı,
 * ötekilerde "Sayfa | Site". Açıklama boşsa sitenin açıklaması kullanılır.
 * Paylaşım görseli boşsa yazıda yazının kapağı, sonra sitenin görseli.
 * noindex'li sayfa arama motorlarına "listeleme" der ve site haritasına
 * girmez.
 */
export function pageSeo(page: Page): PageSeo {
  const image = page.ogImage?.trim() || shareCover(page) || data.meta.ogImage?.trim();
  const article = Boolean(page.post && page.slug);
  return {
    title:
      page.seoTitle?.trim() ||
      (page !== homeOf(pageLang(page)) ? `${page.title} | ${data.meta.title}` : data.meta.title),
    description: page.description?.trim() || data.meta.description || undefined,
    canonical: absoluteUrl(pagePath(page)),
    type: article ? "article" : "website",
    publishedTime: article ? page.post?.date : undefined,
    image: image ? absoluteUrl(image) : undefined,
    noindex: Boolean(page.noindex),
    lang: pageLang(page),
    alternates: languageAlternates(page).map((e) => ({ lang: e.lang, href: absoluteUrl(e.path) })),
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
  const image = page.ogImage?.trim() || shareCover(page) || data.meta.ogImage?.trim();
  const publisher = data.meta.business?.name?.trim() || data.meta.title;
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    datePublished: post.date,
    ...(post.excerpt ? { description: post.excerpt } : {}),
    ...(image ? { image: absoluteUrl(image) } : {}),
    mainEntityOfPage: absoluteUrl(pagePath(page)),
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
