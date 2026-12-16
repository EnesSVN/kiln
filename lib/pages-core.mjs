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
export const ANA_SAYFA = "";

/** Sayfa adresi: küçük harf, rakam, arada tek tire. */
export const SLUG_DESENI = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Sayfa adı olamayacak adresler.
 *
 * İndirilen projede app/ altında bu adlarla dosya ya da Next'in kendi
 * yolu var (sosyal kart, ikonlar, site haritası). Aynı adda bir sayfa
 * derlemeyi bozar ya da o dosyanın yerine geçerdi.
 */
export const AYRILMIS_SLUGLAR = Object.freeze([
  "api",
  "apple-icon",
  "icon",
  "manifest",
  "opengraph-image",
  "robots",
  "sitemap",
  "twitter-image",
]);

/** Yeni sayfaya kopyalanan, bütün sayfalarda ortak duran blok tipleri. */
export const ORTAK_TIPLER = Object.freeze([
  "Announcement",
  "HeaderMinimal",
  "HeaderCentered",
  "HeaderSplit",
  "Footer",
]);

/** Ortak blokların sayfanın sonunda duranları (geri kalanı başa gider). */
const ALTTA_DURAN = new Set(["Footer"]);

const MAP = { ğ: "g", ü: "u", ş: "s", ı: "i", ö: "o", ç: "c", Ğ: "g", Ü: "u", Ş: "s", İ: "i", Ö: "o", Ç: "c" };

/** "Hakkımızda" -> "hakkimizda". Boş kalabilir; çağıran ele alır. */
export function slugUret(metin) {
  return String(metin ?? "")
    .replace(/[ğüşıöçĞÜŞİÖÇ]/g, (c) => MAP[c] ?? c)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/, "");
}

/** Sayfanın sitedeki yolu: "" -> "/", "hakkimizda" -> "/hakkimizda". */
export function sayfaYolu(slug) {
  return slug ? `/${slug}` : "/";
}

/**
 * Adres neden kullanılamaz? Sorun yoksa null.
 * Döndürülen anahtar editörde çevriliyor (lib/i18n.ts · pageSlug*).
 *
 * @param {string} slug
 * @param {string[]} digerleri  aynı sitedeki öteki sayfaların adresleri
 * @returns {null | "pageSlugEmpty" | "pageSlugInvalid" | "pageSlugReserved" | "pageSlugTaken"}
 */
export function slugSorunu(slug, digerleri = []) {
  if (!slug) return "pageSlugEmpty";
  if (!SLUG_DESENI.test(slug)) return "pageSlugInvalid";
  if (AYRILMIS_SLUGLAR.includes(slug)) return "pageSlugReserved";
  if (digerleri.includes(slug)) return "pageSlugTaken";
  return null;
}

/** Arayüzden bağımsız varsayılan sayfa adı — taşınan eski kayıtlar için. */
function anaSayfaAdi(lang) {
  return String(lang ?? "").toLowerCase().split("-")[0] === "tr" ? "Ana sayfa" : "Home";
}

/**
 * 1. sürüm kaydı -> 2. sürüm. Doğrulama YAPMAZ, yalnızca şekli çevirir;
 * şema (lib/schema.ts) bunu ön işlem olarak çağırıp sonucu doğruluyor.
 *
 * Tanınmayan girdi olduğu gibi döner, hata mesajını şema versin.
 * Girdi DEĞİŞTİRİLMEZ.
 */
export function sayfalaraTasi(ham) {
  if (!ham || typeof ham !== "object" || Array.isArray(ham)) return ham;
  if (Array.isArray(ham.pages)) return ham;
  if (!Array.isArray(ham.nodes)) return ham;
  const { nodes, ...geri } = ham;
  return {
    ...geri,
    version: 2,
    pages: [{ slug: ANA_SAYFA, title: anaSayfaAdi(ham.meta?.lang), nodes }],
  };
}

/**
 * Ana sayfa — şema varlığını garanti ediyor.
 *
 * @template {{ slug: string }} P
 * @param {{ pages: P[] }} site
 * @returns {P}
 */
export function anaSayfa(site) {
  return site.pages.find((p) => p.slug === ANA_SAYFA) ?? site.pages[0];
}

/**
 * Bütün sayfaların blokları, sayfa sırasıyla.
 *
 * @template N
 * @param {{ pages: { nodes: N[] }[] }} site
 * @returns {N[]}
 */
export function tumDugumler(site) {
  return site.pages.flatMap((p) => p.nodes);
}

/**
 * Bir sayfanın <title>'ı. Ana sayfa sitenin başlığını kullanıyor (eskiden
 * de öyleydi); diğerleri "Sayfa | Site".
 */
export function sayfaBasligi(site, sayfa) {
  return sayfa.slug === ANA_SAYFA ? site.meta.title : `${sayfa.title} | ${site.meta.title}`;
}

/** Bir sayfanın açıklaması; boşsa sitenin açıklaması. */
export function sayfaAciklamasi(site, sayfa) {
  return (sayfa.slug !== ANA_SAYFA && sayfa.description) || site.meta.description;
}
