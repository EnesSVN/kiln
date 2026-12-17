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
 * Sitenin ikinci dilinin kodu: iki küçük harf ("en", "de"). Adreste ön ek
 * oluyor ("/en/about"), bu yüzden bölge ("en-GB") yok.
 */
export const DIL_KODU = /^[a-z]{2}$/;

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
export function ikinciDil(meta) {
  const kod = meta?.altLang;
  if (typeof kod !== "string" || !DIL_KODU.test(kod)) return null;
  const ana = String(meta?.lang ?? "").toLowerCase().split("-")[0];
  return kod === ana ? null : kod;
}

/** Adres ikinci dilin mi ("en" ya da "en/..."). */
export function ikinciDildeMi(slug, kod) {
  return !!kod && typeof slug === "string" && (slug === kod || slug.startsWith(`${kod}/`));
}

/**
 * Sayfanın dili: ikinci dilin adresindeyse o dil, değilse sitenin dili.
 *
 * @returns {string}
 */
export function sayfaDili(slug, meta) {
  const kod = ikinciDil(meta);
  return kod && ikinciDildeMi(slug, kod) ? kod : String(meta?.lang ?? "");
}

/**
 * Bir dilin ana sayfasının adresi: sitenin dilinde "", ikinci dilde kodu.
 *
 * @returns {string}
 */
export function dilAnaSayfasi(slug, meta) {
  const kod = ikinciDil(meta);
  return kod && ikinciDildeMi(slug, kod) ? kod : ANA_SAYFA;
}

/** Bir dilin ana sayfası mı ("" ya da ikinci dilin kodu). */
export function dilAnaSayfasiMi(slug, meta) {
  return slug === ANA_SAYFA || (!!ikinciDil(meta) && slug === ikinciDil(meta));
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
export function ceviriEsi(pages, slug, meta) {
  const kod = ikinciDil(meta);
  if (!kod || !Array.isArray(pages)) return null;
  const varMi = (s) => pages.some((p) => p.slug === s);
  if (slug === ANA_SAYFA) return varMi(kod) ? kod : null;
  if (slug === kod) return varMi(ANA_SAYFA) ? ANA_SAYFA : null;
  if (ikinciDildeMi(slug, kod)) {
    const kaynak = pages.find((p) => p.slug === slug)?.translationOf;
    return typeof kaynak === "string" && !ikinciDildeMi(kaynak, kod) && varMi(kaynak) ? kaynak : null;
  }
  const ceviri = pages.find((p) => ikinciDildeMi(p.slug, kod) && p.translationOf === slug);
  return ceviri ? ceviri.slug : null;
}

/**
 * Dil seçicinin satırları: önce sitenin dili, sonra ikinci dil. Sayfanın
 * öteki dilde çevirisi yoksa o dilin ana sayfasına gidiyor. Tek dilli
 * sitede boş liste.
 *
 * @param {(slug: string) => string} [yol]  adres; önizleme kendi adreslerini veriyor
 * @returns {{ lang: string; href: string; current: boolean }[]}
 */
export function dilBaglantilari(pages, slug, meta, yol = sayfaYolu) {
  const kod = ikinciDil(meta);
  if (!kod || !Array.isArray(pages)) return [];
  const ikincide = ikinciDildeMi(slug, kod);
  const es = ceviriEsi(pages, slug, meta);
  const oteki = es ?? (ikincide ? ANA_SAYFA : kod);
  const satir = (lang, hedef, current) => ({ lang, href: yol(hedef), current });
  return [
    satir(String(meta.lang), ikincide ? oteki : slug, !ikincide),
    satir(kod, ikincide ? slug : oteki, ikincide),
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
export function ayniDildekiler(pages, slug, meta) {
  const kod = ikinciDil(meta);
  if (!kod) return pages;
  const ikincide = ikinciDildeMi(slug, kod);
  return pages.filter((p) => ikinciDildeMi(p.slug, kod) === ikincide);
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
export const AYRILMIS_SLUGLAR = Object.freeze([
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
export const ORTAK_TIPLER = Object.freeze([
  "Announcement",
  "HeaderMinimal",
  "HeaderCentered",
  "HeaderSplit",
  "LanguageSwitch",
  "Footer",
]);

/** Ortak blokların sayfanın sonunda duranları (geri kalanı başa gider). */
const ALTTA_DURAN = new Set(["Footer"]);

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
export function slugGovdesi(metin) {
  return String(metin ?? "")
    .replace(/[ğüşıöçĞÜŞİÖÇ]/g, (c) => MAP[c] ?? c)
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");
}

/** slugGovdesi, baştaki ve sondaki tireler atılmış, en çok `sinir` harf. */
export function slugKes(metin, sinir) {
  return slugGovdesi(metin).replace(/^-+|-+$/g, "").slice(0, sinir).replace(/-+$/, "");
}

/** "Hakkımızda" -> "hakkimizda". Boş kalabilir; çağıran ele alır. */
export function slugUret(metin) {
  return slugKes(metin, 40);
}

/** Sayfanın sitedeki yolu: "" -> "/", "hakkimizda" -> "/hakkimizda". */
export function sayfaYolu(slug) {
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
 * @param {string[]} digerleri  aynı sitedeki öteki sayfaların adresleri
 * @param {string | null} [kod]  sitenin ikinci dili (ikinciDil)
 * @returns {null | "pageSlugEmpty" | "pageSlugInvalid" | "pageSlugReserved" | "pageSlugTaken"}
 */
export function slugSorunu(slug, digerleri = [], kod = null) {
  if (!slug) return "pageSlugEmpty";
  const govde =
    kod && typeof slug === "string" && slug.startsWith(`${kod}/`) ? slug.slice(kod.length + 1) : slug;
  if (!(kod && slug === kod) && !SLUG_DESENI.test(govde)) return "pageSlugInvalid";
  if (AYRILMIS_SLUGLAR.includes(govde)) return "pageSlugReserved";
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
 * Bir sayfanın <title>'ı. Sayfaya arama başlığı yazıldıysa o; yoksa ana
 * sayfa sitenin başlığını kullanıyor, diğerleri "Sayfa | Site".
 *
 * İndirilen projede aynı kural app/content.ts'te (pageMetadata) yazılı;
 * verify:export iki tarafın aynı başlığı ürettiğini her sayfada denetliyor.
 */
export function sayfaBasligi(site, sayfa) {
  if (sayfa.seoTitle?.trim()) return sayfa.seoTitle.trim();
  return dilAnaSayfasiMi(sayfa.slug, site.meta) ? site.meta.title : `${sayfa.title} | ${site.meta.title}`;
}

/**
 * Bir sayfanın açıklaması; boşsa sitenin açıklaması. Ana sayfa da kendi
 * açıklamasını kullanıyor: önceden yok sayılıyordu, oysa sayfalar paneli
 * o alanı ana sayfada da gösteriyordu.
 */
export function sayfaAciklamasi(site, sayfa) {
  return sayfa.description?.trim() || site.meta.description;
}

/**
 * Sayfanın paylaşım görseli; boşsa (yazıda) yazının kapağı, o da yoksa
 * sitenin görseli. Hiçbiri yoksa undefined: build'de çizilen kart.
 */
export function sayfaGorseli(site, sayfa) {
  return sayfa.ogImage?.trim() || yaziKapagi(sayfa) || site.meta.ogImage?.trim() || undefined;
}

/**
 * Yazının "Yazı başlığı" bloğundaki kapak adresi (lib/posts.ts ile aynı
 * kural). SVG kapak paylaşımda kullanılmıyor: sosyal ağlar SVG önizleme
 * göstermiyor, onun yerine çizilen kart daha iyi.
 */
function yaziKapagi(sayfa) {
  if (!sayfa.post || !sayfa.slug) return undefined;
  const src = sayfa.nodes?.find((n) => n.type === "PostHeader")?.props?.cover?.src;
  if (typeof src !== "string" || !src.trim() || /\.svg($|[?#])/i.test(src.trim())) return undefined;
  return src.trim();
}
