/**
 * Sayfalar — şemanın ve dışa aktarmanın ortak saf çekirdeği.
 *
 * Neden .mjs: aynı kurallar hem zod şemasında (lib/schema.ts) hem de düz
 * JS olan export'ta (lib/export-core.mjs, scripts/verify-export.mjs)
 * kullanılıyor. lib/scale.mjs ile aynı gerekçe: iki kopya sessizce ayrışır.
 *
 * Çıktı repo'suna GİTMEZ: hiçbir blok ya da şablon bunu import etmiyor.
 *
 * Site 2. sürümde birden çok sayfa taşıyor:
 *
 *   { version: 2, meta, tokens, pages: [{ slug, title, description?, nodes }] }
 *
 * slug "" ana sayfa ("/"), diğerleri tek parçalı adres ("hakkimizda" ->
 * "/hakkimizda"). 1. sürümde sayfa yoktu, bloklar doğrudan site.nodes'taydı;
 * o kayıtlar ve zip'ler okunurken tek sayfalık siteye çevriliyor.
 */

/** Ana sayfanın adresi boş dize. */
export const HOME_PAGE = "";

/** Sayfa adresi: küçük harf, rakam, arada tek tire. */
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Sitenin ikinci dilinin kodu: iki küçük harf ("en", "de"). Adreste ön ek
 * oluyor ("/en/about"), bu yüzden bölge ("en-GB") yok.
 */
export const LANG_CODE = /^[a-z]{2}$/;

/**
 * İki dilli site: ikinci dilin sayfaları adreslerinde dil kodunu taşıyor.
 * O dilin ana sayfası tam olarak kodun kendisi ("en" -> "/en"), öteki
 * sayfaları "en/about" -> "/en/about". Sayfanın dili ayrı bir alanda
 * değil adreste: iki kaynak birbirini tutmaz hâle gelemiyor.
 *
 * Geçersiz ya da sitenin diliyle aynı kod ikinci dil sayılmıyor.
 *
 * @returns {string | null}
 */
export function secondLang(meta) {
  const code = meta?.altLang;
  if (typeof code !== "string" || !LANG_CODE.test(code)) return null;
  const home = String(meta?.lang ?? "").toLowerCase().split("-")[0];
  return code === home ? null : code;
}

/** Adres ikinci dilin mi ("en" ya da "en/..."). */
export function isInSecondLang(slug, code) {
  return !!code && typeof slug === "string" && (slug === code || slug.startsWith(`${code}/`));
}

/**
 * Sayfanın dili: ikinci dilin adresindeyse o dil, değilse sitenin dili.
 *
 * @returns {string}
 */
export function pageLang(slug, meta) {
  const code = secondLang(meta);
  return code && isInSecondLang(slug, code) ? code : String(meta?.lang ?? "");
}

/**
 * Bir dilin ana sayfasının adresi: sitenin dilinde "", ikinci dilde kodu.
 *
 * @returns {string}
 */
export function langHomePage(slug, meta) {
  const code = secondLang(meta);
  return code && isInSecondLang(slug, code) ? code : HOME_PAGE;
}

/** Bir dilin ana sayfası mı ("" ya da ikinci dilin kodu). */
export function isLangHomePage(slug, meta) {
  return slug === HOME_PAGE || (!!secondLang(meta) && slug === secondLang(meta));
}

/**
 * Sayfanın öteki dildeki karşılığının adresi; yoksa null.
 *
 * İki ana sayfa kendiliğinden eş. Öteki sayfalarda bağı ikinci dildeki
 * sayfa taşıyor (translationOf: birincil sayfanın adresi): bir sayfanın
 * yalnızca bir çevirisi olabiliyor, ilk eşleşen kazanıyor.
 *
 * @returns {string | null}
 */
export function translationPeer(pages, slug, meta) {
  const code = secondLang(meta);
  if (!code || !Array.isArray(pages)) return null;
  const exists = (s) => pages.some((p) => p.slug === s);
  if (slug === HOME_PAGE) return exists(code) ? code : null;
  if (slug === code) return exists(HOME_PAGE) ? HOME_PAGE : null;
  if (isInSecondLang(slug, code)) {
    const sourceText = pages.find((p) => p.slug === slug)?.translationOf;
    return typeof sourceText === "string" && !isInSecondLang(sourceText, code) && exists(sourceText) ? sourceText : null;
  }
  const translation = pages.find((p) => isInSecondLang(p.slug, code) && p.translationOf === slug);
  return translation ? translation.slug : null;
}

/**
 * Dil seçicinin satırları: önce sitenin dili, sonra ikinci dil. Sayfanın
 * öteki dilde çevirisi yoksa o dilin ana sayfasına gidiyor. Tek dilli
 * sitede boş liste.
 *
 * @param {(slug: string) => string} [path]  adres; önizleme kendi adreslerini veriyor
 * @returns {{ lang: string; href: string; current: boolean }[]}
 */
export function langLinks(pages, slug, meta, path = pagePath) {
  const code = secondLang(meta);
  if (!code || !Array.isArray(pages)) return [];
  const inSecond = isInSecondLang(slug, code);
  const es = translationPeer(pages, slug, meta);
  const other = es ?? (inSecond ? HOME_PAGE : code);
  const line = (lang, target, current) => ({ lang, href: path(target), current });
  return [
    line(String(meta.lang), inSecond ? other : slug, !inSecond),
    line(code, inSecond ? slug : other, inSecond),
  ];
}

/**
 * Sayfayla aynı dildeki sayfalar — blog listesi yalnızca kendi dilinin
 * yazılarını göstersin. Tek dilli sitede hepsi.
 *
 * @template {{ slug: string }} T
 * @param {T[]} pages
 * @param {string} slug
 * @param {{ lang?: string; altLang?: string }} meta
 * @returns {T[]}
 */
export function sameLangPages(pages, slug, meta) {
  const code = secondLang(meta);
  if (!code) return pages;
  const inSecond = isInSecondLang(slug, code);
  return pages.filter((p) => isInSecondLang(p.slug, code) === inSecond);
}

/**
 * Sayfa adı olamayacak adresler.
 *
 * İndirilen projede app/ altında bu adlarla dosya ya da Next'in kendi
 * yolu var (sosyal kart, ikonlar, site haritası). Aynı adda bir sayfa
 * derlemeyi bozar ya da o dosyanın yerine geçerdi.
 *
 * "index", "404" ve "500" Astro çıktısında dosya adı oluyor
 * (build.format: "file"): "index" sayfası dist/index.html'e yazılıp ana
 * sayfanın yerine geçiyordu, "404" sitenin "bulunamadı" sayfasının yerine.
 * Ayrılmış bir adresle kaydedilmiş sayfa (liste sonradan genişleyince eski
 * kayıtlarda kalan) açılışta yeni bir adrese taşınıyor
 * (lib/pages.ts · ayrilmisAdresleriTasi); export ise bu adresleri reddediyor.
 */
export const RESERVED_SLUGS = Object.freeze([
  "404",
  "500",
  "api",
  "apple-icon",
  "icon",
  "index",
  "manifest",
  "opengraph-image",
  "robots",
  "sitemap",
  "twitter-image",
]);

/** Yeni sayfaya kopyalanan, bütün sayfalarda ortak duran blok tipleri. */
export const SHARED_TYPES = Object.freeze([
  "Announcement",
  "HeaderMinimal",
  "HeaderCentered",
  "HeaderSplit",
  "LanguageSwitch",
  "Footer",
]);

/** Ortak blokların sayfanın sonunda duranları (geri kalanı başa gider). */
const PINNED_TO_BOTTOM = new Set(["Footer"]);

const MAP = { ğ: "g", ü: "u", ş: "s", ı: "i", ö: "o", ç: "c", Ğ: "g", Ü: "u", Ş: "s", İ: "i", Ö: "o", Ç: "c" };

/**
 * Adreste kullanılacak sade harfler: Türkçe harfler eşine, aksanlı harf
 * aksansız hâline ("Café" -> "cafe"), geri kalan her şey tireye dönüyor.
 *
 * Sayfa adresi, çapa kimliği, zip ve JSON dosya adı ayrı ayrı yazılmıştı
 * ve her biri başka harfleri unutuyordu: "ÇAĞ" -> "a", "Café" -> "caf",
 * "İstanbul" -> "i-stanbul". Hepsi artık bunu kullanıyor. Baştaki ve
 * sondaki tireyi çağıran siliyor (yazarken sondaki tire kalmalı).
 */
export function slugBase(text) {
  return String(text ?? "")
    .replace(/[ğüşıöçĞÜŞİÖÇ]/g, (c) => MAP[c] ?? c)
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");
}

/** slugGovdesi, baştaki ve sondaki tireler atılmış, en çok `sinir` harf. */
export function truncateSlug(text, limit) {
  return slugBase(text).replace(/^-+|-+$/g, "").slice(0, limit).replace(/-+$/, "");
}

/** "Hakkımızda" -> "hakkimizda". Boş kalabilir; çağıran ele alır. */
export function makeSlug(text) {
  return truncateSlug(text, 40);
}

/** Sayfanın sitedeki yolu: "" -> "/", "hakkimizda" -> "/hakkimizda". */
export function pagePath(slug) {
  return slug ? `/${slug}` : "/";
}

/**
 * Adres neden kullanılamaz? Sorun yoksa null.
 * Döndürülen anahtar editörde çevriliyor (lib/i18n.ts · pageSlug*).
 *
 * İkinci dil verilmişse "en" (o dilin ana sayfası) ve "en/hakkimizda"
 * da geçerli; ön ekten sonraki kısım aynı kurallara uyuyor.
 *
 * @param {string} slug
 * @param {string[]} others  aynı sitedeki öteki sayfaların adresleri
 * @param {string | null} [code]  sitenin ikinci dili (ikinciDil)
 * @returns {null | "pageSlugEmpty" | "pageSlugInvalid" | "pageSlugReserved" | "pageSlugTaken"}
 */
export function slugIssue(slug, others = [], code = null) {
  if (!slug) return "pageSlugEmpty";
  const body =
    code && typeof slug === "string" && slug.startsWith(`${code}/`) ? slug.slice(code.length + 1) : slug;
  if (!(code && slug === code) && !SLUG_PATTERN.test(body)) return "pageSlugInvalid";
  if (RESERVED_SLUGS.includes(body)) return "pageSlugReserved";
  if (others.includes(slug)) return "pageSlugTaken";
  return null;
}

/** Arayüzden bağımsız varsayılan sayfa adı — taşınan eski kayıtlar için. */
function homePageName(lang) {
  return String(lang ?? "").toLowerCase().split("-")[0] === "tr" ? "Ana sayfa" : "Home";
}

/**
 * 1. sürüm kaydı -> 2. sürüm. Doğrulama YAPMAZ, yalnızca şekli çevirir;
 * şema (lib/schema.ts) bunu ön işlem olarak çağırıp sonucu doğruluyor.
 *
 * Tanınmayan girdi olduğu gibi döner, hata mesajını şema versin.
 * Girdi DEĞİŞTİRİLMEZ.
 */
export function migrateToPages(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return raw;
  if (Array.isArray(raw.pages)) return raw;
  if (!Array.isArray(raw.nodes)) return raw;
  const { nodes, ...back } = raw;
  return {
    ...back,
    version: 2,
    pages: [{ slug: HOME_PAGE, title: homePageName(raw.meta?.lang), nodes }],
  };
}

/**
 * Ana sayfa — şema varlığını garanti ediyor.
 *
 * @template {{ slug: string }} P
 * @param {{ pages: P[] }} site
 * @returns {P}
 */
export function homePage(site) {
  return site.pages.find((p) => p.slug === HOME_PAGE) ?? site.pages[0];
}

/**
 * Bütün sayfaların blokları, sayfa sırasıyla.
 *
 * @template N
 * @param {{ pages: { nodes: N[] }[] }} site
 * @returns {N[]}
 */
export function allNodes(site) {
  return site.pages.flatMap((p) => p.nodes);
}

/**
 * Bir sayfanın <title>'ı. Sayfaya arama başlığı yazıldıysa o; yoksa ana
 * sayfa sitenin başlığını kullanıyor, diğerleri "Sayfa | Site".
 *
 * İndirilen projede aynı kural app/content.ts'te (pageMetadata) yazılı;
 * verify:export iki tarafın aynı başlığı ürettiğini her sayfada denetliyor.
 */
export function pageTitle(site, page) {
  if (page.seoTitle?.trim()) return page.seoTitle.trim();
  return isLangHomePage(page.slug, site.meta) ? site.meta.title : `${page.title} | ${site.meta.title}`;
}

/**
 * Bir sayfanın açıklaması; boşsa sitenin açıklaması. Ana sayfa da kendi
 * açıklamasını kullanıyor: önceden yok sayılıyordu, oysa sayfalar paneli
 * o alanı ana sayfada da gösteriyordu.
 */
export function pageDescription(site, page) {
  return page.description?.trim() || site.meta.description;
}

/**
 * Sayfanın paylaşım görseli; boşsa (yazıda) yazının kapağı, o da yoksa
 * sitenin görseli. Hiçbiri yoksa undefined: build'de çizilen kart.
 */
export function pageImage(site, page) {
  return page.ogImage?.trim() || postCover(page) || site.meta.ogImage?.trim() || undefined;
}

/**
 * Yazının "Yazı başlığı" bloğundaki kapak adresi (lib/posts.ts ile aynı
 * kural). SVG kapak paylaşımda kullanılmıyor: sosyal ağlar SVG önizleme
 * göstermiyor, onun yerine çizilen kart daha iyi.
 */
function postCover(page) {
  if (!page.post || !page.slug) return undefined;
  const src = page.nodes?.find((n) => n.type === "PostHeader")?.props?.cover?.src;
  if (typeof src !== "string" || !src.trim() || /\.svg($|[?#])/i.test(src.trim())) return undefined;
  return src.trim();
}
